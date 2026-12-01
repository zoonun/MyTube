const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export async function onRequestPost({ request, env }) {
  const b = await request.json().catch(() => null);
  if (!b || !/^[0-9a-f]{16}$/.test(b.k) || !/^\d{4}-\d{2}-\d{2}$/.test(b.day)) return json({ error: '잘못된 요청이에요.' }, 400);
  const add = Math.max(0, Math.min(10000, Math.floor(Number(b.add) || 0)));
  const key = `q:${b.day}:${b.k}`;
  let used = Number(await env.SYNC.get(key)) || 0;
  if (add) {
    used += add;
    await env.SYNC.put(key, String(used), { expirationTtl: 172800 });
  }
  return json({ used });
}
