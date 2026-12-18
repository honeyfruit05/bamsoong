"""현장 확인이 끝나면 자료 추정 카테고리가 얼마나 맞았는지 잰다.
사용: python3 measure_accuracy.py 현장확인.csv
맞음 = 자료 추정 카테고리가 현장에서 고른 카테고리 안에 있음. 신뢰도(높음·보통·낮음)별로 따로 센다.
결과는 발표에서 '공공데이터만으로 분류하면 몇 % 맞고, 현장 확인이 왜 필요한지'의 근거로 쓴다."""
import csv, collections, re, sys
from taxonomy import CATS

KO = {c[2] for c in CATS}
hit, tot, miss = collections.Counter(), collections.Counter(), []
for r in csv.DictReader(open(sys.argv[1], encoding='utf-8-sig')):
    field = {x for x in re.split(r'\s*[,/]\s*', (r.get('카테고리(현장)') or '').strip()) if x in KO}
    if not field:
        continue
    guess = re.sub(r'\s*\(.*?:.*?\)$', '', (r.get('카테고리(자료 추정)') or '').strip())
    conf = (r.get('추정 신뢰도') or '').strip() or '없음'
    tot[conf] += 1
    if guess in field:
        hit[conf] += 1
    else:
        miss.append((r['가게ID'], r['가게명'], guess, sorted(field)))
for conf in ('높음', '보통', '낮음', '없음'):
    if tot[conf]:
        print(f'{conf}: {hit[conf]}/{tot[conf]} = {hit[conf] / tot[conf]:.0%}')
print('전체:', f'{sum(hit.values())}/{sum(tot.values())}')
for m in miss:
    print('틀림', *m)
