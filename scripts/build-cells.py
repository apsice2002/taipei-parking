#!/usr/bin/env python3
"""從臺北市路邊停車格位圖資（SHP）找出一般小型車不能停的專用格，輸出 special.json：{路段代碼: [格號, ...]}。
用法：python3 -I scripts/build-cells.py [已下載的 zip]"""
import collections, io, json, os, re, struct, sys, urllib.request, zipfile

SOURCE = 'https://data.taipei/api/frontstage/tpeod/dataset/resource.download?rid=7e2f32a0-9201-4666-a0ed-11034e6c2b66'
# 03 身心障礙、05 警車、06 大型車、07 貨車裝卸、08 計程車、17 消防車、21 垃圾車、47 博愛車位
SPECIAL = {'03', '05', '06', '07', '08', '17', '21', '47'}
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


def rows(b, want):
    count, head, size = struct.unpack('<IHH', b[4:12])
    cols, i, at = {}, 32, 1
    while b[i] != 13:
        name = b[i:i + 11].split(b'\0')[0].decode().lower()
        if name in want:
            cols[name] = (at, at + b[i + 16])
        at += b[i + 16]
        i += 32
    if set(cols) != set(want):
        raise SystemExit('圖資欄位改了：' + str(sorted(cols)))
    for k in range(count):
        r = b[head + k * size:head + (k + 1) * size]
        if r[:1] != b'*':
            yield [r[slice(*cols[w])].decode('utf-8', 'replace').strip() for w in want]


def main(argv):
    if argv:
        data = open(argv[0], 'rb').read()
    else:
        data = urllib.request.urlopen(urllib.request.Request(SOURCE, headers={'User-Agent': 'Mozilla/5.0'}), timeout=120).read()
    z = zipfile.ZipFile(io.BytesIO(data))
    dbf = z.read(next(n for n in z.namelist() if n.lower().endswith('.dbf')))
    known = {o['i'][2:] for o in json.load(open(os.path.join(ROOT, 'roads.json'), encoding='utf-8')) if o['c'] == 0}
    special, normal = collections.defaultdict(set), set()
    for kind, road, cell in rows(dbf, ('pktype', 'rdcode', 'pkid')):
        cell = re.sub(r'^0+(?=\d)', '', cell)
        if road not in known or not cell:
            continue
        if kind in SPECIAL:
            special[road].add(cell)
        else:
            normal.add((road, cell))
    out = {}
    for road in sorted(special):  # 同一格號同時有一般格時，不當成專用格
        cells = sorted(c for c in special[road] if (road, c) not in normal)
        if cells:
            out[road] = cells
    total = sum(map(len, out.values()))
    if total < 1500 or len(normal) < 20000:
        raise SystemExit(f'數量不合理，不更新：專用格 {total}、一般格 {len(normal)}')
    with open(os.path.join(ROOT, 'special.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print('專用格', total, '路段', len(out))


main(sys.argv[1:])
