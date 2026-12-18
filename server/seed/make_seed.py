"""stores/out/shops_cat.json → D1 시드 SQL.
골목 배정: 상권 경계 안이면 그 상권, 밖이어도 150m 안이면 가장 가까운 상권, 아니면 '골목 밖'.
카테고리 칸(cat_*)과 술 칸(drink_*)은 stores/categorize.py 결과에서 이렇게 만든다.
  - 신뢰도 high·medium인 주 카테고리: 예. 공식 코드가 받치면 how=official, 상호명만이면 how=name
  - 휴게음식점 신고만 있는 가게: 술 판매, 술이 있어야 하는 카테고리(포차·바·맥주), 술 종류 전부 아니요 (how=law)
  - 그 밖의 칸은 비워 둔다(모름). 아니요는 현장 확인이나 가게 입력으로만 생긴다.
가게 PIN은 시드에 넣고, 따로 pins.csv로만 뽑는다 (가게에 직접 전달용, 공유 금지)."""
import json, secrets, csv, sys
import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'stores'))
from taxonomy import NEEDS_ALCOHOL, DRINKS, CAT_IDS

shops = json.load(open(sys.argv[1]))
out = open(sys.argv[2], 'w', encoding='utf-8')
pins = csv.writer(open(sys.argv[3], 'w', newline='', encoding='utf-8'))
pins.writerow(['가게ID', '가게명', 'PIN'])
q = lambda s: "NULL" if s is None or s == '' else "'" + str(s).replace("'", "''") + "'"
AT = "'2026-12-15T00:00:00Z'"
names = sorted({s['zone'] for s in shops} | {s['near_zone'] for s in shops})
for z in names:
    out.write(f"INSERT OR IGNORE INTO zones (id, name) VALUES ({q(z)}, {q(z)});\n")
n_attr = 0
def attr(sid, k, v, how, by):
    global n_attr
    n_attr += 1
    out.write(f"INSERT OR IGNORE INTO attrs (shop_id,key,v,how,by_who,at) VALUES ({q(sid)},{q(k)},{q(v)},{q(how)},{q(by)},{AT});\n")

for s in shops:
    zone = s['zone'] if s['zone'] != '골목 밖' else (s['near_zone'] if s['near_m'] <= 150 else '골목 밖')
    pin = f"{secrets.randbelow(9000)+1000}"
    pins.writerow([s['id'], s['name'], pin])
    cand = int(s['night_candidate'] and not s.get('excluded'))
    out.write("INSERT OR REPLACE INTO shops (id,name,cats,cat,cat_conf,area_m2,hold,lat,lng,zone,near_zone,near_m,floor,src_license,src_sbiz,night_candidate,exists_state,shop_pin) VALUES ("
              + ",".join([q(s['id']), q(s['name']), q(json.dumps(s['cats'], ensure_ascii=False)), q(s.get('cat')), q(s.get('cat_conf')),
                          'NULL' if s.get('area_m2') is None else str(s['area_m2']), q(s.get('hold')),
                          str(s['lat']), str(s['lng']), q(zone), q(s['near_zone']), str(s['near_m']),
                          q(s.get('floor')), q(s['srcs'].get('license')), q(s['srcs'].get('sbiz')), str(cand), "'unknown'", q(pin)]) + ");\n")
    law = s.get('law_no_alcohol')
    for k, a in s['attrs'].items():
        if a['v'] in ('yes', 'no') and a['how'] and not (law and k == 'serves_alcohol'):
            attr(s['id'], k, a['v'], a['how'], a['by'])
    if s.get('cat') and s.get('cat_conf') in ('high', 'medium'):
        how = 'official' if any(x != 'name' for x in s.get('cat_support', [])) else 'name'
        attr(s['id'], 'cat_' + s['cat'], 'yes', how, 'categorize')
    for d, a in (s.get('drinks') or {}).items():
        attr(s['id'], 'drink_' + d, a['v'], a['how'], 'categorize')
    for k, f in (s.get('flags') or {}).items():   # 착한가격업소·모범음식점·관광식당 (stores/enrich.py)
        attr(s['id'], k, 'yes', 'official', 'enrich')
    if law:
        attr(s['id'], 'serves_alcohol', 'no', 'law', 'food_sanitation_act_21_8')
        for c in NEEDS_ALCOHOL:
            attr(s['id'], 'cat_' + c, 'no', 'law', 'food_sanitation_act_21_8')
print('shops', len(shops), 'attrs', n_attr)
