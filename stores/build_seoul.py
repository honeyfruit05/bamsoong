# 서울 전역 테이블 자리: 서울 달빛야장 6곳(서울시 2026.9 선정) + 밤테이블 제안 골목 (성수 시범 3곳과 같은 기준으로 서울에서 발굴)
# 입력: 상권 영역(OA-15560, /tmp/area), 추정매출 2025(OA-15572), 소상공인 상가(상권)정보 서울 2026.9
# 출력: server/seed/seoul.sql, server/public/data/alleys.json 에 골목 추가, lights.json / lights_info.json 에 불빛 추가
# build_bamtable.py, build_lights.py 다음에 돌린다
import json, os, pandas as pd, shapefile
from pyproj import Transformer
from shapely.geometry import shape, Point, mapping
from shapely.ops import transform as stx

H = '/home/claude'
S = f'{H}/server'
TO_LL = Transformer.from_crs(5181, 4326, always_xy=True).transform
TO_TM = Transformer.from_crs(4326, 5181, always_xy=True).transform

# 1) 상권별 외식 매출 비중 (2025년 4개 분기 합)
sales = pd.read_csv(f'{H}/data/sales/sales2025.csv', encoding='cp949')
food = sales[sales['서비스_업종_코드'].str.startswith('CS1')]
g = food.groupby(['상권_코드', '상권_코드_명', '상권_구분_코드_명'])[['당월_매출_금액', '시간대_00~06_매출_금액', '시간대_21~24_매출_금액', '시간대_17~21_매출_금액']].sum().reset_index()
g['night'] = (g['시간대_00~06_매출_금액'] + g['시간대_21~24_매출_금액']) / g['당월_매출_금액']
g['eve'] = g['시간대_17~21_매출_금액'] / g['당월_매출_금액']
g['tot'] = g['당월_매출_금액']

r = shapefile.Reader('/tmp/area/서울시 상권분석서비스(영역-상권).shp', encoding='utf-8')
geo = {}
for sr in r.shapeRecords():
    rec = sr.record
    geo[int(rec['TRDAR_CD'])] = {'name': rec['TRDAR_CD_N'], 'kind': rec['TRDAR_SE_1'], 'gu': rec['SIGNGU_CD_'], 'dong': rec['ADSTRD_CD_'], 'tm': shape(sr.shape.__geo_interface__)}
g['gu'] = g['상권_코드'].map(lambda c: geo.get(c, {}).get('gu', ''))

# 2) 서울 달빛야장 6곳: 서울시가 밝힌 행정동과 이름으로 상권분석서비스 영역에 맞춤 (자체 매칭)
#    exact = 상권 이름이 같음, dong = 그 동의 유일한 상권, approx = 같은 동의 가장 가까운 상권 (정확한 범위는 구청 확인 필요)
DALBIT = [
    ('사당오락 달빛야장', '관악구 남현동', 3110902, 'dong'),
    ('건대 맛의거리', '광진구 화양동', 3120053, 'approx'),
    ('사당1동 먹자골목', '동작구 사당동', 3130274, 'exact'),
    ('세로수길', '강남구 신사동', 3120186, 'approx'),
    ('창동역 상점가', '도봉구 창동', 3130153, 'exact'),
    ('상봉 먹자골목', '중랑구 상봉동', 3120069, 'approx'),
]
# 3) 제안 골목 (2026.12.18 바꿈): 저녁 장사는 되는데 21시가 넘으면 빠지는 역 앞 골목
#    골목상권, 17~21시 외식 매출 상위 1/3, 17~21시 비중 중앙값 이상, 21~06시 비중 하위 1/4~중앙값,
#    역 출구 상권, 달빛야장이 없는 자치구에서 구마다 하나 (17~21시 매출 큰 순)
#    서울시 선정 6곳은 이미 밤 장사가 되는 큰 상권이라, 밤 매출이 아예 없는 골목은 야장을 놓아도 수익이 안 난다고 봄
al = g[g['상권_구분_코드_명'] == '골목상권']
al = al.assign(eve_amt=al['시간대_17~21_매출_금액'])
e67, e50, n25, n50 = al['eve_amt'].quantile(2 / 3), al['eve'].quantile(.5), al['night'].quantile(.25), al['night'].quantile(.5)
dalbit_gu = {geo[c]['gu'] for _, _, c, _ in DALBIT}
cand = al[(al['eve_amt'] >= e67) & (al['eve'] >= e50) & (al['night'] >= n25) & (al['night'] < n50) & al['상권_코드_명'].str.contains('역') & ~al['gu'].isin(dalbit_gu | {'성동구'})].sort_values('eve_amt', ascending=False)
EXCLUDE = {3110312}   # 안암역 2번: 팀 판단으로 제외 (2026.12.18)
PROPOSED = [c for c in cand.drop_duplicates('gu')['상권_코드'].tolist() if c not in EXCLUDE]
RULE = {'eve_min_eok': round(e67 / 1e8, 1), 'eve_share_min': round(e50, 3), 'night_min': round(n25, 3), 'night_max': round(n50, 3), 'n_alley': int(len(al))}

def ll_rings(tm):
    polys = [tm] if tm.geom_type == 'Polygon' else list(tm.geoms)
    return [[[round(x, 6), round(y, 6)] for x, y in (TO_LL(*p) for p in poly.exterior.coords)] for poly in polys]

row = g.set_index('상권_코드')
items = []
for name, where, code, match in DALBIT:
    x = geo[code]; c = stx(TO_LL, x['tm'].centroid)
    items.append({'id': f'D{code}', 'trdar': str(code), 'role': 'dalbit', 'name': name, 'dong': f"{x['gu']} {x['dong']}", 'where': where, 'match': match, 'area_name': x['name'],
                  'lng': round(c.x, 6), 'lat': round(c.y, 6), 'night_share': round(float(row.loc[code, 'night']), 4), 'eve_share': round(float(row.loc[code, 'eve']), 4), 'rings': ll_rings(x['tm']), 'tm': x['tm']})
for code in PROPOSED:
    x = geo[code]; c = stx(TO_LL, x['tm'].centroid)
    items.append({'id': f'P{code}', 'trdar': str(code), 'role': 'proposed', 'name': x['name'], 'dong': f"{x['gu']} {x['dong']}", 'match': 'exact', 'area_name': x['name'],
                  'lng': round(c.x, 6), 'lat': round(c.y, 6), 'night_share': round(float(row.loc[code, 'night']), 4), 'eve_share': round(float(row.loc[code, 'eve']), 4), 'rings': ll_rings(x['tm']), 'tm': x['tm']})

# 4) 불빛: 골목 영역(+30m) 안의 음식점 (소상공인 상가정보)
CAT = {('주점', '요리 주점'): 'pocha', ('주점', '생맥주 전문'): 'beer', ('주점', '일반 유흥 주점'): 'bar', ('주점', '무도 유흥 주점'): 'bar',
       ('한식', '돼지고기 구이/찜'): 'kbbq', ('한식', '소고기 구이/찜'): 'kbbq', ('한식', '곱창 전골/구이'): 'kbbq', ('한식', '닭/오리고기 구이/찜'): 'kbbq',
       ('한식', '횟집'): 'seafood', ('한식', '해산물 구이/찜'): 'seafood', ('기타 간이', '치킨'): 'chimaek', ('기타 간이', '김밥/만두/분식'): 'snack',
       ('기타 간이', '빵/도넛'): 'cafe', ('비알코올', '카페'): 'cafe', ('기타 간이', '아이스크림/빙수'): 'cafe', ('기타 간이', '떡/한과'): 'snack',
       ('중식', '중국집'): 'chinese', ('중식', '마라탕/훠궈'): 'chinese', ('일식', '일식 회/초밥'): 'japanese', ('일식', '일식 면 요리'): 'japanese',
       ('일식', '일식 카레/돈가스/덮밥'): 'japanese', ('일식', '기타 일식 음식점'): 'japanese', ('서양식', '경양식'): 'western', ('서양식', '파스타/스테이크'): 'western',
       ('서양식', '기타 서양식 음식점'): 'western', ('서양식', '패밀리레스토랑'): 'western', ('기타 간이', '피자'): 'western', ('기타 간이', '버거'): 'western',
       ('기타 간이', '토스트/샌드위치/샐러드'): 'snack', ('동남아시아', '베트남식 전문'): 'world', ('동남아시아', '기타 동남아식 전문'): 'world', ('기타 외국', '분류 안된 외국식 음식점'): 'world'}
GROUP = {'pocha': 0, 'kbbq': 0, 'chimaek': 0, 'seafood': 0, 'bar': 1, 'beer': 1, 'live': 1, 'kmeal': 2, 'snack': 2, 'chinese': 2, 'japanese': 2, 'western': 2, 'world': 2, 'cafe': 3, 'conv': 4}
LATE = {'pocha': .9, 'chimaek': .85, 'beer': .85, 'bar': .9, 'live': .85, 'kbbq': .65, 'kmeal': .45, 'seafood': .6, 'japanese': .55, 'chinese': .45, 'western': .45, 'world': .4, 'snack': .35, 'cafe': .15, 'conv': .55}
sb = pd.read_csv(f'{H}/data/sbiz_seoul_202609.csv', usecols=['상가업소번호', '상호명', '지점명', '상권업종대분류명', '상권업종중분류명', '상권업종소분류명', '층정보', '경도', '위도'])
sb = sb[sb['상권업종대분류명'] == '음식'].dropna(subset=['경도', '위도'])
xs, ys = TO_TM(sb['경도'].values, sb['위도'].values)
sb = sb.assign(x=xs, y=ys)
L = json.load(open(f'{S}/public/data/lights.json'))
I = json.load(open(f'{S}/public/data/lights_info.json'))
old = {a['name'] for a in json.load(open(f'{S}/public/data/alleys.json'))['alleys'] if a.get('role') in ('dalbit', 'proposed')} | {'안암역 2번'}
keep = [i for i, r in enumerate(I['rows']) if r[4] not in old]
L['points'] = [L['points'][i] for i in keep]; I['rows'] = [I['rows'][i] for i in keep]
added = {}
for it in items:
    area = it['tm'].buffer(30)
    minx, miny, maxx, maxy = area.bounds
    box = sb[(sb.x >= minx) & (sb.x <= maxx) & (sb.y >= miny) & (sb.y <= maxy)]
    n = 0
    for s in box.itertuples():
        if not area.contains(Point(s.x, s.y)): continue
        mid = s.상권업종중분류명 if isinstance(s.상권업종중분류명, str) else ''
        c = CAT.get((mid, s.상권업종소분류명), 'kmeal' if mid == '한식' else '')
        nm = s.상호명 + (f' {s.지점명}' if isinstance(s.지점명, str) and s.지점명 else '')
        fl = '' if pd.isna(s.층정보) else str(s.층정보).replace('.0', '')
        L['points'].append([round(s.경도, 5), round(s.위도, 5), GROUP.get(c, 5), LATE.get(c, .2)])
        I['rows'].append([s.상가업소번호, nm, c, fl, it['name']])
        n += 1
    added[it['name']] = n
    it['shops_seen'] = n
I['src'] = '서울시 일반·휴게음식점 인허가 정보, 소상공인시장진흥공단 상가(상권)정보 2026.9'
json.dump(L, open(f'{S}/public/data/lights.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump(I, open(f'{S}/public/data/lights_info.json', 'w'), ensure_ascii=False, separators=(',', ':'))

# 5) 골목 표와 지도 경계
q = lambda v: 'NULL' if v is None else (str(v) if isinstance(v, (int, float)) else "'" + str(v).replace("'", "''") + "'")
sql = ['-- 서울 전역 테이블 자리 (build_seoul.py). 달빛야장 6곳과 제안 골목', "DELETE FROM alleys WHERE role='proposed';  -- 제안 골목 기준을 바꾸면 예전 골목이 남지 않게"]
for it in items:
    sql.append(f"INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ({q(it['id'])},{q(it['trdar'])},{q(it['role'])},{q(it['name'])},{q(it['dong'])},{it['lng']},{it['lat']},{it['night_share']},{it['eve_share']});")
open(f'{S}/seed/seoul.sql', 'w').write('\n'.join(sql) + '\n')
A = json.load(open(f'{S}/public/data/alleys.json'))
A['alleys'] = [a for a in A['alleys'] if a.get('role') not in ('dalbit', 'proposed')] + [{k: v for k, v in it.items() if k != 'tm'} for it in items]
A['seoul_rule'] = RULE
A['sources'] = [s for s in A['sources'] if '달빛야장' not in s['name']] + [
    {'name': '서울시 서울 달빛야장 선정 6곳 (2026.9.14 발표, 행정동은 내 손안에 서울 2026.10.20)', 'period': '2026.9', 'use': '서울시 선정 골목 (상권 영역은 자체 매칭)'},
    {'name': '소상공인시장진흥공단 상가(상권)정보 서울', 'period': '2026.9', 'use': '달빛야장·제안 골목 불빛'}]
json.dump(A, open(f'{S}/public/data/alleys.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('rule', RULE)
for it in items: print(it['role'], it['id'], it['name'], it['dong'], it['match'], 'night', it['night_share'], 'eve', it['eve_share'], 'lights', it['shops_seen'])
print('lights', len(L['points']), os.path.getsize(f'{S}/public/data/lights.json') // 1024, 'KB; info', os.path.getsize(f'{S}/public/data/lights_info.json') // 1024, 'KB')
