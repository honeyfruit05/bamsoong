# 사용자 앱·공직자 프로그램의 밤빛 지도 데이터: 가게 불빛 좌표, 도로명주소로 이은 길, 상권 중심
# 입력: out/shops_cat.json / 출력: ../server/public/data/lights.json
import json, re, math, collections, os
shops = json.load(open(os.path.join(os.path.dirname(__file__), 'out/shops_cat.json')))
GROUPS = ['sodium', 'neon', 'warm', 'cyan', 'green', 'none']
GROUP = {'pocha':0,'kbbq':0,'chimaek':0,'seafood':0,'bar':1,'beer':1,'live':1,'kmeal':2,'snack':2,'chinese':2,'japanese':2,'western':2,'world':2,'cafe':3,'conv':4}
LATE = {'pocha':.9,'chimaek':.85,'beer':.85,'bar':.9,'live':.85,'kbbq':.65,'kmeal':.45,'seafood':.6,'japanese':.55,'chinese':.45,'western':.45,'world':.4,'snack':.35,'cafe':.15,'conv':.55}
pts, info = [], []   # info: 불빛을 눌렀을 때 보여 줄 가게 정보 (points와 같은 순서)
for s in shops:
    if s.get('excluded'): continue
    c = s.get('cat')
    a = LATE.get(c, .2)
    if s.get('law_no_alcohol') and GROUP.get(c) in (0, 1): a *= .8
    pts.append([round(s['lng'], 5), round(s['lat'], 5), GROUP.get(c, 5), round(a, 2)])
    info.append([s['id'], s['name'], c or '', s.get('floor') or '', s.get('zone') if s.get('zone') and s['zone'] != '골목 밖' else ''])
ROAD = re.compile(r'(?:^|\s)([가-힣]+\d*(?:로|길)(?:\d+[가-힣]?길)?)\s*(\d+)')
roads = collections.defaultdict(list)
for s in shops:
    m = ROAD.search(s.get('addr') or '')
    if m: roads[(m.group(1), int(m.group(2)) % 2)].append((int(m.group(2)), s['lng'], s['lat']))
lines = []
for (name, side), ps in roads.items():
    ps.sort(); cur = []
    for (n1, x1, y1), (n2, x2, y2) in zip(ps, ps[1:]):
        if math.hypot((y1 - y2) * 111000, (x1 - x2) * 88200) > 140:
            if len(cur) > 1: lines.append({'m': name.endswith('로'), 'p': cur})
            cur = []; continue
        if not cur: cur = [[round(x1, 5), round(y1, 5)]]
        cur.append([round(x2, 5), round(y2, 5)])
    if len(cur) > 1: lines.append({'m': name.endswith('로'), 'p': cur})
zones = collections.defaultdict(list)
for s in shops:
    if s.get('night_candidate') and s.get('zone') and s['zone'] != '골목 밖': zones[s['zone']].append((s['lng'], s['lat']))
zc = {z: [round(sum(p[0] for p in v) / len(v), 5), round(sum(p[1] for p in v) / len(v), 5), len(v)] for z, v in zones.items()}
out = {'groups': GROUPS, 'venue': [127.058195, 37.54142], 'points': pts, 'roads': lines, 'zones': zc,
       'note': '불빛 세기는 업종별 밤 영업 가능성 어림값이다. 확인된 값은 API가 따로 준다'}
path = os.path.join(os.path.dirname(__file__), '../server/public/data/lights.json')
json.dump(out, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
ipath = os.path.join(os.path.dirname(__file__), '../server/public/data/lights_info.json')
json.dump({'src': '서울시 일반·휴게음식점 인허가 정보, 소상공인시장진흥공단 상가(상권)정보', 'cols': ['id', 'name', 'cat', 'floor', 'zone'], 'rows': info}, open(ipath, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(info), 'info', os.path.getsize(ipath) // 1024, 'KB')
print(len(pts), 'points', len(lines), 'roads', len(zc), 'zones', os.path.getsize(path) // 1024, 'KB')
