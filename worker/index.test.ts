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
  it('maps KV failures (e.g. daily quota exhausted) to 503 JSON', async () => {
    const boom = async () => {
      throw new Error('KV put() limit exceeded for the day.');
    };
    const env: Env = { SCENES: { get: boom, put: boom } };
    const p = await post(JSON.stringify(defaultScene()), env);
    expect(p.status).toBe(503);
    expect(await p.json()).toEqual({ error: 'kv_unavailable' });
    const g = await call('/api/scenes/abcdefgh', undefined, env);
    expect(g.status).toBe(503);
    expect(g.headers.get('x-content-type-options')).toBe('nosniff');
  });
  it('rate limits creation by client IP and stores nothing when exceeded', async () => {
    const keys: string[] = [];
    const writes: string[] = [];
    const env: Env = {
      SCENES: { get: async () => null, put: async (k) => void writes.push(k) },
      SCENES_LIMITER: { limit: async ({ key }) => (keys.push(key), { success: false }) },
    };
    const init = { method: 'POST', body: JSON.stringify(defaultScene()), headers: { 'cf-connecting-ip': '203.0.113.7' } };
    const r = await call('/api/scenes', init, env);
    expect(r.status).toBe(429);
    expect(await r.json()).toEqual({ error: 'rate_limited' });
    expect(keys).toEqual(['203.0.113.7']);
    expect(writes).toEqual([]);
  });
  it('creates when the limiter allows, is missing, or throws', async () => {
    const boom = async () => {
      throw new Error('limiter down');
    };
    for (const SCENES_LIMITER of [{ limit: async () => ({ success: true }) }, undefined, { limit: boom }]) {
      const r = await post(JSON.stringify(defaultScene()), { SCENES: mkKv(), SCENES_LIMITER });
      expect(r.status).toBe(201);
    }
  });
  it('never limits GET', async () => {
    let calls = 0;
    const env: Env = { SCENES: mkKv(), SCENES_LIMITER: { limit: async () => (calls++, { success: false }) } };
    expect((await call('/api/scenes/AAAAAAAA', undefined, env)).status).toBe(404);
    expect((await call('/api/daily', undefined, env)).status).toBe(200);
    expect(calls).toBe(0);
  });
});
