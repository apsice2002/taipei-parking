// Cloudflare Pages Function：代轉新北市開放資料（來源不開放跨網域讀取）
const SOURCE = 'https://data.ntpc.gov.tw/api/datasets/54a507c4-c038-41b5-bf60-bbecb9d052c6/csv/file';

export async function onRequestGet() {
  const res = await fetch(SOURCE, { cf: { cacheTtl: 60, cacheEverything: true } });
  if (!res.ok) return new Response('upstream ' + res.status, { status: 502 });
  return new Response(res.body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'cache-control': 'public, max-age=60',
    },
  });
}
