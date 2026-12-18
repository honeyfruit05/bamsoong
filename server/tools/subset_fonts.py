# 밤테이블 글꼴: 배민 을지로체(대표, 간판 글씨) + IBM Plex Sans KR 400·600(본문)
# 화면에 나오는 글자만 남겨 작게 만든다 (둘 다 SIL OFL 1.1, 라이선스는 public/fonts/LICENSE.txt)
# 을지로체 = 화면 코드와 골목 가게 이름에 나오는 글자 (없는 글자는 브라우저가 Plex로 채운다)
# Plex = KS X 1001 한글 2,350자 + 같은 글자들 + 영문·숫자·문장부호
# 실행: python3 tools/subset_fonts.py  (원본: npm @kfonts/bm-euljiro 0.2.1, @fontsource/ibm-plex-sans-kr 5.3.1)
import os, re, glob
from fontTools import subset
from fontTools.ttLib import TTFont
S = os.path.join(os.path.dirname(__file__), '..')
D = '/home/claude/fontdl'
SRC = {
    'BMEuljiro.woff': (f'{D}/euljiro/package/src/BMEULJIROTTF.ttf', False),
    'PlexKR-400.woff': (f'{D}/plex/package/files/ibm-plex-sans-kr-korean-400-normal.woff', True),
    'PlexKR-600.woff': (f'{D}/plex/package/files/ibm-plex-sans-kr-korean-600-normal.woff', True),
}
ksx = set()
for code in range(0xAC00, 0xD7A4):
    try:
        if len(chr(code).encode('euc-kr')) == 2: ksx.add(chr(code))   # 8바이트 조합형은 2,350자 밖
    except UnicodeEncodeError: pass
chars = set()
for f in glob.glob(f'{S}/public/**/*.*', recursive=True) + glob.glob(f'{S}/src/*.js'):
    if f.endswith(('.js', '.html', '.css')) or f.endswith('alleys.json'):
        chars |= set(re.findall(r'[가-힣ㄱ-ㅎ]', open(f, encoding='utf-8', errors='ignore').read()))
bt = open(f'{S}/seed/bamtable.sql', encoding='utf-8').read() + open(f'{S}/seed/demo_shop_PRIVATE.sql', encoding='utf-8').read()
ids = set(re.findall(r"alley_shops \(alley_id, shop_id\) VALUES \('\w+',\s*'(S\d{5})'\)", bt))
for line in open(f'{S}/seed/seed.sql', encoding='utf-8'):
    m = re.search(r"VALUES \('(S\d{5})',\s*'((?:[^']|'')*)'", line)
    # 성수 가게 이름 전부 (입력 도구, 가게 화면, 손님 목록 어디서든 이름이 깨지지 않게)
    if m: chars |= set(re.findall(r'[가-힣]', m.group(2)))
chars |= set(re.findall(r'[가-힣]', bt))
chars |= set(chr(c) for c in range(0x20, 0x7F)) | set('·…‘’“”→←↑↓₩×–%°〜～')
print('골목 가게', len(ids), '곳, 화면 글자', len(chars))
os.makedirs(f'{S}/public/fonts', exist_ok=True)
for out, (src, body) in SRC.items():
    f = TTFont(src); cmap = f.getBestCmap()
    want = chars | ksx if body else chars
    have = [c for c in want if ord(c) in cmap]
    opt = subset.Options(); opt.flavor = 'woff'; opt.layout_features = ['*']; opt.name_IDs = ['*']; opt.notdef_outline = True
    sub = subset.Subsetter(opt); sub.populate(unicodes=[ord(c) for c in have]); sub.subset(f)
    f.flavor = 'woff'; f.save(f'{S}/public/fonts/{out}')
    print(out, len(have), '글자', os.path.getsize(f'{S}/public/fonts/{out}') // 1024, 'KB')
