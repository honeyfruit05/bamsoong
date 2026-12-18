# 공식 자료에서 가게 한 줄 설명의 재료를 뽑는다 (stores/out/shops_cat.json → seed/facts.sql)
# sub: 인허가 세부 업종(가장 구체적인 것), menu_ko: 모범음식점 주메뉴 또는 착한가격업소 대표 메뉴
import json, os
here = os.path.dirname(__file__)
shops = json.load(open(os.path.join(here, '../../stores/out/shops_cat.json')))
GENERIC = {'기타', '한식', '경양식', '카페', '커피숍', '까페', '일식', '중국식', '분식', '기타 휴게음식점', '그 외 기타 간이 음식점', '일반조리판매', '편의점', '기타 한식 음식점', '기타 일식 음식점', '기타 서양식 음식점', '다방', '일반 유흥 주점', '뷔페', '뷔페식', '패밀리레스트랑', '패스트푸드'}
q = lambda v: "NULL" if v is None else "'" + str(v).replace("'", "''") + "'"
rows = []
for s in shops:
    sub = next((c for c in s['cats'] if c not in GENERIC), None)
    menu = src = price = None
    gm = [m for m in (s.get('good_menu') or []) if m.get('menu') and '뷔페' not in m['menu']]
    if gm: menu, src, price = gm[0]['menu'], 'fair', gm[0].get('price')
    elif s.get('official_menu'): menu, src = s['official_menu'].split(',')[0].strip(), 'model'
    if sub or menu: rows.append(f"INSERT OR REPLACE INTO facts (shop_id, sub, menu_ko, menu_src, price) VALUES ({q(s['id'])},{q(sub)},{q(menu)},{q(src)},{q(price)});")
open(os.path.join(here, 'facts.sql'), 'w').write('\n'.join(rows) + '\n')
print(len(rows), 'rows')
