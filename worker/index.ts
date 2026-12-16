// MVP stub: the Worker API (KV, RF-103) is v1.
export default {
  async fetch(): Promise<Response> {
    return Response.json({ error: 'not_found' }, { status: 404 });
  },
};
