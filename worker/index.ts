import { dailyChallenge } from '../src/practice/daily';
import { validateSceneJson } from '../src/io/url';

type KV = {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
};
type RateLimit = { limit(opts: { key: string }): Promise<{ success: boolean }> };
export type Env = { SCENES?: KV; SCENES_LIMITER?: RateLimit };

const MAX_BYTES = 64 * 1024;
const TTL = 365 * 24 * 3600;
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const ID_RE = /^[0-9A-Za-z]{8}$/;

const NOSNIFF = { 'x-content-type-options': 'nosniff' };
const err = (error: string, status: number) => Response.json({ error }, { status, headers: NOSNIFF });

// ponytail: modulo bias (256 % 62) is irrelevant for non-secret ids.
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => B62[b % 62]).join('');

// Fails open: a missing or broken limiter must not block sharing. The IP is only the key, never stored.
async function rateLimited(req: Request, limiter?: RateLimit): Promise<boolean> {
  try {
    const key = req.headers.get('cf-connecting-ip') ?? 'unknown';
    return limiter ? !(await limiter.limit({ key })).success : false;
  } catch {
    return false;
  }
}

async function postScene(req: Request, kv: KV): Promise<Response> {
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > MAX_BYTES) return err('too_large', 413);
  const body = new Uint8Array(await req.arrayBuffer());
  if (body.byteLength > MAX_BYTES) return err('too_large', 413);
  let scene;
  try {
    scene = validateSceneJson(JSON.parse(new TextDecoder().decode(body)));
  } catch {
    scene = null;
  }
  if (!scene) return err('invalid_scene', 400);
  const id = newId();
  await kv.put(id, JSON.stringify(scene), { expirationTtl: TTL });
  return Response.json({ id }, { status: 201, headers: NOSNIFF });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(req.url);
    if (pathname === '/api/daily') {
      if (req.method !== 'GET') return err('method_not_allowed', 405);
      return Response.json(dailyChallenge(new Date()), { headers: { 'cache-control': 'public, max-age=300' } });
    }
    const m = pathname.match(/^\/api\/scenes(?:\/([^/]*))?$/);
    if (!m) return err('not_found', 404);
    const id = m[1];
    if (id === undefined ? req.method !== 'POST' : req.method !== 'GET') return err('method_not_allowed', 405);
    if (!env?.SCENES) return err('kv_unavailable', 503);
    if (id !== undefined && !ID_RE.test(id)) return err('bad_id', 400);
    if (id === undefined && (await rateLimited(req, env.SCENES_LIMITER))) return err('rate_limited', 429);
    try {
      if (id === undefined) return await postScene(req, env.SCENES);
      const v = await env.SCENES.get(id);
      return v === null
        ? err('not_found', 404)
        : new Response(v, {
            headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600', ...NOSNIFF },
          });
    } catch {
      // KV quota exhausted or KV down: the client falls back to the long URL.
      return err('kv_unavailable', 503);
    }
  },
};
