"""성수 가게 기준선 만들기.

입력: 사용자가 공식 경로로 내려받아 올린 CSV (아래 둘 중 하나 이상)
  1) 서울시 일반음식점·휴게음식점 인허가 정보 (열린데이터광장 OA-23056 등)
     - X, Y: EPSG:5174 / CRDX, CRDY: EPSG:5179 (같은 가게로 대조해 확인함)
  2) 소상공인시장진흥공단 상가(상권)정보 (공공데이터포털 15083033) - 경도, 위도(WGS84)
출력:
  shops.json      성수 영업 중 가게 기준선 (출처 표시, 골목 매핑, 속성 상태)
  coverage.json   골목별 가게 수와 확인율
사용: python3 build_stores.py <csv> [<csv> ...] --areas seongsu_areas.json --out out/
"""
import argparse, csv, difflib, json, math, os, re, sys
from pyproj import Transformer
from shapely.geometry import Point, Polygon

T5174 = Transformer.from_crs(5174, 4326, always_xy=True)
T5179 = Transformer.from_crs(5179, 4326, always_xy=True)

# 꺼진 불 판정에 쓰는 속성. 값은 yes / no / unknown, 출처와 날짜를 같이 남긴다.
ATTRS = ['foreign_card', 'english_menu', 'solo_ok', 'price_shown', 'open_after_22', 'serves_alcohol', 'quiet', 'outdoor_seat', 'vegetarian']

# 업태명만으로 "추정"할 수 있는 것만 적는다. 추정은 확인이 아니다.
INFER = {
    'serves_alcohol': re.compile(r'호프|통닭|주점|소주방|대포집|정종|바|와인|이자카야|포차|라이브'),
}
# 밤 후보에서 빼는 것만 적는다 (영업시간은 모르는 칸으로 남기고 확인한다)
NOT_NIGHT = re.compile(r'구내식당|위탁급식|편의점|일반조리판매|도시락|떡/한과|단체급식')


def sniff(path):
    for enc in ('utf-8-sig', 'cp949', 'euc-kr'):
        try:
            with open(path, encoding=enc) as f:
                head = f.readline()
            return enc, head
        except UnicodeDecodeError:
            continue
    raise SystemExit('인코딩을 모르겠어요: ' + path)


def pick(row, *names):
    for n in names:
        v = row.get(n)
        if v is not None:
            v = v.strip()
            if v not in ('', 'null'):
                return v
    return ''


def to_ll(row):
    lng, lat = pick(row, '경도'), pick(row, '위도')
    if lng and lat:
        return float(lng), float(lat), 'wgs84'
    cx, cy = pick(row, 'CRDX', '좌표정보(X)_5179'), pick(row, 'CRDY', '좌표정보(Y)_5179')
    if cx and cy:
        x, y = T5179.transform(float(cx), float(cy))
        return x, y, '5179'
    x, y = pick(row, 'X', '좌표정보(X)', '좌표정보x(epsg5174)', '좌표정보(x)'), pick(row, 'Y', '좌표정보(Y)', '좌표정보y(epsg5174)', '좌표정보(y)')
    if x and y:
        lx, ly = T5174.transform(float(x), float(y))
        return lx, ly, '5174'
    return None


def read_source(path):
    enc, _ = sniff(path)
    out = []
    with open(path, encoding=enc, errors='replace', newline='') as f:
        for row in csv.DictReader(f):
            addr = pick(row, 'RDNWHLADDR', '도로명주소', '도로명전체주소', 'SITEWHLADDR', '지번주소', '소재지전체주소')
            jibun = pick(row, 'SITEWHLADDR', '지번주소', '소재지전체주소')
            if '상가업소번호' in row:
                if not (pick(row, '시군구명') == '성동구' and pick(row, '행정동명').startswith('성수')):
                    continue
            elif '성동구 성수동' not in jibun and '성동구' not in addr:
                continue
            elif '성수동' not in jibun and '(성수동' not in addr:
                continue
            if 'TRDSTATEGBN' in row or '영업상태명' in row or '영업상태구분코드' in row:
                st = pick(row, 'TRDSTATEGBN', '영업상태구분코드')
                nm = pick(row, 'TRDSTATENM', '영업상태명')
                if not (st == '01' or nm.startswith('영업')):
                    continue
                src = 'license'
                name = pick(row, 'BPLCNM', '사업장명')
                cat = pick(row, 'UPTAENM', '업태구분명')
                sid = pick(row, 'MGTNO', '관리번호')
                floor = ''
            else:
                src = 'sbiz'
                name = pick(row, '상호명') + ((' ' + pick(row, '지점명')) if pick(row, '지점명') else '')
                cat = pick(row, '상권업종소분류명', '상권업종중분류명')
                if pick(row, '상권업종대분류명') not in ('음식', ''):
                    continue
                sid = pick(row, '상가업소번호')
                floor = pick(row, '층정보')
            ll = to_ll(row)
            if not ll:
                continue
            out.append({'src': src, 'src_id': sid, 'name': name.strip(), 'cat': cat, 'lng': ll[0], 'lat': ll[1], 'crs': ll[2], 'addr': addr, 'floor': floor})
    return out


def norm(s):
    return re.sub(r'[\s()\[\]·.,\-_]|점$|본점$', '', s.lower())


def similar(a, b):
    a, b = norm(a), norm(b)
    if not a or not b:
        return False
    if a in b or b in a:
        return True
    return difflib.SequenceMatcher(None, a, b).ratio() >= 0.6


def dist_m(a, b):
    dx = (a['lng'] - b['lng']) * 88200
    dy = (a['lat'] - b['lat']) * 111000
    return math.hypot(dx, dy)


def merge(rows):
    """인허가와 상가정보를 이름+거리로 합친다. 합쳐지면 출처 둘 다 남긴다."""
    shops = []
    for r in sorted(rows, key=lambda r: r['src']):
        hit = None
        for s in shops:
            if s['srcs'].get(r['src']):
                continue
            if dist_m(s, r) <= 40 and similar(s['name'], r['name']):
                hit = s
                break
        if hit:
            hit['srcs'][r['src']] = r['src_id']
            hit['cats'].append(r['cat'])
            if r['floor']:
                hit['floor'] = r['floor']
        else:
            shops.append({'name': r['name'], 'lng': r['lng'], 'lat': r['lat'], 'addr': r['addr'], 'floor': r['floor'], 'cats': [r['cat']], 'srcs': {r['src']: r['src_id']}})
    return shops


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('csv', nargs='+')
    ap.add_argument('--areas', required=True)
    ap.add_argument('--out', default='out')
    a = ap.parse_args()
    areas = json.load(open(a.areas))
    polys = {k: (v['name'], Polygon(v['rings'][0])) for k, v in areas.items()}
    rows = []
    for p in a.csv:
        got = read_source(p)
        print(p, '성수 영업 중', len(got), '건', file=sys.stderr)
        rows += got
    shops = merge(rows)
    for i, s in enumerate(shops):
        s['id'] = 'S%05d' % (i + 1)
        pt = Point(s['lng'], s['lat'])
        s['zone'] = next((nm for k, (nm, pg) in polys.items() if pg.contains(pt)), '골목 밖')
        near = min(((pg.exterior.distance(pt) * 100000, nm) for k, (nm, pg) in polys.items()))
        s['near_zone'], s['near_m'] = (s['zone'], 0) if s['zone'] != '골목 밖' else (near[1], round(near[0]))
        s['night_candidate'] = not all(NOT_NIGHT.search(c or '') for c in s['cats'])
        s['attrs'] = {}
        for key in ATTRS:
            rx = INFER.get(key)
            if rx and rx.search(' '.join(s['cats'])):
                s['attrs'][key] = {'v': 'yes', 'how': 'inferred', 'by': '업태명', 'at': None}
            else:
                s['attrs'][key] = {'v': 'unknown', 'how': None, 'by': None, 'at': None}
    os.makedirs(a.out, exist_ok=True)
    json.dump(shops, open(os.path.join(a.out, 'shops.json'), 'w'), ensure_ascii=False)
    cov = {}
    for s in shops:
        z = cov.setdefault(s['zone'], {'shops': 0, 'night_candidates': 0, 'both_sources': 0})
        z['shops'] += 1
        z['night_candidates'] += s['night_candidate']
        z['both_sources'] += len(s['srcs']) == 2
    json.dump(cov, open(os.path.join(a.out, 'coverage.json'), 'w'), ensure_ascii=False, indent=1)
    print(json.dumps({'shops': len(shops), 'zones': cov}, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
