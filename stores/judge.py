"""요청 하나를 켜짐 / 꺼짐 / 확인 필요로 판정한다.

핵심 규칙: 꺼진 불은 '후보 가게 전부가, 필요한 조건 중 하나 이상을 확인된 no로 가진 경우'에만 센다.
모르는 칸이 하나라도 남아 있으면 꺼진 불이 아니라 확인 필요다. 이게 '진짜 없음'과 '우리가 모름'을 가르는 선이다.
"""

CONFIRMED = {'field', 'guest', 'shop'}      # 현장 확인, 손님 확인(2명 이상), 가게 직접 입력
INFER_OK = {'serves_alcohol'}               # 업태명 추정을 받아 주는 속성 (틀려도 손님 피해가 작은 것만)


def state(attr, key):
    """yes / no / unknown 중 하나. 추정은 INFER_OK 속성에서만 인정."""
    a = attr.get(key) or {}
    v, how = a.get('v', 'unknown'), a.get('how')
    if v in ('yes', 'no') and how in CONFIRMED:
        return v
    if v == 'yes' and how == 'inferred' and key in INFER_OK:
        return 'yes'
    return 'unknown'


def judge(request, shops):
    need = request['need']                   # 예: ['english_menu', 'solo_ok', 'serves_alcohol']
    zones = set(request['zones'])            # 걸어서 갈 만한 골목들
    cands = [s for s in shops if s['night_candidate'] and s['zone'] in zones]
    matched, unknown_pairs, one_short = [], [], []
    for s in cands:
        st = {k: state(s['attrs'], k) for k in need}
        nos = [k for k, v in st.items() if v == 'no']
        unk = [k for k, v in st.items() if v == 'unknown']
        if not nos and not unk:
            matched.append(s['id'])
        elif not nos:
            unknown_pairs += [(s['id'], k) for k in unk]
        elif len(nos) == 1 and not unk:
            one_short.append((s['id'], nos[0]))   # '이것 하나만 있었다면'
    if matched:
        result = 'lit'
    elif unknown_pairs:
        result = 'unknown'
    else:
        result = 'dark'
    return {'result': result, 'matched': matched[:3], 'check': unknown_pairs, 'one_short': one_short, 'candidates': len(cands)}


def coverage(shops, zone, keys):
    """골목 확인율: 후보 가게 × 자주 묻는 속성 중 확인된 칸의 비율."""
    cs = [s for s in shops if s['zone'] == zone and s['night_candidate']]
    if not cs:
        return None
    tot = len(cs) * len(keys)
    ok = sum(1 for s in cs for k in keys if state(s['attrs'], k) != 'unknown')
    return ok / tot


def check_queue(results):
    """확인 필요 요청들에서 (가게, 속성) 칸을 모아, 많이 걸린 칸부터 현장 확인한다."""
    q = {}
    for r in results:
        for pair in r['check']:
            q[pair] = q.get(pair, 0) + 1
    return sorted(q.items(), key=lambda kv: -kv[1])
