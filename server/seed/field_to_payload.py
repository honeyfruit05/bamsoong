"""현장 확인 시트(CSV로 내려받은 것) → /api/ops/field 요청 본문 JSON.
사용: python3 field_to_payload.py 현장확인.csv > field.json
      curl -X POST https://<worker>/api/ops/field -H 'content-type: application/json' -H "x-ops-token: $OPS_TOKEN" --data @field.json
빈칸과 '모름'은 보내지 않는다 (모르는 칸은 모르는 채로 둬야 꺼진 불 판정이 정직해진다).
카테고리(현장)와 주력 술은 목록이다: 적은 것은 예, 적지 않은 것은 아니요로 보낸다. 칸을 비우면 아무것도 보내지 않는다."""
import csv, json, re, sys
import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'stores'))
from taxonomy import CATS, DRINKS

COL = {'22시 이후 영업': 'open_after_22', '해외카드': 'foreign_card', '영어 메뉴': 'english_menu', '1인 주문': 'solo_ok',
       '가격 공개': 'price_shown', '술 판매': 'serves_alcohol', '야외석': 'outdoor_seat', '채식 메뉴': 'vegetarian', '대관 가능': 'private_hire'}
EXISTS = {'영업 중': 'open', '폐업': 'closed', '못 찾음': 'not_found', '팝업 종료': 'closed'}
CAT_KO = {c[2]: c[0] for c in CATS}
DRINK_KO = {'와인': 'wine', '칵테일': 'cocktail', '위스키': 'whisky', '맥주': 'beer', '소주·막걸리': 'soju'}
SPLIT = re.compile(r'\s*[,/]\s*')
SEATS = {'바 카운터': 'seat_counter', '좌식': 'seat_floor', '룸': 'seat_room', '직접 굽는 테이블': 'table_grill', '일반 테이블': None}
PRICE_COL = '1인 예상 금액(원)'


def tertiles(rows):
    # 1인 예상 금액은 고정 기준선 대신 현장에서 잰 성수 가게들 안에서 아래 1/3을 저렴, 위 1/3을 비싼 곳으로 본다
    xs = sorted(int(re.sub(r'[^0-9]', '', r.get(PRICE_COL) or '') or 0) for r in rows if re.sub(r'[^0-9]', '', r.get(PRICE_COL) or ''))
    xs = [x for x in xs if x > 0]
    if len(xs) < 6:
        return None
    return xs[len(xs) // 3], xs[(2 * len(xs)) // 3]


def main(path):
    attrs, exists, problems = [], [], []
    rows = list(csv.DictReader(open(path, encoding='utf-8-sig')))
    cut = tertiles(rows)
    for r in rows:
        sid, who, at = r['가게ID'], r.get('담당') or 'team', (r.get('확인 날짜') or '').strip() or None
        stamp = {'at': at + 'T21:00:00+09:00'} if at else {}
        add = lambda k, v: attrs.append({'shop': sid, 'key': k, 'v': v, 'by': who, **stamp})
        if r.get('영업 확인') in EXISTS:
            exists.append({'shop': sid, 'state': EXISTS[r['영업 확인']]})
        for col, key in COL.items():
            v = {'예': 'yes', '아니요': 'no'}.get((r.get(col) or '').strip())
            if v:
                add(key, v)
        mood = (r.get('분위기') or '').strip()
        if mood in ('조용', '보통', '북적'):
            add('quiet', 'yes' if mood == '조용' else 'no')
            add('lively', 'yes' if mood == '북적' else 'no')
        crowd = (r.get('손님 구성') or '').strip()
        if crowd in ('한국인 위주', '섞임', '외국인 위주'):
            add('crowd_local', 'yes' if crowd == '한국인 위주' else 'no')
        light = (r.get('조명') or '').strip()
        if light in ('밝음', '은은', '어두움'):
            add('light_dim', 'no' if light == '밝음' else 'yes')
        seats = [x for x in SPLIT.split((r.get('좌석 형태') or '').strip()) if x]
        if seats:
            bad = [x for x in seats if x not in SEATS]
            if bad:
                problems.append(f"{sid} 좌석 형태 이름이 목록에 없음: {bad}")
            else:
                for ko, k in SEATS.items():
                    if k:
                        add(k, 'yes' if ko in seats else 'no')
        photo = {'예': 'yes', '아니요': 'no'}.get((r.get('사진 포인트') or '').strip())
        if photo:
            add('photo_spot', photo)
        price = re.sub(r'[^0-9]', '', r.get(PRICE_COL) or '')
        if price and cut:
            p = int(price)
            add('price_low', 'yes' if p <= cut[0] else 'no')
            add('price_high', 'yes' if p >= cut[1] else 'no')
        cats = [x for x in SPLIT.split((r.get('카테고리(현장)') or '').strip()) if x]
        if cats:
            bad = [x for x in cats if x not in CAT_KO]
            if bad:
                problems.append(f"{sid} 카테고리 이름이 목록에 없음: {bad}")
            else:
                for ko, c in CAT_KO.items():
                    add('cat_' + c, 'yes' if ko in cats else 'no')
        drinks = [x for x in SPLIT.split((r.get('주력 술') or '').strip()) if x]
        if drinks == ['없음']:
            for d in DRINKS:
                add('drink_' + d, 'no')
            add('serves_alcohol', 'no')
        elif drinks:
            bad = [x for x in drinks if x not in DRINK_KO]
            if bad:
                problems.append(f"{sid} 술 이름이 목록에 없음: {bad}")
            else:
                for ko, d in DRINK_KO.items():
                    add('drink_' + d, 'yes' if ko in drinks else 'no')
                add('serves_alcohol', 'yes')
        g = (r.get('단체 최대 인원') or '').strip()
        if g:
            if g.isdigit() and 1 <= int(g) <= 500:
                add('group_max', g)
            else:
                problems.append(f"{sid} 단체 최대 인원은 숫자로: {g}")
    for p in problems:
        print('확인 필요:', p, file=sys.stderr)
    if cut:
        print(f'1인 예상 금액 기준: 저렴 {cut[0]:,}원 이하, 비쌈 {cut[1]:,}원 이상 (현장 확인 {sum(1 for r in rows if re.sub(r"[^0-9]", "", r.get(PRICE_COL) or ""))}곳의 아래·위 1/3)', file=sys.stderr)
    else:
        print('1인 예상 금액이 6곳 미만이라 저렴·비쌈은 보내지 않음', file=sys.stderr)
    return {'attrs': attrs, 'exists': exists}


if __name__ == '__main__':
    json.dump(main(sys.argv[1]), sys.stdout, ensure_ascii=False)
