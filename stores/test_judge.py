from judge import judge, coverage, check_queue


def shop(i, zone, **attrs):
    a = {k: {'v': v[0], 'how': v[1]} for k, v in attrs.items()}
    return {'id': i, 'zone': zone, 'night_candidate': True, 'attrs': a}


Y, N, INF = ('yes', 'field'), ('no', 'field'), ('yes', 'inferred')
req = {'need': ['english_menu', 'solo_ok', 'serves_alcohol'], 'zones': ['성수역 골목형상점가']}

# 1) 확인된 가게가 있으면 켜짐
s1 = [shop('A', '성수역 골목형상점가', english_menu=Y, solo_ok=Y, serves_alcohol=INF)]
assert judge(req, s1)['result'] == 'lit'

# 2) 영어 메뉴를 모르는 가게가 남아 있으면 꺼진 불이 아니라 확인 필요
s2 = [shop('A', '성수역 골목형상점가', english_menu=N, solo_ok=Y, serves_alcohol=INF),
      shop('B', '성수역 골목형상점가', solo_ok=Y, serves_alcohol=INF)]
r2 = judge(req, s2)
assert r2['result'] == 'unknown' and ('B', 'english_menu') in r2['check']

# 3) 후보 전부가 확인된 no를 하나 이상 가지면 그때만 꺼진 불, 하나만 모자란 가게는 놓친 손님으로
s3 = [shop('A', '성수역 골목형상점가', english_menu=N, solo_ok=Y, serves_alcohol=INF),
      shop('B', '성수역 골목형상점가', english_menu=N, solo_ok=N, serves_alcohol=INF)]
r3 = judge(req, s3)
assert r3['result'] == 'dark' and r3['one_short'] == [('A', 'english_menu')]

# 4) 업태 추정은 술 판매에만 인정, 영어 메뉴 추정은 모름으로 취급
s4 = [shop('A', '성수역 골목형상점가', english_menu=INF, solo_ok=Y, serves_alcohol=INF)]
assert judge(req, s4)['result'] == 'unknown'

# 5) 확인율과 확인 우선순위
assert abs(coverage(s2, '성수역 골목형상점가', ['english_menu', 'solo_ok']) - 0.75) < 1e-9
q = check_queue([r2, r2, judge(req, s4)])
assert q[0] == (('B', 'english_menu'), 2)
print('ok: 5개 규칙 통과')
