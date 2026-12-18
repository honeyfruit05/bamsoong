# 골목마다 밤 장사 가게가 가장 모인 길과 테이블 자리 후보를 계산한다 (결과: server/public/data/streets.json)
# 입력: data/sbiz_seoul_202609.csv (소상공인 상가정보, 저장소에는 없음), server/public/data/alleys.json
# 1단계: 길 고르기
import json, math, pandas as pd, numpy as np
from shapely.geometry import Polygon, Point, LineString, MultiPolygon
A=json.load(open('server/public/data/alleys.json'))
sb=pd.read_csv('data/sbiz_seoul_202609.csv',usecols=['상호명','상권업종대분류명','상권업종중분류명','상권업종소분류명','도로명','건물본번지','건물부번지','경도','위도'])
sb=sb.dropna(subset=['경도','위도','도로명'])
W={'주점':3.0}
def wt(r):
    if r['상권업종대분류명']!='음식': return 0
    m=r['상권업종중분류명']
    if m=='주점': return 3
    if m in('비알코올','기타 간이'): return 0.3
    return 1
KX,KY=88200,111000
out={}
for a in A['alleys']:
    if a['role'] not in('pilot','dalbit','proposed') or not a.get('rings'): continue
    polys=[Polygon(r) for r in a['rings'] if len(r)>=3]
    P=MultiPolygon([p.buffer(0) if not p.is_valid else p for p in polys]).buffer(0.00035)
    x0,y0,x1,y1=P.bounds
    d=sb[(sb.경도>=x0)&(sb.경도<=x1)&(sb.위도>=y0)&(sb.위도<=y1)].copy()
    d=d[[P.contains(Point(x,y)) for x,y in zip(d.경도,d.위도)]]
    d['w']=d.apply(wt,axis=1)
    d['road']=d['도로명'].str.split().str[-1]
    g=d.groupby('road').agg(w=('w','sum'),n=('w','size'),pub=('상권업종중분류명',lambda s:(s=='주점').sum())).sort_values('w',ascending=False)
    gil=g[g.index.str.endswith('길')]
    out[a['id']]={'name':a['name'],'role':a['role'],'top':[(i,round(r.w,1),int(r.n),int(r.pub)) for i,r in (gil if len(gil) else g).head(4).iterrows()],'all_top':[(i,round(r.w,1)) for i,r in g.head(3).iterrows()]}
    print(a['role'],a['name'],'|',out[a['id']]['top'],'| 전체:',out[a['id']]['all_top'])
json.dump(out,open('/tmp/streets_top.json','w'),ensure_ascii=False)

# 2단계: 중심선과 테이블 자리
import json, math, pandas as pd, numpy as np
from shapely.geometry import Polygon, Point, MultiPolygon
A=json.load(open('server/public/data/alleys.json'))
top=json.load(open('/tmp/streets_top.json'))
sb=pd.read_csv('data/sbiz_seoul_202609.csv',usecols=['상권업종대분류명','상권업종중분류명','도로명','건물본번지','건물부번지','경도','위도']).dropna(subset=['경도','위도','도로명','건물본번지'])
sb['road']=sb['도로명'].str.split().str[-1]; sb['gu']=sb['도로명'].str.split().str[1]
KX,KY=88200,111000
def wt(big,mid): return 0 if big!='음식' else 3 if mid=='주점' else 0.3 if mid in('비알코올','기타 간이') else 1
def one(a,road,P,x0,y0,x1,y1):
    d=sb[(sb.road==road)&(sb.경도>=x0-0.004)&(sb.경도<=x1+0.004)&(sb.위도>=y0-0.004)&(sb.위도<=y1+0.004)].copy()
    d['w']=[wt(b,m) for b,m in zip(d.상권업종대분류명,d.상권업종중분류명)]
    d['num']=d.건물본번지.astype(int)
    # 건물 단위
    b=d.groupby(['num',d.건물부번지.fillna(0)]).agg(x=('경도','mean'),y=('위도','mean'),w=('w','sum')).reset_index()
    b['st']=b.num//2
    st=[]
    for k,g in b.groupby('st'):
        odd=g[g.num%2==1]; even=g[g.num%2==0]
        if len(odd) and len(even): x=(odd.x.mean()+even.x.mean())/2; y=(odd.y.mean()+even.y.mean())/2; both=True
        else: x=g.x.mean(); y=g.y.mean(); both=False
        st.append(dict(k=k,x=x,y=y,w=g.w.sum(),both=both,inP=P.contains(Point(x,y))))
    st=[s for s in st if s['inP']]
    # 튀는 점 제거
    def dist(p,q): return math.hypot((p['x']-q['x'])*KX,(p['y']-q['y'])*KY)
    ok=[]
    for i,s in enumerate(st):
        nb=[dist(s,st[j]) for j in (i-1,i+1) if 0<=j<len(st)]
        if nb and min(nb)<70: ok.append(s)
    st=ok
    if len(st)<3: return None
    # 길이 180m 이하 구간 중 밤 가중치 최대
    best=None
    for i in range(len(st)):
        L=0; W=st[i]['w']
        for j in range(i+1,len(st)):
            L+=dist(st[j-1],st[j]); 
            if L>180: break
            W+=st[j]['w']
            if L>=60 and (best is None or W>best[0]): best=(W,i,j,L)
    if not best: return None
    W,i,j,L=best; seg=st[i:j+1]
    xs=np.array([s['x'] for s in seg]); ys=np.array([s['y'] for s in seg])
    # 이동 평균으로 살짝 다듬기 (양 끝은 그대로)
    if len(seg)>=5:
        xs2=xs.copy(); ys2=ys.copy()
        xs2[1:-1]=(xs[:-2]+xs[1:-1]+xs[2:])/3; ys2[1:-1]=(ys[:-2]+ys[1:-1]+ys[2:])/3; xs,ys=xs2,ys2
    line=[[round(float(x),6),round(float(y),6)] for x,y in zip(xs,ys)]
    # 굽은 정도: 경로 길이 / 양 끝 직선 거리
    seglen=[math.hypot((line[k+1][0]-line[k][0])*KX,(line[k+1][1]-line[k][1])*KY) for k in range(len(line)-1)]
    tot=sum(seglen); chord=math.hypot((line[-1][0]-line[0][0])*KX,(line[-1][1]-line[0][1])*KY)
    def at(t):
        d=t*tot
        for k,s in enumerate(seglen):
            if d<=s or k==len(seglen)-1:
                f=0 if s==0 else min(1,d/s); return [round(line[k][0]+(line[k+1][0]-line[k][0])*f,6),round(line[k][1]+(line[k+1][1]-line[k][1])*f,6)]
            d-=s
    # 테이블 자리 24곳: 가운데부터 바깥으로
    ts=[0.08+0.84*k/23 for k in range(24)]; order=sorted(range(24),key=lambda k:abs(k-11.5))
    spots=[at(ts[k]) for k in order]
    return dict(name=a['name'],role=a['role'],road=road,gu=d.gu.iloc[0],m=round(tot),bend=round(tot/max(chord,1),2),stations=len(seg),both=sum(s['both'] for s in seg),w=round(float(W),1),num=[int(seg[0]['k']*2),int(seg[-1]['k']*2+1)],line=line,spots=spots)

res={}
for a in A['alleys']:
    if a['id'] not in top: continue
    cands=[t[0] for t in top[a['id']]['top']]
    P=MultiPolygon([Polygon(r).buffer(0) for r in a['rings'] if len(r)>=3]).buffer(0.0006)
    x0,y0,x1,y1=P.bounds
    for road in cands:
      r=one(a,road,P,x0,y0,x1,y1)
      if r and r['bend']<=1.25: break
    res[a['id']]=r or dict(name=a['name'],fail=True)
for k,v in res.items(): print(k,{x:v[x] for x in v if x not in('line','spots')})
json.dump(res,open('/tmp/streets.json','w'),ensure_ascii=False)
