-- 서울 밤빛지도 (꺼진 불빛) D1 스키마
-- 원칙: 손님의 원문 문장, 이름, 위치는 저장하지 않는다. 요청은 태그와 동네만 남긴다.

CREATE TABLE IF NOT EXISTS zones (
  id TEXT PRIMARY KEY,            -- 상권 코드 (서울시 상권분석서비스)
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shops (
  id TEXT PRIMARY KEY,            -- S00001
  name TEXT NOT NULL,
  cats TEXT,                      -- 원래 업태·업종 이름 (JSON 배열)
  cat TEXT,                       -- 우리 카테고리 (stores/taxonomy.py). 판정은 attrs의 cat_* 칸으로 한다
  cat_conf TEXT,                  -- high / medium / low / none
  area_m2 REAL,                   -- 인허가 시설총규모. 현장 확인 순서용이고 인원으로 바꾸지 않는다
  hold TEXT,                      -- 현장 확인 전 추천 보류 사유 (예: 일반 유흥 주점)
  lat REAL NOT NULL, lng REAL NOT NULL,
  zone TEXT,                      -- 골목(상권) 이름, 밖이면 '골목 밖'
  near_zone TEXT, near_m INTEGER,
  floor TEXT,
  src_license TEXT,               -- 인허가 관리번호
  src_sbiz TEXT,                  -- 상가업소번호
  night_candidate INTEGER NOT NULL DEFAULT 1,
  exists_state TEXT NOT NULL DEFAULT 'unknown',   -- open / closed / not_found / unknown
  shop_pin TEXT                   -- 가게 화면 접속용 (시연용 간단 인증)
);

-- 속성 한 칸마다 값과 출처를 남긴다. 같은 (가게, 속성)에 여러 줄이 쌓이고, 판정은 가장 믿을 만한 최신 줄을 쓴다.
CREATE TABLE IF NOT EXISTS attrs (
  shop_id TEXT NOT NULL,
  key TEXT NOT NULL,              -- 기본 9개 + cat_<카테고리> + drink_<술> + private_hire + group_max
  v TEXT NOT NULL,                -- yes / no (group_max는 최대 인원 숫자)
  how TEXT NOT NULL,              -- field / guest / shop / law / official / name / inferred
  by_who TEXT,
  at TEXT NOT NULL,
  PRIMARY KEY (shop_id, key, how, at)
);

CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY,
  at TEXT NOT NULL,
  lang TEXT,                      -- 손님이 쓴 언어 (국적 아님)
  zones TEXT NOT NULL,            -- 걸어서 갈 골목들 (JSON)
  need TEXT NOT NULL,             -- 필요한 속성 (JSON)
  want TEXT,                      -- 찾은 카테고리·술 {"cats":[...],"drinks":[...]} (JSON)
  party INTEGER DEFAULT 2,        -- 인원
  mood TEXT,                      -- quiet / lively / any
  result TEXT NOT NULL,           -- lit / dark / unknown
  matched TEXT,                   -- 추천한 가게 (JSON)
  one_short TEXT,                 -- [[가게, 모자란 속성], ...] (JSON)
  check_pairs TEXT,               -- 확인 필요 칸 (JSON)
  late INTEGER DEFAULT 0          -- 대중교통이 끊긴 시각의 요청인지
);

CREATE TABLE IF NOT EXISTS coupons (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  code TEXT NOT NULL,             -- 가게가 받는 4자리
  issued_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  redeemed_at TEXT,
  amount INTEGER,                 -- 가게가 넣은 결제 금액 (선택)
  guest TEXT                      -- 손님 기기에서 만든 무작위 번호 (도장 모으기용). 이름·연락처가 아니다
);
CREATE INDEX IF NOT EXISTS coupons_guest ON coupons (guest);

-- 쿠폰을 실제로 쓴 손님만 별점을 남긴다 (쿠폰 1장에 1번)
CREATE TABLE IF NOT EXISTS ratings (coupon_id TEXT PRIMARY KEY, shop_id TEXT NOT NULL, stars INTEGER NOT NULL, at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ratings_shop ON ratings (shop_id);
-- 가게 주인이 직접 쓰는 한 줄 소개 (한국어, 손님 언어로 번역해 보여 준다)
CREATE TABLE IF NOT EXISTS shop_lines (shop_id TEXT PRIMARY KEY, text_ko TEXT NOT NULL, at TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0);
-- 구청 운영자가 현장 확인 뒤 지정한 동네 가게
CREATE TABLE IF NOT EXISTS picks (shop_id TEXT PRIMARY KEY, note_ko TEXT, by_who TEXT, at TEXT NOT NULL);
-- 공식 자료에서 온 사실: 인허가 세부 업종, 모범음식점 주메뉴, 착한가격업소 대표 메뉴와 가격
CREATE TABLE IF NOT EXISTS facts (shop_id TEXT PRIMARY KEY, sub TEXT, menu_ko TEXT, menu_src TEXT, price INTEGER);

-- 단체 문의: 손님 → 가게. 수락하면 쿠폰이 나간다
CREATE TABLE IF NOT EXISTS group_inquiries (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  party INTEGER NOT NULL,
  status TEXT NOT NULL,           -- pending / accepted / declined
  reason TEXT,                    -- 거절 사유: too_many(인원 초과) / full(오늘 자리 없음) / closed
  created_at TEXT NOT NULL,
  decided_at TEXT,
  coupon_id TEXT
);

-- 우리 화면 문구의 번역 저장 (손님 문장은 저장하지 않는다)
CREATE TABLE IF NOT EXISTS i18n (
  lang TEXT NOT NULL,
  src TEXT NOT NULL,
  text TEXT NOT NULL,
  PRIMARY KEY (lang, src)
);

CREATE INDEX IF NOT EXISTS idx_group_shop ON group_inquiries(shop_id, status);
CREATE INDEX IF NOT EXISTS idx_attrs_shop ON attrs(shop_id);
CREATE INDEX IF NOT EXISTS idx_shops_zone ON shops(zone);
CREATE INDEX IF NOT EXISTS idx_req_at ON requests(at);
CREATE INDEX IF NOT EXISTS idx_coupon_shop ON coupons(shop_id, code);

-- 외부 실시간 응답 잠깐 저장 (실시간 도시데이터, 버스 도착). 2분 지나면 다시 부른다
CREATE TABLE IF NOT EXISTS cache (
  k TEXT PRIMARY KEY,
  at TEXT NOT NULL,
  v TEXT NOT NULL
);

-- 밤테이블 (2026-12-17): 골목, 일곱 가지 약속, 테이블 QR 이용, 가게 확인, 주민 평가, 주간 성적표
CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS alleys (id TEXT PRIMARY KEY, trdar TEXT, role TEXT NOT NULL, name TEXT NOT NULL, dong TEXT, lng REAL, lat REAL,
  night_share REAL, eve_share REAL, tables INTEGER, open_at TEXT DEFAULT '19:00', close_at TEXT DEFAULT '23:00');
CREATE TABLE IF NOT EXISTS alley_shops (alley_id TEXT NOT NULL, shop_id TEXT NOT NULL, PRIMARY KEY (alley_id, shop_id));
CREATE INDEX IF NOT EXISTS alley_shops_shop ON alley_shops (shop_id);
CREATE TABLE IF NOT EXISTS promises (shop_id TEXT NOT NULL, k TEXT NOT NULL, v TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (shop_id, k));
CREATE TABLE IF NOT EXISTS badges (shop_id TEXT PRIMARY KEY, state TEXT NOT NULL, since TEXT, miss_weeks INTEGER NOT NULL DEFAULT 0);
-- 좌석 상태(free/some/few/full, 사장님 원터치)와 설비(open/semi/all) (2026-12-18). 오래된 상태는 화면에서 변동 확인 필요로 보인다
CREATE TABLE IF NOT EXISTS shop_seats (shop_id TEXT PRIMARY KEY, state TEXT, state_at TEXT, kind TEXT, kind_at TEXT);
CREATE TABLE IF NOT EXISTS menu_items (id TEXT PRIMARY KEY, shop_id TEXT NOT NULL, name_ko TEXT NOT NULL, name_en TEXT, price INTEGER, solo INTEGER NOT NULL DEFAULT 0, src TEXT, at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS menu_items_shop ON menu_items (shop_id);
CREATE TABLE IF NOT EXISTS sittings (id TEXT PRIMARY KEY, alley_id TEXT NOT NULL, table_no INTEGER, guest TEXT, code TEXT NOT NULL, lang TEXT, at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS sittings_alley ON sittings (alley_id, at);
CREATE TABLE IF NOT EXISTS visits (id TEXT PRIMARY KEY, sitting_id TEXT NOT NULL, shop_id TEXT NOT NULL, alley_id TEXT NOT NULL, at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS visits_alley ON visits (alley_id, at);
CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, sitting_id TEXT NOT NULL, shop_id TEXT NOT NULL, alley_id TEXT NOT NULL, items TEXT NOT NULL, total INTEGER, at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS orders_shop ON orders (shop_id, at);
CREATE INDEX IF NOT EXISTS orders_sitting ON orders (sitting_id);
CREATE TABLE IF NOT EXISTS votes (alley_id TEXT NOT NULL, voter TEXT NOT NULL, day TEXT NOT NULL, v TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (alley_id, voter, day));
CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, alley_id TEXT NOT NULL, shop_id TEXT NOT NULL, k TEXT NOT NULL, guest TEXT, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS weeks (alley_id TEXT NOT NULL, week TEXT NOT NULL, score REAL, guest REAL, neighbor REAL, promise REAL, tables INTEGER, close_at TEXT, detail TEXT, PRIMARY KEY (alley_id, week));
CREATE TABLE IF NOT EXISTS live (place TEXT NOT NULL, at TEXT NOT NULL, congest TEXT, ppl_min INTEGER, ppl_max INTEGER, non_resident REAL, PRIMARY KEY (place, at));

-- 팀이 직접 확인한 영업시간. week: 일~토 7칸, 칸마다 [여는 분, 닫는 분] 또는 null(휴무). 닫는 분이 여는 분보다 작으면 다음 날 새벽
CREATE TABLE IF NOT EXISTS hours (shop_id TEXT PRIMARY KEY, week TEXT NOT NULL, by_who TEXT, at TEXT NOT NULL);
-- 팀이 가게를 확인하고 고른 분위기 (추천은 이 값과 영업시간만 쓴다)
CREATE TABLE IF NOT EXISTS shop_vibes (shop_id TEXT PRIMARY KEY, vibes TEXT NOT NULL, line TEXT, by_who TEXT, at TEXT NOT NULL);

-- 손님의 골목 평가 (2026-12-18): 앉은 자리 하나에 한 번. vibes는 꼬리표 목록, shops는 {가게 번호: 좋았어요 여부}
CREATE TABLE IF NOT EXISTS alley_ratings (sitting_id TEXT PRIMARY KEY, alley_id TEXT NOT NULL, again INTEGER NOT NULL, vibes TEXT NOT NULL, shops TEXT NOT NULL, lang TEXT, at TEXT NOT NULL, axes TEXT);
CREATE INDEX IF NOT EXISTS alley_ratings_alley ON alley_ratings (alley_id, at);
-- 손님이 들어온 길 (2026-12-18). via: from(다른 가게가 넘김, shop_id가 그 가게), ask(AI 안내를 쓴 뒤), tour(3분 체험). 줄이 없으면 직접
CREATE TABLE IF NOT EXISTS sit_via (sitting_id TEXT PRIMARY KEY, via TEXT NOT NULL, shop_id TEXT);
-- 가게 참여 신청 (2026-12-18). status: pending(검토 대기), approved(승인, 현장 확인 대기), checked(현장 확인, 약속 적용), held(실제 가게: 본인 확인 뒤 처리), rejected(반려)
-- promises: {약속 키: yes/no}, menu: [{ko, price}], wants: 관심 있는 유료 도움 키 목록. 연락처 칸은 없다
CREATE TABLE IF NOT EXISTS join_requests (id TEXT PRIMARY KEY, shop_id TEXT NOT NULL, alley_id TEXT, promises TEXT NOT NULL, menu TEXT NOT NULL, hours TEXT, line TEXT, wants TEXT NOT NULL, status TEXT NOT NULL, at TEXT NOT NULL, decided_at TEXT);
CREATE INDEX IF NOT EXISTS join_requests_shop ON join_requests (shop_id, status);
CREATE TABLE IF NOT EXISTS promos (id TEXT PRIMARY KEY, shop_id TEXT NOT NULL, alley_id TEXT NOT NULL, state TEXT NOT NULL, start_at TEXT NOT NULL, end_at TEXT NOT NULL, at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS promos_alley ON promos (alley_id, state, end_at);
