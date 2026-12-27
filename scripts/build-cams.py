"""產生 cams.json：台北路口攝影機的座標與頁面編號。
用法：python3 scripts/build-cams.py <臺北市CCTV設施.csv> <livecam.tw 網站地圖.xml>
CSV 來源：https://data.taipei/dataset/detail?id=50a5c4ec-9515-4c30-b83f-30b66e37053d
"""
import csv, json, re, sys

have = set(re.findall(r'/cam/BOT(\w+)/', open(sys.argv[2], encoding='utf-8').read()))
# 快速道路、高架、隧道內和匝道的鏡頭看不到路邊車格
skip = re.compile(r'快|高架|匝道|交流道|\dK\+|^環東|^新生高|^大直橋$')
cams = []
for r in csv.DictReader(open(sys.argv[1], encoding='big5hkscs')):
    m = re.match(r'(\w+)-(.+)', r['攝影機編號'].strip())
    x, y = float(r['WGSX'] or 0), float(r['WGSY'] or 0)
    if m and m[1] in have and not skip.search(m[2]) and 121.4 < x < 121.7 and 24.9 < y < 25.25:
        cams.append([m[1], m[2].strip(), y, x])
open('cams.json', 'w', encoding='utf-8').write('[\n' + ',\n'.join(json.dumps(c, ensure_ascii=False, separators=(',', ':')) for c in cams) + '\n]\n')
print(len(cams), '支')
