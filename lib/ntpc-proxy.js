// 代轉新北市開放資料（來源不開放跨網域讀取）。
// 來源的防火牆偶爾會以 200 回傳「Request Rejected」網頁，所以先看開頭，是網頁就重試，仍失敗回 502。
export async function proxy(source, ttl) {
  for (let i = 0; i < 3; i++) {
    // 重試時不走快取，免得拿到剛被快取的拒絕頁
    const res = await fetch(source, i ? { cf: { cacheTtl: 0 } } : { cf: { cacheTtl: ttl, cacheEverything: true } });
    if (!res.ok || !res.body) continue;
    const reader = res.body.getReader();
    const first = await reader.read();
    if (first.done || /^\s*</.test(new TextDecoder().decode(first.value.slice(0, 64)))) {
      await reader.cancel();
      continue;
    }
    const body = new ReadableStream({
      start(c) { c.enqueue(first.value); },
      async pull(c) {
        const { done, value } = await reader.read();
        if (done) c.close(); else c.enqueue(value);
      },
      cancel(r) { return reader.cancel(r); },
    });
    return new Response(body, {
      headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': `public, max-age=${ttl}` },
    });
  }
  return new Response('upstream rejected', { status: 502, headers: { 'cache-control': 'no-store' } });
}
