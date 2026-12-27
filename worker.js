// Cloudflare Worker：靜態檔案之外，只處理即時資料代轉
import { onRequestGet as avail } from './functions/ntpc/avail.js';
import { onRequestGet as lots } from './functions/ntpc/lots.js';
import { onRequestGet as road } from './functions/ntpc/road.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/ntpc/avail') return avail();
    if (pathname === '/ntpc/lots') return lots();
    if (pathname === '/ntpc/road') return road();
    if (pathname === '/tpe/avail') return fetch('https://tcgbusfs.blob.core.windows.net/blobtcmsv/TCMSV_allavailable.json', { cf: { cacheTtl: 60, cacheEverything: true } });
    if (pathname === '/tpe/road') return fetch('https://tcgbusfs.blob.core.windows.net/blobtcmsv/TCMSV_roadquery.xml', { cf: { cacheTtl: 60, cacheEverything: true } });
    return env.ASSETS.fetch(request);
  },
};
