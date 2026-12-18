"""밤빛지도 가게 카테고리 체계 (2026-12-15).

원칙
1. 카테고리는 공식 코드에서 출발한다. 인허가 업태구분명(식품위생법 신고)과 상가정보 상권업종 소분류(표준산업분류 기반, 소분류 247개)를
   우리 카테고리로 옮기는 표를 여기 한 곳에만 둔다. 상호명 키워드는 공식 코드가 비어 있거나(기타) 너무 넓을 때만 보탠다.
2. 공식 데이터만으로 아니요라고 말할 수 있는 건 법이 정한 것뿐이다.
   휴게음식점·제과점은 음주행위가 허용되지 않는 영업이다(식품위생법 시행령 제21조 제8호 가목·바목).
   그래서 휴게음식점 신고만 있는 가게는 술이 필요한 카테고리와 술 종류에 아니요를 준다(how=law).
   그 밖의 아니요는 현장 확인이나 가게 입력으로만 생긴다.
3. 단체 인원은 공공데이터에 없다. 인허가 면적은 현장 확인 순서를 정하는 데만 쓰고, 인원으로 바꾸지 않는다.
"""
import re

# 카테고리: (코드, 큰 묶음, 한국어, 영어, 술이 있어야 성립하는지)
CATS = [
    ('kbbq',     'korean_night', '고기구이',          'Korean BBQ',            False),
    ('pocha',    'korean_night', '포차·한식 주점',     'Pocha & Korean pub',    True),
    ('chimaek',  'korean_night', '치킨·호프',          'Chicken & beer',        False),
    ('bar',      'bar',          '바 (와인·칵테일·위스키)', 'Bar (wine, cocktails, whisky)', True),
    ('beer',     'bar',          '맥주·펍·브루어리',    'Beer, pub, brewery',    True),
    ('live',     'bar',          '라이브·음악',        'Live music',            False),
    ('kmeal',    'meal',         '한식 식사',          'Korean meal',           False),
    ('seafood',  'meal',         '해산물·회',          'Seafood',               False),
    ('japanese', 'meal',         '일식',              'Japanese',              False),
    ('chinese',  'meal',         '중식',              'Chinese',               False),
    ('western',  'meal',         '양식 (피자·버거·파스타)', 'Western',           False),
    ('world',    'meal',         '아시아·세계 음식',    'Asian & world food',    False),
    ('snack',    'light',        '분식·길거리 음식',    'Street food & snacks',  False),
    ('cafe',     'light',        '카페·디저트·빵',      'Cafe & dessert',        False),
    ('conv',     'store',        '편의점',             'Convenience store',     False),
]
CAT_IDS = [c[0] for c in CATS]
GROUP = {c[0]: c[1] for c in CATS}
NEEDS_ALCOHOL = {c[0] for c in CATS if c[4]}
DRINKS = ['wine', 'cocktail', 'whisky', 'beer', 'soju']  # soju에 막걸리·전통주 포함

# 1) 인허가 업태구분명 → (카테고리, 세기). 세기: 3 구체적, 2 넓음(묶음만 알려 줌), 0 정보 없음
LICENSE = {
    '식육(숯불구이)': ('kbbq', 3), '정종/대포집/소주방': ('pocha', 3), '호프/통닭': ('chimaek', 3), '통닭(치킨)': ('chimaek', 3),
    '라이브카페': ('live', 3), '감성주점': ('live', 2),
    '한식': ('kmeal', 2), '냉면집': ('kmeal', 3), '횟집': ('seafood', 3), '일식': ('japanese', 3), '중국식': ('chinese', 3),
    '경양식': ('western', 2), '패밀리레스트랑': ('western', 3), '패스트푸드': ('western', 2), '뷔페식': ('kmeal', 1),
    '외국음식전문점(인도,태국등)': ('world', 3), '분식': ('snack', 3), '김밥(도시락)': ('snack', 3),
    '까페': ('cafe', 3), '커피숍': ('cafe', 3), '아이스크림': ('cafe', 3), '떡카페': ('cafe', 3), '다방': ('cafe', 3),
    '편의점': ('conv', 3),
    '기타': (None, 0), '기타 휴게음식점': (None, 0),
}
# 2) 상가정보 상권업종 소분류 → (카테고리, 세기)
SBIZ = {
    '돼지고기 구이/찜': ('kbbq', 3), '소고기 구이/찜': ('kbbq', 3), '닭/오리고기 구이/찜': ('kbbq', 3), '곱창 전골/구이': ('kbbq', 3),
    '요리 주점': ('pocha', 2), '전/부침개': ('pocha', 2),
    '치킨': ('chimaek', 3), '생맥주 전문': ('chimaek', 3),
    '백반/한정식': (None, 0),  # 상가정보의 기본값처럼 쓰인다: 바·일식·고기집도 이 코드로 많이 들어가 있어 근거로 안 쓴다 (보고서 calibration) '국/탕/찌개류': ('kmeal', 3), '국수/칼국수': ('kmeal', 3), '냉면/밀면': ('kmeal', 3),
    '족발/보쌈': ('kmeal', 3), '기타 한식 음식점': ('kmeal', 2), '복 요리 전문': ('seafood', 3),
    '횟집': ('seafood', 3), '해산물 구이/찜': ('seafood', 3),
    '일식 회/초밥': ('japanese', 3), '일식 카레/돈가스/덮밥': ('japanese', 3), '일식 면 요리': ('japanese', 3), '기타 일식 음식점': ('japanese', 2),
    '중국집': ('chinese', 3), '마라탕/훠궈': ('chinese', 3),
    '경양식': ('western', 2), '파스타/스테이크': ('western', 3), '기타 서양식 음식점': ('western', 2), '패밀리레스토랑': ('western', 3),
    '피자': ('western', 3), '버거': ('western', 3), '토스트/샌드위치/샐러드': ('western', 3),
    '베트남식 전문': ('world', 3), '기타 동남아식 전문': ('world', 3), '분류 안된 외국식 음식점': ('world', 2),
    '김밥/만두/분식': ('snack', 3),
    '카페': ('cafe', 3), '빵/도넛': ('cafe', 3), '아이스크림/빙수': ('cafe', 3),
    '그 외 기타 간이 음식점': (None, 0),
    '일반 유흥 주점': (None, 0),  # 아래 HOLD 참고
}
# 밤 손님에게 권하지 않는 업태 (기존 기준선의 NOT_NIGHT와 같음): 손님이 앉아서 먹는 가게가 아니거나 일반 손님 대상이 아님
NOT_FOR_GUESTS = {'구내식당', '뷔페', '일반조리판매', '떡/한과', '철도역구내', '푸드트럭', '키즈카페'}
# 현장 확인 전에는 추천하지 않는 업종: 일반 유흥 주점(표준산업분류 56211). 유흥주점은 유흥종사자를 둘 수 있는 영업이라
# 일반 바인지 현장에서 보기 전에는 외국인에게 권하지 않는다.
HOLD = {'일반 유흥 주점'}

# 3) 상호명 키워드 → 카테고리 / 술 종류. 단어 경계가 애매한 것(바, 펍)은 따로 처리한다.
NAME_CAT = [
    ('kbbq',     r'고기|갈비|삼겹|목살|곱창|막창|대창|숯불|한우|정육|갈매기|껍데기|돼지|bbq|barbecue|yakiniku|야키니쿠'),
    ('pocha',    r'포차|포장마차|술집|주막|막걸리|전집|이자카야|izakaya|酒場|선술|대포|소주|우리술|전통주'),
    ('chimaek',  r'치킨|통닭|호프|chicken|닭강정'),
    ('bar',      r'와인|wine|\bvin\b|칵테일|cocktail|위스키|whisk|하이볼|highball|리큐르|스피크이지|speakeasy'),
    ('beer',     r'브루어리|brewery|brewing|양조|탭룸|taproom|tap house|크래프트 ?비어|craft beer|비어|beer|맥주|펍|\bpub\b'),
    ('live',     r'라이브(?:카페|클럽|바|하우스|홀|뮤직)|live music|live house|재즈|jazz|lp바|바이닐|vinyl|레코드|record'),
    ('kmeal',    r'국밥|순대|찌개|칼국수|국수|냉면|감자탕|해장국|백반|비빔밥|곰탕|설렁탕|수제비|보쌈|족발|한식|밥상|면옥|김치찌개'),
    ('seafood',  r'횟집|수산|조개|해물|아구|굴|낙지|쭈꾸미|주꾸미|생선|회센터'),
    ('japanese', r'스시|초밥|라멘|라면집|우동|소바|돈카츠|돈까스|돈가스|카츠|규카츠|야키토리|오마카세|텐동|덮밥|사케|이자카야|izakaya|sushi|ramen|udon|omakase|katsu|오뎅'),
    ('chinese',  r'짬뽕|짜장|마라|훠궈|딤섬|양꼬치|반점|차이니즈|chinese|중화|중식|샤오롱'),
    ('western',  r'파스타|피자|pizza|버거|burger|스테이크|steak|비스트로|bistro|브런치|brunch|트라토리아|trattoria|오스테리아|샌드위치|sandwich|샐러드|salad|델리|deli|그릴|grill'),
    ('world',    r'쌀국수|베트남|타이(?![거어머밍틀])|태국|thai|인도|india|(?<!이)커리|curry|타코|taco|멕시|mexic|케밥|kebab|할랄|halal|포보|\bpho\b|팟타이|분짜'),
    ('snack',    r'떡볶이|김밥|분식|만두|핫도그|토스트|어묵|튀김'),
    ('cafe',     r'커피|coffee|카페|cafe|café|베이커리|bakery|bake|빵|디저트|dessert|케이크|케익|cake|젤라또|gelato|빙수|와플|크로플|도넛|도나스|donut|티하우스|\btea\b|티룸|로스터|roast|에스프레소|espresso|브루어스|푸딩|타르트|요거트'),
    ('conv',     r'편의점|gs25|\bcu\b|세븐일레븐|이마트24'),
]
NAME_CAT = [(c, re.compile(p, re.I)) for c, p in NAME_CAT]
# 바·펍은 짧아서 다른 말에 섞이기 쉽다: 영어는 단어로, 한글은 끝이나 띄어쓰기 앞에서만 본다
BAR_WORD = re.compile(r'\bbar\b|(?<![가-힣])바(?![가-힣])|[가-힣]바$|[가-힣]바\s|[가-힣]바(?=\d)', re.I)
BAR_FALSE = re.compile(r'바나|바게트|바베|바스|바이|바지|바리스타|바질|누들 ?바|noodle bar|오니기리 ?바|샐러드 ?바|salad bar|케익바|cakebar|스낵바|핫도그바|바스켓', re.I)

NAME_DRINK = [
    ('wine', r'와인|wine|\bvin\b|내추럴'),
    ('cocktail', r'칵테일|cocktail|스피크이지|speakeasy|하이볼|highball'),
    ('whisky', r'위스키|whisk'),
    ('beer', r'맥주|beer|비어|브루어리|brewery|brewing|양조|탭룸|taproom|호프|펍|\bpub\b|크래프트 ?비어|craft beer'),
    ('soju', r'소주|막걸리|전통주|우리술|주막|포차|사케|sake'),
]
NAME_DRINK = [(d, re.compile(p, re.I)) for d, p in NAME_DRINK]

# 공식 코드가 술 종류를 말해 주는 경우 (표준산업분류 세세분류 설명 기준)
#  56213 생맥주 전문점: 접객시설을 갖추고 주로 생맥주를 판매 → beer
#  56219 기타 주점업 예시: 소주방, 막걸리집, 토속 주점 → 인허가 '정종/대포집/소주방'은 soju로 본다
OFFICIAL_DRINK = {('license', '호프/통닭'): 'beer', ('sbiz', '생맥주 전문'): 'beer', ('license', '정종/대포집/소주방'): 'soju'}


def name_cats(name):
    out = set()
    for c, rx in NAME_CAT:
        if rx.search(name):
            out.add(c)
    if BAR_WORD.search(name) and not BAR_FALSE.search(name):
        out.add('bar')
    # 브루어스(coffee brewers), 로스터리는 맥주가 아니다
    if 'beer' in out and re.search(r'커피|coffee|브루어스|brewers', name, re.I) and not re.search(r'맥주|beer|비어', name, re.I):
        out.discard('beer')
    return out


def name_drinks(name):
    return {d for d, rx in NAME_DRINK if rx.search(name)}


# 넓은 코드: 묶음만 알려 주는 코드. (같이 쓸 수 있는 카테고리, 다른 근거가 없을 때 기본 카테고리)
KOREAN = {'kmeal', 'kbbq', 'pocha', 'seafood', 'chimaek', 'snack'}
DRINKING = {'pocha', 'bar', 'beer', 'chimaek', 'live', 'japanese', 'kbbq', 'seafood', 'world', 'western'}
WESTERNISH = {'western', 'cafe', 'bar', 'beer', 'world'}
BROAD = {
    ('license', '한식'): (KOREAN, 'kmeal'),
    ('license', '경양식'): (WESTERNISH, 'western'),
    ('license', '패스트푸드'): ({'western', 'snack'}, 'western'),
    ('license', '감성주점'): ({'live', 'bar', 'beer', 'pocha'}, 'live'),
    ('license', '뷔페식'): ({'kmeal', 'western', 'seafood', 'world'}, 'kmeal'),
    ('sbiz', '기타 한식 음식점'): (KOREAN, 'kmeal'),
    ('sbiz', '경양식'): (WESTERNISH, 'western'),
    ('sbiz', '기타 서양식 음식점'): ({'western'}, 'western'),
    ('sbiz', '기타 일식 음식점'): ({'japanese'}, 'japanese'),
    ('sbiz', '요리 주점'): (DRINKING, 'pocha'),
    ('sbiz', '전/부침개'): ({'pocha', 'kmeal'}, 'pocha'),
    ('sbiz', '분류 안된 외국식 음식점'): ({'world', 'western', 'japanese', 'chinese'}, 'world'),
}

# 구체적 코드끼리도 같이 설 수 있는 경우 (예: 호프/통닭 가게를 맥주집이라 불러도 틀리지 않다)
SPEC_COMPAT = {
    'chimaek': {'beer', 'pocha'},
    'pocha': {'kbbq', 'seafood', 'japanese'},   # 소주방·요리 주점은 안주로 고기·해산물·일식(이자카야)을 낸다
    'kbbq': {'pocha'},
    'seafood': {'japanese', 'pocha'},            # 횟집과 일식 회/초밥은 서로 섞여 신고된다
    'japanese': {'seafood', 'pocha'},
    'cafe': {'snack'},
    'snack': {'cafe', 'kmeal'},
    'western': {'cafe', 'bar', 'beer'},
    'live': {'bar', 'beer', 'cafe'},
}
