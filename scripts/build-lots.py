"""用停管處官方的「臺北市停車場資訊V2」重建 lots.json 裡的臺北市部分，新北市的資料原樣保留。
用法：python3 scripts/build-lots.py [已下載的 TCMSV_alldesc.xml]
"""
import json, math, re, sys, urllib.request

SOURCE = 'https://tcgbusfs.blob.core.windows.net/blobtcmsv/TCMSV_alldesc.xml'


def wgs(x, y):
    """TWD97 二度分帶轉經緯度"""
    a, f = 6378137, 1 / 298.257222101
    e2 = f * (2 - f); ep = e2 / (1 - e2); k0 = .9999
    mu = y / k0 / (a * (1 - e2 / 4 - 3 * e2**2 / 64 - 5 * e2**3 / 256))
    e1 = (1 - math.sqrt(1 - e2)) / (1 + math.sqrt(1 - e2))
    p = mu + (3 * e1 / 2 - 27 * e1**3 / 32) * math.sin(2 * mu) + (21 * e1**2 / 16 - 55 * e1**4 / 32) * math.sin(4 * mu) + 151 * e1**3 / 96 * math.sin(6 * mu)
    s, c, T = math.sin(p), math.cos(p), math.tan(p)**2
    C = ep * c * c; N = a / math.sqrt(1 - e2 * s * s); R = a * (1 - e2) / (1 - e2 * s * s)**1.5; d = (x - 250000) / (N * k0)
    lat = (p - N * math.tan(p) / R * (d * d / 2 - (5 + 3 * T + 10 * C - 4 * C * C - 9 * ep) * d**4 / 24)) * 180 / math.pi
    return round(lat, 5), round(121 + (d - (1 + 2 * T + C) * d**3 / 6) / c * 180 / math.pi, 5)


def fees(text):
    """回傳 ([最低, 最高], 單位)，只看小型車。h 每小時、t 每次、m 只有月租、f 免費、空字串代表看不出來"""
    s = re.sub(r'(\d),(?=\d{3})', r'\1', text).replace('：', ':').replace('（', '(').replace('）', ')')
    s = re.sub(r'\([^)]*\)', lambda m: '' if '元' not in m[0] else m[0], s)
    s = re.sub(r'(小型車|汽車)[及、]大型重型機車', r'\1', s)
    s = re.sub(r'(?:上限|管理費|加收|最高|消費金額|消費滿?|每滿)[^，。；、]{0,6}?\d+\s*元(?:/[時次])?', '', s)
    found, veh, mode = {'h': [], 't': []}, '小型車', ''
    for tok in re.finditer(r'(小型車|小客車|汽車|大客車|大型車|大貨車|(?:大型)?重型機車|機車|腳踏車|自行車)|(計時|計次|月租|月票|季租|年租|充電)|(\d+)\s*元(?:/|每)?(半小時|小時|時|次|月|日|天|季|年)?', s):
        if tok[1]: veh = tok[1]
        elif tok[2]: mode = tok[2]
        elif veh in ('小型車', '小客車', '汽車'):
            v, unit = int(tok[3]), tok[4]
            if unit == '半小時': v *= 2
            k = 'h' if unit in ('半小時', '小時', '時') else 't' if unit == '次' else '' if unit else {'計時': 'h', '計次': 't'}.get(mode, '')
            if k and 0 < v <= 600 and mode not in ('月租', '月票', '季租', '年租', '充電'): found[k].append(v)
    for k in 'ht':
        if found[k]: return [min(found[k]), max(found[k])], k
    if re.search(r'小型車:?免費|^免費', s): return [0, 0], 'f'
    return [], 'm' if re.search('[季月年][租票]|每[月季期]|/[月季]|機械式', s) else ''


def build(xml, old):
    tag = lambda m, k: (re.search(f'<{k}>(.*?)</{k}>', m, re.S) or ['', ''])[1].strip().replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>')
    num = lambda m, k: int(float(tag(m, k) or 0))
    prev = {o['i']: o for o in old if o['c'] == 0}
    out, seen = [], set()
    for m in re.findall(r'<PARK>(.*?)</PARK>', xml, re.S):
        i, car, name = tag(m, 'ID'), num(m, 'TOTALCAR'), re.sub(r'\s+', ' ', tag(m, 'NAME'))
        x, y = float(tag(m, 'TW97X') or 0), float(tag(m, 'TW97Y') or 0)
        if not (i and name and car > 0 and x > 2.8e5 and y > 2.75e6) or (name, tag(m, 'ADDRESS')) in seen: continue
        seen.add((name, tag(m, 'ADDRESS')))
        lat, lon = wgs(x, y)
        if not (24.94 < lat < 25.22 and 121.44 < lon < 121.68): continue
        p, h = tag(m, 'PAYEX'), tag(m, 'SERVICETIME'); r, u = fees(p)
        if i in prev and prev[i]['p'] == p: r, u = prev[i]['r'], prev[i]['u']  # 費率文字沒變就沿用
        o = {'i': i, 'c': 0, 'd': tag(m, 'AREA'), 'n': name, 'a': tag(m, 'ADDRESS'), 'y': lat, 'x': lon, 't': car, 'p': p,
             'h': '24 小時' if h == '00:00:00-23:59:59' else re.sub(r'(\d\d:\d\d):00', r'\1', h), 'r': r, 'u': u}
        if i in prev and prev[i].get('b'): o['b'] = 1
        for k, t in (('hc', 'Handicap_First'), ('pg', 'Pregnancy_First'), ('ev', 'ChargingStation')):
            if num(m, t) > 0: o[k] = num(m, t)
        if '路邊兼開' in tag(m, 'TYPE2'): o['rs'] = 1  # 停管處路邊開單人員兼管的平面停車場
        out.append(o)
    return out


def main():
    xml = open(sys.argv[1], encoding='utf-8').read() if len(sys.argv) > 1 else urllib.request.urlopen(SOURCE, timeout=60).read().decode('utf-8')
    old = json.load(open('lots.json', encoding='utf-8'))
    new, before = build(xml, old), sum(o['c'] == 0 for o in old)
    if len(new) < max(1000, before * .9): sys.exit(f'官方資料只有 {len(new)} 座，比原本的 {before} 座少太多，不更新')
    lots = sorted(new + [o for o in old if o['c']], key=lambda o: (-o['t'], o['i']))
    open('lots.json', 'w', encoding='utf-8').write('[\n' + ',\n'.join(json.dumps(o, ensure_ascii=False, separators=(',', ':')) for o in lots) + '\n]\n')
    print(f'臺北市 {before} → {len(new)} 座')


if __name__ == '__main__': main()
