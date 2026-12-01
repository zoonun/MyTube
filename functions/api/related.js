const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

export async function onRequestGet({ request }) {
  const v = new URL(request.url).searchParams.get('v') || '';
  if (!/^[\w-]{11}$/.test(v)) return json({ ids: [] }, 400);
  const r = await fetch('https://www.youtube.com/youtubei/v1/next?prettyPrint=false', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      context: { client: { clientName: 'WEB', clientVersion: '2.20250101.00.00', hl: 'ko', gl: 'KR' } },
      videoId: v,
    }),
  });
  if (!r.ok) return json({ ids: [] }, 502);
  const d = await r.json();
  const s = JSON.stringify(d.contents?.twoColumnWatchNextResults?.secondaryResults || {});
  const ids = [...new Set([...s.matchAll(/"(?:videoId|contentId)":"([\w-]{11})"/g)].map((m) => m[1]))].filter((id) => id !== v);
  return json({ ids }, 200, { 'cache-control': 'public, max-age=3600' });
}
