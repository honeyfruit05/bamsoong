# 밤테이블 골목 데이터 (본선 전 미리 계산, 출처와 기간을 함께 적는다)
# 입력: 상권 영역(OA-15560 기반 seongsu_areas.json), 추정매출 2025(OA-15572), S-DoT 2026.10.12~11.15(OA-15969 주간 파일),
#       단기체류 외국인 생활인구 2026년 7월(OA-23018), 가게 2,955곳(shops_cat.json)
# 출력: server/seed/bamtable.sql, server/public/data/alleys.json
import json, math, pandas as pd, os
H = '/home/claude'
areas = json.load(open(f'{H}/stores/seongsu_areas.json'))
shops = json.load(open(f'{H}/stores/out/shops_cat.json'))
VENUE = (127.058195, 37.54142)

sales = pd.read_csv(f'{H}/data/sales/sales2025.csv', encoding='cp949')
food = sales[sales['서비스_업종_코드'].str.startswith('CS1')]
g = food.groupby('상권_코드')[['당월_매출_금액', '시간대_00~06_매출_금액', '시간대_21~24_매출_금액', '시간대_17~21_매출_금액']].sum()
night_share = ((g['시간대_00~06_매출_금액'] + g['시간대_21~24_매출_금액']) / g['당월_매출_금액']).to_dict()
eve_share = (g['시간대_17~21_매출_금액'] / g['당월_매출_금액']).to_dict()

sd = pd.read_pickle(f'{H}/data/sdot/sdot.pkl')
sd = sd[sd.dong.str.contains('Seongsu', na=False)]
DONG_EN = {'Seongsu1ga1(il)-dong': '성수1가1동', 'Seongsu1ga2(i)-dong': '성수1가2동', 'Seongsu2ga1(il)-dong': '성수2가1동', 'Seongsu2ga3(sam)-dong': '성수2가3동'}
night = sd[sd.h.isin([22, 23, 0])]
sdot = {}
for en, ko in DONG_EN.items():
    x = night[(night.dong == en) & (night.type == 'residential_area')].navg.dropna()
    if not len(x): continue
    sdot[ko] = {'sensors': int(night[(night.dong == en) & (night.type == 'residential_area')].serial.nunique()), 'mean': round(float(x.mean()), 1), 'p90': round(float(x.quantile(.9)), 1), 'over50': round(float((x > 50).mean()), 3)}
sdot_period = f"{sd.time.min():%Y.%m.%d}~{sd.time.max():%Y.%m.%d}"

fo = pd.read_csv(f'{H}/data/raw/TEMP_FOREIGNER_DONG_202607.csv', encoding='utf-8-sig', index_col=False, header=0,
                 names=['day', 'hour', 'dong', 'total', 'cn', 'other'], usecols=range(6))
DONG_CODE = {'성수1가1동': 11200650, '성수1가2동': 11200660, '성수2가1동': 11200670, '성수2가3동': 11200690}
foreign = {}
for ko, code in DONG_CODE.items():
    x = fo[fo.dong == code]
    if len(x): foreign[ko] = {int(h): round(float(v)) for h, v in x.groupby('hour').total.mean().items()}

def dist(a, b): return math.hypot((a[0] - b[0]) * 88200, (a[1] - b[1]) * 111000)
def centroid(rings):
    pts = rings[0]; return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))

ALLEYS = [
    # (id, 상권 코드, 역할, 이름)
    # 시범 골목 (2026.12.18 바꿈): 서울 제안 골목과 같은 B안 원칙. 성수 13개 상권 중 21~06시 외식 매출 비중이
    # 서울 골목상권 하위 1/4~중앙값(8.5~15.7%)이고 17~21시 외식 매출이 상위 1/3(연 21.8억원 이상)인 곳.
    # 성수는 카페 낮 매출이 커서 '저녁 비중 중앙값 이상' 조건은 뺀다. 예전 3곳(성수초등학교, 성수2가3동주민센터,
    # 성수역 골목형상점가)은 밤 비중 4% 안팎이라 수익이 안 난다고 보고 뺐다.
    ('A3110131', '3110131', 'pilot', None),
    ('A3130070', '3130070', 'pilot', None),
    ('A3110134', '3110134', 'reference', None),
    ('DEMO', None, 'demo', '상상플래닛 야장'),
]
out, sql = [], []
OLD = "('A3110137','A3110132','A3130071')"
for t in ('alley_shops', 'sittings', 'visits', 'votes', 'reports', 'weeks'):
    sql.append(f"DELETE FROM {t} WHERE alley_id IN {OLD};")
sql.append(f"DELETE FROM alleys WHERE id IN {OLD};  -- 예전 시범 골목 (2026.12.18 교체)")
q = lambda v: 'NULL' if v is None else ("'" + str(v).replace("'", "''") + "'" if isinstance(v, str) else str(v))
for aid, code, role, nm in ALLEYS:
    if code:
        a = areas[code]; name = a['name']; dong = a['adm']; c = centroid(a['rings']); rings = a['rings']
        members = [s for s in shops if s.get('zone') == name and s.get('night_candidate') and not s.get('excluded')]
        ns, es = night_share.get(int(code)), eve_share.get(int(code))
    else:
        # 대회장(뚝섬로13길 38)의 행정동: 소상공인 상가정보 2026.9 행정동명 = 성수2가1동
        name = nm; dong = '성수2가1동'; c = VENUE; rings = None
        members = [s for s in shops if dist((s['lng'], s['lat']), VENUE) <= 150 and s.get('night_candidate') and not s.get('excluded')]
        ns = es = None
    members.sort(key=lambda s: dist((s['lng'], s['lat']), c))
    out.append({'id': aid, 'trdar': code, 'role': role, 'name': name, 'dong': dong, 'lng': round(c[0], 6), 'lat': round(c[1], 6), 'rings': rings,
                'night_share': None if ns is None else round(ns, 4), 'eve_share': None if es is None else round(es, 4), 'candidates': len(members)})
    sql.append(f"INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ({q(aid)},{q(code)},{q(role)},{q(name)},{q(dong)},{c[0]:.6f},{c[1]:.6f},{q(None if ns is None else round(ns, 4))},{q(None if es is None else round(es, 4))});")
    for s in members[:40]:
        sql.append(f"INSERT OR IGNORE INTO alley_shops (alley_id, shop_id) VALUES ({q(aid)},{q(s['id'])});")
# 비교 장소: 인사동은 매출 기준선만
ins = 3120008
out.append({'id': 'INSADONG', 'trdar': str(ins), 'role': 'compare', 'name': '인사동', 'dong': '종로1·2·3·4가동', 'night_share': round(night_share[ins], 4), 'eve_share': round(eve_share[ins], 4)})
sql.append(f"INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('INSADONG','{ins}','compare','인사동','종로1·2·3·4가동',126.98505,37.57406,{round(night_share[ins], 4)},{round(eve_share[ins], 4)});")
meta = {'sources': [
    {'name': '서울시 상권분석서비스 추정매출-상권 (OA-15572)', 'period': '2025년 1~4분기', 'use': '외식업 21~06시 매출 비중'},
    {'name': '스마트서울 도시데이터 센서(S-DoT) 환경정보 (OA-15969 주간 파일)', 'period': sdot_period, 'use': '성수 4개 동 주거지역 센서 22~01시 소음'},
    {'name': '단기체류 외국인 행정동별 생활인구 (OA-23018)', 'period': '2026년 7월', 'use': '시간대별 외국인 체류'},
    {'name': '서울시 일반·휴게음식점 인허가 (OA-23056 등)와 소상공인 상가정보 2026.9', 'period': '2026.12 수집', 'use': '골목 가게 후보'}
], 'sdot': sdot, 'foreign': foreign}
json.dump({'alleys': out, **meta}, open(f'{H}/server/public/data/alleys.json', 'w'), ensure_ascii=False, separators=(',', ':'))
sql.append("INSERT OR REPLACE INTO kv (k, v) VALUES ('baseline', " + q(json.dumps(meta, ensure_ascii=False)) + ");")
# 공식 메뉴 줄(착한가격업소·모범음식점)은 따로 넣은 것이라 다시 만들 때 지우지 않는다
old = f'{H}/server/seed/bamtable.sql'
keep = [l for l in open(old).read().splitlines() if l.startswith('INSERT OR IGNORE INTO menu_items')] if os.path.exists(old) else []
open(f'{H}/server/seed/bamtable.sql', 'w').write('\n'.join(sql + keep) + '\n')
for a in out: print(a['id'], a['name'], a['role'], a.get('night_share'), a.get('candidates'))
print('sdot', sdot_period, sdot); print('foreign 21h', {k: v.get(21) for k, v in foreign.items()})
