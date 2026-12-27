// Cloudflare Pages Function：代轉新北市開放資料（來源不開放跨網域讀取）
const SOURCE = 'https://data.ntpc.gov.tw/api/datasets/b1464ef0-9c7c-4a6f-abf7-6bdf32847e68/csv/file';

export async function onRequestGet() {
  const res = await fetch(SOURCE, { cf: { cacheTtl: 3600, cacheEverything: true } });
  if (!res.ok) return new Response('upstream ' + res.status, { status: 502 });
  return new Response(res.body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
}
