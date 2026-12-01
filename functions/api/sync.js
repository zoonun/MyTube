const MAX_FAILS = 5;
const LOCK_SECONDS = 3600;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

async function sha256(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function auth(env, body) {
  const id = String(body.id || '').trim().toLowerCase();
  const pin = String(body.pin || '');
  if (!/^[a-z0-9_-]{2,32}$/.test(id) || !/^\d{4}$/.test(pin))
    return { err: json({ error: '아이디(영문·숫자 2~32자)와 4자리 PIN을 확인하세요.' }, 400) };
  const fails = Number(await env.SYNC.get('f:' + id)) || 0;
  if (fails >= MAX_FAILS) return { err: json({ error: 'PIN을 여러 번 틀려서 1시간 동안 잠겼어요.' }, 429) };
  const rec = await env.SYNC.get('u:' + id, 'json');
  const hash = await sha256(id + ':' + pin);
  if (rec && rec.pin !== hash) {
    await env.SYNC.put('f:' + id, String(fails + 1), { expirationTtl: LOCK_SECONDS });
    return { err: json({ error: `PIN이 틀렸어요. (${fails + 1}/${MAX_FAILS})` }, 403) };
  }
  if (fails) await env.SYNC.delete('f:' + id);
  return { id, hash, rec };
}

async function readBody(request) {
  const text = await request.text();
  if (text.length > 1_000_000) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function onRequestPost({ request, env }) {
  const body = await readBody(request);
  if (!body) return json({ error: '잘못된 요청이에요.' }, 400);
  const a = await auth(env, body);
  if (a.err) return a.err;
  if (!a.rec) return json({ error: '이 아이디로 저장된 데이터가 없어요.' }, 404);
  return json(a.rec.data);
}

export async function onRequestPut({ request, env }) {
  const body = await readBody(request);
  if (!body || !body.data || typeof body.data !== 'object') return json({ error: '잘못된 요청이에요.' }, 400);
  const a = await auth(env, body);
  if (a.err) return a.err;
  await env.SYNC.put('u:' + a.id, JSON.stringify({ pin: a.hash, data: body.data }));
  return json({ ok: true });
}
