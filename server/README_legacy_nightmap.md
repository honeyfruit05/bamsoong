# 서울 밤빛지도 API (꺼진 불빛)

Cloudflare Worker + D1. 기존 5분 수집기(nightmap-collector)와는 별도 Worker로 둔다. 수집기는 건드리지 않는다.

## 들어 있는 것

| 파일 | 내용 |
|---|---|
| `schema.sql` | 테이블 6개: zones, shops, attrs(속성 칸마다 값·출처·날짜), requests(태그만), coupons, group_inquiries(단체 문의) |
| `src/judge.js` | 켜짐 / 꺼짐 / 확인 필요 판정, 확인율, 확인 순서, 처방 시뮬레이션 |
| `src/intent.js` | 손님 문장 → 태그. 1순위 Claude(ANTHROPIC_API_KEY), 2순위 Workers AI LLM(AI_INTENT_MODEL, 무료 한도), 3순위 키워드 규칙+번역. LLM 답은 우리 태그 목록으로 걸러서 지어낸 조건은 버린다. 가게는 언제나 판정 규칙이 확인된 사실로 고른다 |
| `src/evalset.js` | 해석 채점용 시험 문장 24개(11개 언어, 부정문·인원·술 포함)와 채점기. 모델은 이 점수로 고른다 |
| `src/fixed_i18n.js` | 사람이 다듬은 화면 문구 (일본어, 중국어 간체·번체). 없는 언어만 기계 번역 |
| `src/vibes.js` | 분위기 10개(현지인, 활기, 아늑, 데이트, 트렌디, 한국 체험, 저렴, 특별한 밤, 혼자, 야식) → 관찰 칸 조건(hard·any)과 순위 신호(soft) |
| `src/lang.js` | 모든 언어: 글자 체계·낱말로 언어 판별, 규칙이 모르는 언어는 Workers AI 번역(m2m100)으로 영어로 바꿔 판정, 응답 라벨·화면 문구를 손님 언어로 (D1 i18n에 저장) |
| `../stores/enrich.py` | 착한가격업소·모범음식점·관광식당 명단을 가게에 붙임 (도로명+건물번호와 상호로 대조) |
| `src/transit.js` | 귀가 안내: 성수·뚝섬역 막차(2026-12-15 조회 고정값), 심야버스 N73, 실시간 도시데이터(영문) 혼잡도·지하철 도착, N73 정류소 도착 정보. 8088 포트는 TCP 소켓으로 부른다 |
| `src/index.js` | API 라우트. 사용자(/api/guest, /api/shop)와 공직자(/api/ops) 경로 분리 |
| `seed/make_seed.py` | 성수 가게 기준선(2,955곳, 카테고리 포함 `../stores/out/shops_cat.json`) → seed.sql, 가게 PIN 목록(pins_PRIVATE.csv, 공유 금지) |
| `seed/field_to_payload.py` | 현장 확인 시트 CSV → /api/ops/field 본문 |
| `test/` | 판정 규칙 24개, 언어 판별 15개, API 시나리오 21개, 귀가 안내 (운행일·막차·N73·실시간 모의) (`npm test`, node 22 내장 sqlite로 D1 흉내) |
| `../stores/taxonomy.py`, `../stores/categorize.py` | 카테고리 체계와 매칭 (공식 코드 → 카테고리 표, 상호명 키워드, 신뢰도) |
| `../stores/measure_accuracy.py` | 현장 확인 뒤 자료 추정 카테고리 정확도 측정 |

## 판정 규칙 (핵심)

- **켜짐:** 필요한 조건을 전부 확인된 예로 가진 가게가 1곳 이상 있다. 그 가게는 존재도 확인돼 있어야 한다.
- **꺼진 불:** 후보 가게 전부가 필요한 조건 중 하나 이상을 확인된 아니요로 가진다.
- **확인 필요:** 아니요는 없는데 모르는 칸이 남아 있다. 꺼진 불로 세지 않고, 확인 순서 목록으로 보낸다.
- **확인으로 인정하는 출처:** 현장(field), 손님 2명 이상 같은 답(guest), 가게 직접 입력(shop). 업태 추정(inferred)은 술 판매에만 인정한다.
- **같은 칸에 값이 여럿이면:** 한국 날짜로 더 최근 값이 이긴다. 같은 날이면 현장 > 손님 > 가게 순서다.
- **폐업과 못 찾음:** 후보에서 뺀다. 쿠폰이 사용되면 그 가게는 영업 중으로 확인된다.
- **카테고리·술 (cat_*, drink_*):** 공식 코드(official)와 검증된 상호명(name)의 예를 인정한다. 아니요는 현장·가게 입력, 또는 법(law)으로만 생긴다: 휴게음식점은 음주 불가(식품위생법 시행령 제21조 제8호 가목)라 술 판매, 포차·바·맥주 카테고리, 술 종류가 아니요다.
- **요청의 카테고리·술:** 여러 개면 그중 하나만 맞아도 된다(OR).
- **단체 (5명 이상):** 가게 최대 인원(group_max, 현장·가게 확인만)이 인원 이상이어야 한다. 인허가 면적으로 추정하지 않는다.
- **분위기:** 손님 말의 분위기를 관찰 칸(lively, crowd_local, light_dim, photo_spot, price_low, price_high, seat_counter, seat_floor, seat_room, table_grill) 조합으로 바꾼다. 관찰 칸은 현장·손님·가게 확인만 인정한다. 저렴·비쌈은 현장에서 잰 1인 금액의 아래·위 1/3이다(field_to_payload.py가 계산).
- **보류:** 상가정보 업종이 일반 유흥 주점인 가게는 현장에서 영업 중으로 확인되기 전 후보에서 뺀다.

## API

사용자 (외국인)
- `POST /api/guest/ask {origin, text}` → `{request, status: found|none, shops:[{id,name,lat,lng,floor,tags}]}`
  - 손님 응답에는 꺼진 불, 확인 필요 같은 행정 용어를 넣지 않는다.
  - 원문은 저장하지 않고 태그만 저장한다.
- `POST /api/guest/coupon {request, shop}` → `{coupon, code(4자리), expires(3시간)}`. 추천받은 가게만 가능하다.
- `POST /api/guest/confirm {coupon, key, v}` → 쿠폰을 쓴 손님의 한 번 답하기. 2명 이상 일치하면 guest 확인이 된다.
- `POST /api/guest/ask`는 `party`(인원)를 받을 수 있다. 응답에 `party`, `group`, 가게별 `kind`(카테고리), 단체면 `seats`가 붙는다.
- `GET /api/guest/ui?lang=xx` → 손님 화면 고정 문구를 그 언어로
- `POST /api/guest/group {request, shop}` → 단체 문의 (5명 이상 요청에서만)
- `GET /api/guest/group/:id` → 대기·수락·거절, 수락이면 쿠폰 코드
- `GET /api/guest/home?lang=xx&at=ISO시각` → 귀가 안내. `phase`: ok / hurry(20분 안에 나가야 함) / night_bus(막차 끝, N73 운행 중) / after_service(05:30 첫차). 역·방향별 막차, 나가야 하는 시각(걷는 시간 뺀 값), 남은 분. 키가 있으면 `area_now`(성수카페거리 혼잡도·지하철 도착, 영문)와 `night_bus_now`(N73 정류소 도착)가 붙는다. `at`은 시연용

사용자 (가게, 헤더 `x-shop-pin`)
- `POST /api/shop/:id/redeem {code, amount?}` → 쿠폰 사용, 결제 금액 기록
- `GET /api/shop/:id/gaps` → 놓친 손님: 이 속성 하나만 있었으면 추천됐을 요청 수
- `POST /api/shop/:id/attr {key, v}` → 가게가 직접 항목을 켜고 끄기 (group_max는 숫자)
- `GET /api/shop/:id/group` → 대기 중인 단체 문의
- `POST /api/shop/:id/group/:gid {accept, reason?}` → 수락하면 쿠폰 발급과 최대 인원 기록, `reason: too_many`로 거절하면 그 인원은 못 받는다고 기록

공직자 (헤더 `x-ops-token`, 집계만)
- `GET /api/ops/summary?since=` → 요청 수, 켜짐·꺼짐·확인 필요, 미충족률(꺼진 불만), 확인 필요 비율, 쿠폰 발급·사용·전환율·평균 결제, 대중교통 끊긴 시각 비율, 언어별 꺼진 불, 찾던 카테고리·술별 꺼진 불, 단체 요청·단체 미충족률·단체 문의 결과, 골목별 확인율
- `GET /api/ops/queue` → 현장 확인 순서 (많은 요청을 막고 있는 칸부터)
- `POST /api/ops/simulate {rx:[{key, zone, count}]}` → 그 처방으로 켜지는 꺼진 불 수
- `POST /api/ops/field {attrs, exists}` → 현장 확인 시트 반영
- `GET /api/ops/area` → 성수카페거리 지금 혼잡도, 비거주 인구 비율(외국인 비율 아님), 상권 단계 (SEOUL_KEY 필요)
- `POST /api/ops/llm/eval {model, ids?}` → 손님 문장 해석 채점. model은 rules 또는 허용된 Workers AI 모델 하나. 통과율, 항목별 정확도, 평균 응답 시간, 실제 토큰 수, 틀린 문장
- `GET /api/ops/transit/check` → 배포 뒤 확인용. 실시간 도시데이터(8088 소켓)와 버스 API가 실제로 붙는지

## 귀가 안내 근거

- 막차: 서울교통공사 지하철 호선별 첫차·막차(열린데이터광장 OA-15492, `SearchFirstAndLastTrainbyLineServiceNew`)를 2026-12-15에 공개 샘플 키로 조회해 고정값으로 넣었다. 평일 성수 내선 00:44(삼성행), 토·휴일 23:42. 토요일 막차가 평일보다 약 1시간 빠르다.
- 성수 외선 막차는 원자료에 신설동행(성수지선)으로만 나온다. 본선 외선(왕십리 방향) 막차는 현장에서 확인한다.
- 서울숲역(수인분당선)은 코레일 노선이라 이 자료에 없다.
- N73: 서울시 교통 누리집 올빼미버스 운행 현황(2026-03-20 수정) 구산동~장지동 23:30~03:35, 35분 간격. 성수역1번출구(04240, 왕십리·을지로 방향), 성수역4번출구(04253, 건대·잠실 방향)를 지난다. 정류소 고유번호는 제3자 사이트 기준이라 DATA_GO_KR_KEY로 `/api/ops/transit/check`에서 다시 확인한다.
- 걷는 시간(성수역 8분, 뚝섬역 15분)은 어림값이다. 현장 확인 때 재서 `WALK_MIN`을 고친다.
- 서울 열린데이터광장 API는 8088 포트다. 배포된 Worker의 fetch는 표준이 아닌 포트를 무시하므로 `cloudflare:sockets`로 직접 연결한다. 배포 전에는 확인할 수 없어서 배포 뒤 `/api/ops/transit/check`로 확인한다. 안 되면 `SEOUL_PROXY`(표준 포트 중계 주소)를 넣거나 실시간 없이 시간표만 쓴다.

## 배포 (은수가 직접, 키는 터미널에서만)

```
npm i -g wrangler
wrangler login
wrangler d1 create nightlight          # 나온 database_id를 wrangler.toml에 붙여 넣기
wrangler d1 execute nightlight --remote --file=schema.sql
wrangler d1 execute nightlight --remote --file=seed/seed.sql
wrangler secret put OPS_TOKEN
wrangler secret put ANTHROPIC_API_KEY  # 선택 (있으면 어떤 언어든 LLM이 바로 읽음)
# 손님 문장 해석 모델(무료 한도): wrangler.toml [vars]에 AI_INTENT_MODEL = "@cf/..." (채점 결과로 고른다)
wrangler secret put SEOUL_KEY          # 선택. 열린데이터광장 인증키 (실시간 도시데이터)
wrangler secret put DATA_GO_KR_KEY     # 선택. 공공데이터포털 일반 인증키(Decoding), 서울특별시_정류소정보조회 서비스 활용신청 필요
# wrangler.toml의 [ai] binding = "AI"가 번역을 맡는다 (Workers AI 사용량 요금은 Cloudflare 대시보드에서 확인)
wrangler deploy
```

## 남은 일

- 프론트(외국인·가게·공직자 화면)를 이 API에 연결하기. 화면 시안은 밤빛지도 캔버스에 있다.
- 출발점(ORIGINS)에 공연장 QR 위치 추가하기. 지금은 대회장(상상플래닛 성수) 하나다.
- 귀가 안내 화면을 `/api/guest/home`에 연결하기. 시안에 있는 N62는 성수 경유 근거를 못 찾았다. 근거가 있는 건 N73이다.
- 걷는 시간과 성수 외선 본선 막차를 현장에서 확인하기.
- 지도 붐빔: 수집기 /latest.json을 읽어 공직자 화면 파란 빛을 실시간으로 바꾸기.
