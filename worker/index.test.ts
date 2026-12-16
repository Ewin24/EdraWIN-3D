import { describe, expect, it } from 'vitest';
import worker, { type Env } from './index';
import { defaultScene } from '../src/state/scene';
import { dailyChallenge } from '../src/practice/daily';

const mkKv = () => {
  const m = new Map<string, string>();
  return { get: async (k: string) => m.get(k) ?? null, put: async (k: string, v: string) => void m.set(k, v) };
};
const call = (path: string, init?: RequestInit, env: Env = { SCENES: mkKv() }) =>
  worker.fetch(new Request('https://x.test' + path, init), env);
const post = (body: string, env?: Env) => call('/api/scenes', { method: 'POST', body }, env);

describe('worker', () => {
  it('stores and returns a scene', async () => {
    const env = { SCENES: mkKv() };
    const scene = defaultScene();
    const r = await post(JSON.stringify(scene), env);
    expect(r.status).toBe(201);
    const { id } = (await r.json()) as { id: string };
    expect(id).toMatch(/^[0-9A-Za-z]{8}$/);
    const g = await call('/api/scenes/' + id, undefined, env);
    expect(g.status).toBe(200);
    expect(g.headers.get('cache-control')).toBe('public, max-age=3600');
    expect(await g.json()).toEqual(scene);
  });
  it('rejects oversize, invalid JSON and wrong shape', async () => {
    expect((await post('x'.repeat(64 * 1024 + 1))).status).toBe(413);
    expect((await post('{nope')).status).toBe(400);
    expect((await post('{"version":1}')).status).toBe(400);
  });
  it('validates ids, missing, method, and missing KV', async () => {
    expect((await call('/api/scenes/bad!')).status).toBe(400);
    expect((await call('/api/scenes/AAAAAAAA')).status).toBe(404);
    expect((await call('/api/scenes', { method: 'GET' })).status).toBe(405);
    expect((await call('/api/scenes/AAAAAAAA', { method: 'POST' })).status).toBe(405);
    const r = await post(JSON.stringify(defaultScene()), {});
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ error: 'kv_unavailable' });
  });
  it('serves the daily challenge', async () => {
    const r = await call('/api/daily');
    expect(await r.json()).toEqual(dailyChallenge(new Date()));
  });
});
