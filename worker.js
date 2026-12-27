// Cloudflare Worker：靜態檔案之外，只處理即時資料代轉
import { onRequestGet as avail } from './functions/ntpc/avail.js';
import { onRequestGet as lots } from './functions/ntpc/lots.js';
import { onRequestGet as road } from './functions/ntpc/road.js';
import { onRequestGet as tpeAvail } from './functions/tpe/avail.js';
import { onRequestGet as tpeRoad } from './functions/tpe/road.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/ntpc/avail') return avail();
    if (pathname === '/ntpc/lots') return lots();
    if (pathname === '/ntpc/road') return road();
    if (pathname === '/tpe/avail') return tpeAvail();
    if (pathname === '/tpe/road') return tpeRoad();
    return env.ASSETS.fetch(request);
  },
};
