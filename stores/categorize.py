"""가게마다 카테고리를 근거와 함께 붙인다.

입력: out/shops.json (build_stores.py 결과), 원본 인허가 CSV 2개, 상가정보 CSV
출력: out/shops_cat.json (가게마다 cat, cat_conf, cat_evidence, drinks, law_no_alcohol, area_m2, hold)
      out/category_report.json (분포, 신뢰도, 충돌, 미분류)
판정 순서
  1) 출처별로 카테고리 후보를 모은다: 인허가 업태(세기 0~3), 상가정보 소분류(세기 0~3), 상호명 키워드(세기 2)
  2) 카테고리별 세기를 더한다. 가장 큰 것이 주 카테고리. 상호명은 넓은 코드(한식, 경양식, 백반/한정식)를 더 구체적으로 바꿀 수 있다.
  3) 신뢰도
     high   : 서로 다른 출처 2개 이상이 같은 카테고리를 가리킴
     medium : 구체적 공식 코드(세기 3) 하나, 또는 넓은 공식 코드와 같은 묶음 안의 상호명
     low    : 상호명만, 넓은 공식 코드만, 또는 출처끼리 묶음이 다름(충돌)
     none   : 근거 없음 (미분류, 현장 확인 대상)
  4) 휴게음식점 신고만 있으면 법적으로 술이 없다: 술이 있어야 성립하는 카테고리와 술 종류에 아니요
사용: python3 categorize.py
"""
import csv, json, collections, sys
from taxonomy import (LICENSE, SBIZ, BROAD, SPEC_COMPAT, GROUP, NEEDS_ALCOHOL, DRINKS, NOT_FOR_GUESTS, HOLD, OFFICIAL_DRINK, name_cats, name_drinks, CAT_IDS)

UP = '/mnt/user-data/uploads/'
LIC_FILES = {UP + '서울시_일반음식점_인허가_정보.csv': 'general', UP + '서울시_휴게음식점_인허가_정보.csv': 'rest'}
SBIZ_FILE = '/home/claude/data/sbiz_seoul_202609.csv'


def load_license():
    out = {}
    for f, kind in LIC_FILES.items():
        with open(f, encoding='cp949', errors='replace', newline='') as fh:
            for r in csv.DictReader(fh):
                if '성수' not in (r['지번주소'] + r['도로명주소']):
                    continue
                area = r.get('시설총규모') or r.get('소재지면적') or ''
                try:
                    area = float(area)
                except ValueError:
                    area = None
                out[r['관리번호'].strip()] = {'kind': kind, 'uptae': r['업태구분명'].strip(), 'area': area, 'multi': r.get('다중이용업소여부', '').strip()}
    return out


def load_sbiz():
    out = {}
    with open(SBIZ_FILE, encoding='utf-8', errors='replace', newline='') as fh:
        for r in csv.DictReader(fh):
            if r['시군구명'] == '성동구' and r['행정동명'].startswith('성수'):
                out[r['상가업소번호']] = {'mid': r['상권업종중분류명'].strip(), 'small': r['상권업종소분류명'].strip(), 'ksic': r['표준산업분류명'].strip(), 'ksic_code': r['표준산업분류코드'].strip()}
    return out


def official_evidence(shop, lic, sb):
    """출처별 근거: (출처, 코드, 종류, 카테고리 집합, 기본 카테고리). 종류는 spec / broad / generic"""
    out = []
    L = lic.get(shop['srcs'].get('license', ''))
    S = sb.get(shop['srcs'].get('sbiz', ''))
    for src, code, table in (('license', L and L['uptae'], LICENSE), ('sbiz', S and S['small'], SBIZ)):
        if not code:
            continue
        if (src, code) in BROAD:
            st, dft = BROAD[(src, code)]
            out.append((src, code, 'broad', set(st), dft))
        else:
            c, w = table.get(code, (None, 0))
            out.append((src, code, 'spec' if (c and w >= 3) else 'generic', {c} if c else set(), c))
    return L, S, out


def name_precision(shops, lic, sb):
    """상호명 키워드가 맞는 비율. 공식 코드(구체적이든 넓든)가 있는 가게에서, 상호명 카테고리가 그 코드가 허락하는 카테고리 안에 드는 비율.
    바·맥주처럼 공식 구체 코드가 없는 카테고리도 넓은 코드(요리 주점, 경양식 등)로 검증할 수 있다."""
    hit, tot = collections.Counter(), collections.Counter()
    for s in shops:
        _, _, ev = official_evidence(s, lic, sb)
        ev = [e for e in ev if e[2] != 'generic']
        if not ev:
            continue
        for c in name_cats(s['name']):
            tot[c] += 1
            hit[c] += all(c in e[3] or c in SPEC_COMPAT.get(next(iter(e[3])), set()) for e in ev)
    return {c: {'n': tot[c], 'precision': round(hit[c] / tot[c], 3)} for c in tot}


def classify(shop, lic, sb, nprec):
    L, S, ev = official_evidence(shop, lic, sb)
    names = name_cats(shop['name'])
    # 구청 모범음식점 명단의 주메뉴는 공식 자료라 구체 코드처럼 쓴다 (stores/enrich.py)
    menu = (ENRICH.get(shop['id']) or {}).get('official_menu')
    if menu:
        good_menu = [c for c in CAT_IDS if c in name_cats(menu)]
        if len(good_menu) == 1:
            ev.append(('menu', menu, 'spec', {good_menu[0]}, good_menu[0]))
    excluded = hold = None
    if L and L['uptae'] in NOT_FOR_GUESTS:
        excluded = 'license:' + L['uptae']
    if S and S['small'] in NOT_FOR_GUESTS | {'구내식당', '뷔페'}:
        excluded = excluded or ('sbiz:' + S['small'])
    if S and S['small'] in HOLD:
        hold = '상가정보 업종이 일반 유흥 주점(표준산업분류 56211)이라 현장 확인 전 추천 보류'

    spec = [(e[0], next(iter(e[3]))) for e in ev if e[2] == 'spec']
    broad = [e for e in ev if e[2] == 'broad']
    allowed = set.intersection(*[e[3] for e in broad]) if broad else None  # 넓은 코드들이 다 같이 허락하는 카테고리

    def pick_from(cands):
        cands = [c for c in CAT_IDS if c in cands]
        if allowed is not None:
            ok = [c for c in cands if c in allowed]
            if ok:
                return ok[0]
        return cands[0] if cands else None

    spec_cats = {c for _, c in spec}
    if spec_cats:
        if len(spec_cats) == 1:
            cat = next(iter(spec_cats))
        else:  # 공식 코드 둘이 다르면 상호명이 고르고, 상호명도 없으면 더 최근 자료인 상가정보(2026.9)를 따른다
            # 순서: 상호명과 겹치는 것 → 구청 주메뉴(가장 최근 지정 자료) → 상가정보(2026.9) → 인허가
            order = {'menu': 0, 'sbiz': 1, 'license': 2}
            cat = pick_from(spec_cats & names) or sorted(spec, key=lambda x: order.get(x[0], 9))[0][1]
    elif names:
        cat = pick_from(names)
    elif broad:
        cat = broad[0][4] if allowed is None or broad[0][4] in allowed else (pick_from(allowed) if allowed else broad[0][4])
    else:
        cat = None

    if cat is None:
        conf, support, against = 'none', [], []
    else:
        support, against = [], []
        for e in ev:
            if e[2] == 'generic':
                continue
            ok = cat in e[3] or (e[2] == 'spec' and cat in SPEC_COMPAT.get(next(iter(e[3])), set()))
            (support if ok else against).append(e[0] + ':' + e[1])
        if names:
            (support if cat in names else against).append('name')
        if against and len(support) < 2:
            conf = 'low'
        elif against:
            conf = 'medium'
        elif len(support) >= 2:
            conf = 'high'
        else:
            only = support[0]
            if only == 'name':
                p = nprec.get(cat, {})
                # 기준 0.9: 구체적 공식 코드 둘(인허가·상가정보)이 서로 맞는 비율이 89.7%(280/312)라서 같은 눈높이를 쓴다
                conf = 'medium' if p.get('n', 0) >= 10 and p.get('precision', 0) >= 0.9 else 'low'
            elif any(e[2] == 'spec' for e in ev if e[0] + ':' + e[1] == only):
                conf = 'medium'
            # 넓은 코드 하나만 있으면 낮음: 인허가 '한식'은 상가정보 구체 코드와 대조하면 한식 계열이 74.5%(111/149)뿐이다
            else:
                conf = 'low'
    tags = sorted((names | spec_cats) - {cat}) if cat else sorted(names | spec_cats)

    law_no_alcohol = bool(L and L['kind'] == 'rest') and not (S and S['mid'] == '주점')
    drinks = {d: ('yes', 'name') for d in name_drinks(shop['name'])}
    for (src, code), d in OFFICIAL_DRINK.items():
        if (src == 'license' and L and L['uptae'] == code) or (src == 'sbiz' and S and S['small'] == code):
            drinks[d] = ('yes', 'official')
    law_conflict = law_no_alcohol and (cat in NEEDS_ALCOHOL or any(c in NEEDS_ALCOHOL for c in tags) or bool(drinks))
    if law_no_alcohol and not law_conflict:
        drinks = {d: ('no', 'law') for d in DRINKS}
    if law_conflict:
        conf = 'low'
        drinks = {}

    return {
        'cat': cat, 'cat_group': GROUP.get(cat), 'cat_conf': conf, 'cat_tags': tags,
        'cat_support': support, 'cat_against': against,
        'cat_evidence': [{'src': e[0], 'code': e[1], 'kind': e[2]} for e in ev] + ([{'src': 'name', 'code': shop['name'], 'kind': 'name', 'cats': sorted(names)}] if names else []),
        'drinks': {d: {'v': v, 'how': h} for d, (v, h) in drinks.items()},
        'law_no_alcohol': law_no_alcohol, 'law_conflict': law_conflict,
        'license_kind': L['kind'] if L else None, 'area_m2': L['area'] if L else None, 'multi_use': (L or {}).get('multi') == 'Y',
        'excluded': excluded, 'hold': hold, 'ksic': S['ksic'] if S else None,
    }


ENRICH = {}


def main():
    global ENRICH
    import os
    if os.path.exists('out/enrich.json'):
        ENRICH = json.load(open('out/enrich.json'))
    shops = json.load(open('out/shops.json'))
    lic, sb = load_license(), load_sbiz()
    miss = {'license': 0, 'sbiz': 0}
    for s in shops:
        for k, src in (('license', lic), ('sbiz', sb)):
            if k in s['srcs'] and s['srcs'][k] not in src:
                miss[k] += 1
    nprec = name_precision(shops, lic, sb)
    for s in shops:
        s.update(classify(s, lic, sb, nprec))
        s.update(ENRICH.get(s['id'], {}))
    json.dump(shops, open('out/shops_cat.json', 'w'), ensure_ascii=False)

    night = [s for s in shops if s['night_candidate'] and not s['excluded']]
    rep = {
        'shops': len(shops), 'night_candidates': len(night), 'source_id_not_found': miss,
        'by_cat': collections.Counter(s['cat'] or '미분류' for s in night).most_common(),
        'by_conf': collections.Counter(s['cat_conf'] for s in night).most_common(),
        'by_conf_in_150m': None,
        'law_no_alcohol': sum(s['law_no_alcohol'] for s in night),
        'law_conflict': [s['name'] for s in night if s['law_conflict']],
        'hold': [s['name'] for s in night if s['hold']],
        'name_precision': nprec,
        'conflicts': [(s['name'], s['cat'], s['cat_support'], s['cat_against']) for s in night if s['cat_conf'] == 'low' and s['cat_against']],
    }
    json.dump(rep, open('out/category_report.json', 'w'), ensure_ascii=False, indent=1)
    print(json.dumps({k: v for k, v in rep.items() if k not in ('conflicts',)}, ensure_ascii=False, indent=1))
    print('low(충돌·약함):', sum(1 for s in night if s['cat_conf'] == 'low'))


if __name__ == '__main__':
    main()
