// 記錄臺北市路邊即時資料，並找出「假空格」：周圍幾乎停滿，卻一直顯示空格的格子。
// 用法：node scripts/record-roads.mjs <輸出資料夾> [已下載的 XML...]
import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { gzipSync, gunzipSync } from 'node:zlib';

const SOURCE = 'https://tcgbusfs.blob.core.windows.net/blobtcmsv/TCMSV_roadquery.xml';
const BUSY = 0.8;        // 路段有車比例達到這個值，才會累計可疑時間
const MIN_CELLS = 5;     // 格子太少的路段，比例沒有意義
const PHANTOM_MIN = 120; // 在停滿的路段連續空著、狀態時間也沒變，累計滿幾分鐘就算假空格
const MAX_GAP = 90;      // 兩次記錄隔太久（例如過夜），中間不累計
const KEEP_RAW = 120, KEEP_CELL = 45; // 保留天數

const tag = (s, k) => (new RegExp(`<${k}>\\s*([^<]*?)\\s*<`).exec(s) || [])[1] ?? '';
const feedTime = s => { const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)/.exec(s); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], m[4] - 8, +m[5]) : 0; };

export function parse(xml) {
  const roads = []; let at = 0;
  for (const [, r] of xml.matchAll(/<ROAD\b[^>]*>([\s\S]*?)<\/ROAD>/g)) {
    const id = tag(r, 'roadSegID').split(/\s/)[0]; if (!id) continue;
    at = Math.max(at, feedTime(tag(r, 'roadSegUpdatetime')));
    roads.push({ id, avail: tag(r, 'roadSegAvail'), cells: [...r.matchAll(/<cell>([\s\S]*?)<\/cell>/g)].map(([, c]) => ({ ps: tag(c, 'psId'), s: tag(c, 'cellStatus'), t: tag(c, 'data_Dt') })) });
  }
  return { at, roads };
}

const cid = s => s.replace(/^0+(?=\d)/, '');
// special：{路段: [專用格號]}，一般車不能停，不列入比例與假空格
// state.cells[路段][格號] = [狀態, 狀態時間, 可疑分鐘, 是否假空格, 最後看到的日期]
export function update(state, { at, roads }, special = {}) {
  const gap = state.at ? (at - state.at) / 6e4 : 0, day = Math.floor(at / 864e5), rows = [];
  for (const { id, avail, cells } of roads) {
    const old = state.cells[id] ||= {}, sp = new Set(special[id]);
    const real = cells.filter(c => !sp.has(cid(c.ps)) && (c.s === '1' || c.s === '2') && !(c.s === '2' && old[c.ps]?.[3]));
    const full = real.filter(c => c.s === '1').length, busy = real.length >= MIN_CELLS && full / real.length >= BUSY;
    let changed = 0;
    for (const { ps, s, t } of cells) {
      const p = old[ps]; let min = 0, phantom = p?.[3] || 0;
      if (p && (p[0] !== s || p[1] !== t)) changed++;
      if (s === '1' || sp.has(cid(ps))) phantom = 0; // 停過車，證明是真的車格；專用格另外排除
      else if (s === '2' && p?.[0] === '2' && p[1] === t) {
        min = p[2] + (busy && gap <= MAX_GAP ? gap : 0);
        if (min >= PHANTOM_MIN) phantom = 1;
      }
      old[ps] = [s, t, Math.round(min), phantom, day];
    }
    rows.push([id, cells.length, cells.filter(c => c.s === '1').length, cells.filter(c => c.s === '2').length, avail, changed]);
  }
  for (const [id, cs] of Object.entries(state.cells)) {
    for (const [ps, c] of Object.entries(cs)) if (day - c[4] > KEEP_CELL) delete cs[ps];
    if (!Object.keys(cs).length) delete state.cells[id];
  }
  state.at = at;
  return rows;
}

export function phantoms(state) {
  const roads = {};
  for (const [id, cs] of Object.entries(state.cells)) { const L = Object.keys(cs).filter(ps => cs[ps][3]).sort(); if (L.length) roads[id] = L; }
  return { at: state.at, roads };
}

async function main([out, ...files]) {
  if (!out) throw Error('缺少輸出資料夾');
  await mkdir(out + '/raw', { recursive: true });
  let state = { at: 0, cells: {} };
  // 檔案不存在才從頭開始；檔案壞掉就讓程式失敗，不要蓋掉累積的紀錄
  try { state = JSON.parse(gunzipSync(await readFile(out + '/state.json.gz'))); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const inputs = files.length ? files.map(f => () => readFile(f, 'utf8')) : [async () => {
    const r = await fetch(SOURCE, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw Error('來源回應 ' + r.status); return r.text();
  }];
  const special = JSON.parse(await readFile(new URL('../special.json', import.meta.url), 'utf8'));
  let wrote = 0;
  for (const read of inputs) {
    const snap = parse(await read());
    if (!snap.at || !snap.roads.length) throw Error('來源資料無法解析');
    if (snap.at <= state.at) { console.log('來源沒有更新，略過'); continue; }
    const rows = update(state, snap, special), tw = new Date(snap.at + 288e5).toISOString(), f = `${out}/raw/${tw.slice(0, 10)}.csv`;
    const prev = await readFile(f, 'utf8').catch(e => { if (e.code === 'ENOENT') return 'time,road,cells,occupied,empty,avail,changed\n'; throw e; });
    await writeFile(f, prev + rows.map(r => tw.slice(11, 16) + ',' + r.join(',')).join('\n') + '\n'); wrote++;
    console.log(tw.slice(0, 16), '路段', snap.roads.length, '格子', rows.reduce((a, r) => a + r[1], 0), '空格', rows.reduce((a, r) => a + r[3], 0), '假空格', Object.values(phantoms(state).roads).flat().length);
  }
  if (!wrote) return;
  await writeFile(out + '/state.json.gz', gzipSync(JSON.stringify(state)));
  await writeFile(out + '/phantom.json', JSON.stringify(phantoms(state)));
  const today = new Date(state.at + 288e5).toISOString().slice(0, 10), oldest = new Date(state.at + 288e5 - KEEP_RAW * 864e5).toISOString().slice(0, 10);
  for (const n of await readdir(out + '/raw')) {
    const p = `${out}/raw/${n}`;
    if (n.slice(0, 10) < oldest) await unlink(p);
    else if (n.endsWith('.csv') && n.slice(0, 10) < today) { await writeFile(p + '.gz', gzipSync(await readFile(p))); await unlink(p); }
  }
}
if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) await main(process.argv.slice(2));
