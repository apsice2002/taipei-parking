// Cloudflare Worker：靜態檔案之外，只處理新北市資料代轉
import { onRequestGet as avail } from './functions/ntpc/avail.js';
import { onRequestGet as lots } from './functions/ntpc/lots.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/ntpc/avail') return avail();
    if (pathname === '/ntpc/lots') return lots();
    return env.ASSETS.fetch(request);
  },
};
