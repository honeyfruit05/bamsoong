"""공식 지정 명단을 성수 가게 기준선에 붙인다. 저장·가공이 허락된 공공데이터만 쓴다.
  - 착한가격업소: 행정안전부 착한가격업소 현황(공공데이터포털 3045247 또는 15172358) 또는 서울시 착한가격업소(OA-1173)
  - 모범음식점: 서울시 성동구 모범음식점 지정 현황 (구청 데이터)
  - 관광식당: 행정안전부 식품_관광식당 조회서비스(15154897)에서 받은 CSV
카카오·네이버·구글 지도는 결과 저장을 허락하지 않아 쓰지 않는다.
사용: python3 enrich.py --good 착한가격.csv --model 모범음식점.csv --tourist 관광식당.csv
결과: out/shops_cat.json과 out/enrich.json에 flags(good_price, model_restaurant, tourist_restaurant)와 good_menu(메뉴·가격) 추가, out/enrich_report.json"""
import argparse, csv, json, re, sys, difflib

def sniff_rows(path):
    for enc in ('utf-8-sig', 'cp949', 'euc-kr'):
        try:
            with open(path, encoding=enc, newline='') as f:
                return list(csv.DictReader(f))
        except UnicodeDecodeError:
            continue
    raise SystemExit('인코딩을 모르겠어요: ' + path)

def pick(r, *names):
    for n in names:
        if r.get(n) and str(r[n]).strip() not in ('', 'null'):
            return str(r[n]).strip()
    return ''

ROAD = re.compile(r'(?:^|\s)([가-힣]+\d*(?:로|길)(?:\d+[가-힣]?길)?)\s*(\d+(?:-\d+)?)(?![\d가-힣]*길)')
def road_key(addr):
    a = re.sub(r'\s+', ' ', addr or '')
    a = re.sub(r'([가-힣])\s+(\d+[가-힣]?길)', r'\1\2', a)   # 마조로 3길 → 마조로3길
    m = ROAD.search(a)
    return (m.group(1) + ' ' + m.group(2)) if m else None

def norm(s):
    return re.sub(r'[\s()\[\]·.,\-_]|주식회사|\(주\)|점$|본점$|성수점$|성수$', '', (s or '').lower())

def same_name(a, b):
    a, b = norm(a), norm(b)
    return bool(a and b) and (a in b or b in a or difflib.SequenceMatcher(None, a, b).ratio() >= 0.7)

def in_seongsu(r):
    addr = pick(r, '주소', '도로명주소', '소재지도로명', '소재지(도로명)', '소재지', '소재지지번주소', 'ROAD_NM_ADDR')
    return '성수동' in addr, addr   # 우리 기준선은 성수동1가·2가 가게만 있다

def match(shops_by_road, shops, name, addr, permit=None):
    if permit:
        for s in shops:
            if s['srcs'].get('license') == permit:
                return s, 'permit'
    k = road_key(addr)
    for s in shops_by_road.get(k, []):
        if same_name(s['name'], name):
            return s, 'road+name'
    return None, None

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--good', nargs='*', default=[]); ap.add_argument('--model', nargs='*', default=[]); ap.add_argument('--tourist', nargs='*', default=[])
    ap.add_argument('--shops', default='out/shops_cat.json')
    a = ap.parse_args()
    shops = json.load(open(a.shops))
    by_road = {}
    for s in shops:
        by_road.setdefault(road_key(s.get('addr')), []).append(s)
    rep = {}
    for flag, files in (('good_price', a.good), ('model_restaurant', a.model), ('tourist_restaurant', a.tourist)):
        seen = hit = 0; miss = []
        for f in files:
            for r in sniff_rows(f):
                ok, addr = in_seongsu(r)
                if not ok:
                    continue
                if flag == 'tourist_restaurant' and pick(r, '영업상태코드', 'SALS_STTS_CD', '영업상태명') not in ('01', '영업/정상', '영업', ''):
                    continue
                if flag == 'good_price' and pick(r, '구분', '업종') and (not re.search(r'외식|한식|중식|일식|양식|요식|음식|베이커리|제과', pick(r, '구분', '업종', '업종1(대분류)')) or '비요식' in pick(r, '구분', '업종')):
                    continue
                seen += 1
                name = pick(r, '업소명', '모범식당명', '사업장명', 'BPLC_NM')
                s, how = match(by_road, shops, name, addr, pick(r, '허가번호', '관리번호') or None)
                if not s:
                    miss.append(name + ' | ' + addr); continue
                hit += 1
                s.setdefault('flags', {})[flag] = {'v': 'yes', 'how': 'official', 'match': how}
                if flag == 'model_restaurant' and pick(r, '주메뉴', '주된음식'):
                    s['official_menu'] = pick(r, '주메뉴', '주된음식')
                if flag == 'good_price':
                    menus = []
                    for i in range(1, 6):
                        m, p = pick(r, f'메뉴{i}', f'착한가격메뉴 품목{i}'), pick(r, f'가격{i}', f'착한가격메뉴 가격{i}')
                        if m:
                            menus.append({'menu': m, 'price': int(re.sub(r'[^0-9]', '', p) or 0) or None})
                    if menus:
                        s['good_menu'] = menus
        rep[flag] = {'in_seongsu': seen, 'matched': hit, 'unmatched': miss}
    json.dump(shops, open(a.shops, 'w'), ensure_ascii=False)
    # categorize.py가 다시 돌아도 잃지 않게 따로 저장 (가게ID → 지정·메뉴)
    keep = {s['id']: {k: s[k] for k in ('flags', 'good_menu', 'official_menu') if k in s} for s in shops if s.get('flags')}
    json.dump(keep, open('out/enrich.json', 'w'), ensure_ascii=False, indent=1)
    json.dump(rep, open('out/enrich_report.json', 'w'), ensure_ascii=False, indent=1)
    for k, v in rep.items():
        print(k, '성수', v['in_seongsu'], '맞춤', v['matched'], '못 맞춤', len(v['unmatched']))

if __name__ == '__main__':
    main()
