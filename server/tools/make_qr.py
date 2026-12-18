# 테이블·주민 QR을 정적 SVG로 만든다 (대회장 와이파이가 느려도, 외부 QR 라이브러리 없이 뜨도록)
# 만든 뒤 하나씩 OpenCV로 다시 읽어서 주소가 맞는지 확인한다
# 실행: python3 tools/make_qr.py
import cv2, numpy as np, os, json, sys
ORIGIN = 'https://nightlight-api.trueselves05.workers.dev'
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'qr')
os.makedirs(OUT, exist_ok=True)
P = cv2.QRCodeEncoder_Params(); P.correction_level = cv2.QRCodeEncoder_CORRECT_LEVEL_M
ENC = cv2.QRCodeEncoder.create(P)
DET = cv2.QRCodeDetector()

def matrix(url):
    m = ENC.encode(url)
    b = int(np.argmax((m == 0).any(axis=1)))  # OpenCV가 붙인 여백(판마다 다름)을 떼고 아래에서 4칸을 다시 붙인다
    m = m[b:m.shape[0] - b, b:m.shape[1] - b]
    big = cv2.resize(m, (m.shape[1] * 6, m.shape[0] * 6), interpolation=cv2.INTER_NEAREST)
    big = cv2.copyMakeBorder(big, 24, 24, 24, 24, cv2.BORDER_CONSTANT, value=255)
    got = DET.detectAndDecode(big)[0]
    if got != url: sys.exit(f'QR 확인 실패: {url} -> {got!r}')
    return (m == 0)

def svg(url):
    m = matrix(url); n = m.shape[0]; q = 4; size = n + q * 2
    d = ''
    for y in range(n):                      # 가로로 이어진 칸은 한 조각으로
        x = 0
        while x < n:
            if m[y, x]:
                e = x
                while e < n and m[y, e]: e += 1
                d += f'M{x + q} {y + q}h{e - x}v1h-{e - x}z'; x = e
            else: x += 1
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" shape-rendering="crispEdges"><title>{url}</title><rect width="{size}" height="{size}" fill="#fff"/><path d="{d}" fill="#000"/></svg>'

alleys = [a['id'] for a in json.load(open(os.path.join(OUT, '..', 'data', 'alleys.json')))['alleys'] if a['role'] in ('pilot', 'demo')]
made = 0
for a in alleys:
    tables = range(1, 41) if a == 'DEMO' else range(1, 13)
    for t in tables:
        open(os.path.join(OUT, f'{a}-t{t}.svg'), 'w').write(svg(f'{ORIGIN}/?t={a}.{t}')); made += 1
    open(os.path.join(OUT, f'{a}-r.svg'), 'w').write(svg(f'{ORIGIN}/r/?a={a}')); made += 1
# 예시 가게의 넘김 QR (자리가 없을 때 손님에게 보여 준다)
for s in range(99901, 99906):
    open(os.path.join(OUT, f'from-S{s}.svg'), 'w').write(svg(f'{ORIGIN}/?from=S{s}')); made += 1
print('QR', made, '개 확인 완료')
