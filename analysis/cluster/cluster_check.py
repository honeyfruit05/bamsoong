"""서울 야장 클러스터링 재현 (DBSCAN, 반경 40m, 자기 포함 15곳)

원자료: 서울 열린데이터광장 OA-16094 '서울시 일반음식점 인허가 정보' CSV (UTF-8, 좌표 EPSG:5174).
용량이 커서(약 240MB) 저장소에는 넣지 않았다. 내려받아 아래처럼 돌린다.

    pip install numpy scipy
    python cluster_check.py seoul_restaurants.csv [restaurants_clustered.csv]

두 번째 인자로 팀이 만든 결과 파일을 주면 묶음 수, 묶인 가게 수, 노이즈 판정이 같은지 비교한다.
팀 원본 스크립트(scripts/cluster_yajang.ps1, PowerShell)는 저장소에 없고, 이 파일은 같은 규칙을 파이썬으로 다시 쓴 것이다.
"""
import csv, sys, collections
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

EPS, MIN_PTS = 40.0, 15   # MIN_PTS 는 자기 자신을 포함해 센다
# 밤 장사와 먼 업태 (나머지 한식, 기타, 호프/통닭, 분식, 중국식 등은 남긴다)
DROP = {'까페', '김밥(도시락)', '뷔페식', '패스트푸드', '냉면집', '패밀리레스트랑', '출장조리',
        '전통찻집', '키즈카페', '푸드트럭', '이동조리', '커피숍', ''}


def load(path):
    f = open(path, encoding='utf-8-sig', newline='')
    r = csv.reader(f); h = next(r); i = {k: n for n, k in enumerate(h)}
    total, keep = 0, []
    for row in r:
        total += 1
        if len(row) != len(h) or row[i['영업상태명']] != '영업/정상': continue
        x, y = row[i['좌표정보(X)']].strip(), row[i['좌표정보(Y)']].strip()
        if not x or not y or row[i['업태구분명']] in DROP: continue
        keep.append((row[i['관리번호']], float(x), float(y)))
    return total, keep


def dbscan(X):
    t = cKDTree(X)
    nb = t.query_ball_point(X, EPS)
    core = np.array([len(a) >= MIN_PTS for a in nb])
    ci = np.where(core)[0]; pos = {j: k for k, j in enumerate(ci)}
    a, b = [], []
    for j in ci:
        for k in nb[j]:
            if core[k]: a.append(pos[j]); b.append(pos[k])
    n, lab = connected_components(coo_matrix((np.ones(len(a)), (a, b)), shape=(len(ci), len(ci))), directed=False)
    L = -np.ones(len(X), int); L[ci] = lab
    for j in np.where(~core)[0]:          # 가장자리 가게는 이웃 핵심 가게의 묶음으로
        for k in nb[j]:
            if core[k]: L[j] = L[k]; break
    return n, L


if __name__ == '__main__':
    total, keep = load(sys.argv[1])
    X = np.array([[x, y] for _, x, y in keep])
    n, L = dbscan(X)
    print(f'원자료 {total:,}건, 걸러낸 뒤 {len(keep):,}곳, 묶음 {n}개, 묶인 가게 {(L >= 0).sum():,}곳')
    if len(sys.argv) > 2:
        given = {r['관리번호']: int(r['cluster']) for r in csv.DictReader(open(sys.argv[2], encoding='utf-8-sig', newline=''))}
        g = np.array([given.get(k, -2) for k, _, _ in keep])
        print(f'팀 결과와 비교: 같은 가게 {(g != -2).sum():,}곳, 팀 묶음 {len(set(g[g >= 0]))}개, 노이즈 판정 일치 {((g < 0) == (L < 0)).mean():.1%}')
