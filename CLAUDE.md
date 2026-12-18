# 밤테이블 작업 규칙 (Claude Code용)

팀 밤숭이들, 서울 야간경제 활성화 해커톤 본선. 제출 마감 12/19 07:00, 06:30부터는 코드를 고치지 않는다. 마감 뒤 코드나 배포본을 고치면 실격이다.

모든 답과 중간 메시지는 한국어로 쓴다. 긴 줄표는 쓰지 않는다.

## 무엇을 만드는가
서울 달빛야장의 테이블을 누가, 몇 개, 몇 시까지 쓸지 매주 다시 정하는 운영 도구.

고리: 손님 테이블 QR → 가게 번호 확인 → 주민 조용해요·시끄러워요 → 골목 점수(손님 40 + 이웃 35 + 약속 25) → 다음 주 테이블 수와 마감 시각.

예선 기획안의 주제와 아이디어는 바꿀 수 없다 (대회 규칙). 새 기능은 이 고리를 돕는 자리에만 둔다.

## 일하는 순서
1. 만들기 전에 범위, 가정, 빠진 조건을 3~5개 적는다. 답을 못 받으면 가장 그럴듯한 해석을 한 줄로 밝히고 진행한다.
2. 고치기 전에 그 코드를 부르는 곳을 모두 찾는다. 재현되지 않는 버그는 고치지 않는다.
3. 가장 작은 완전한 수정을 한다. 요청받지 않은 기능, 옵션, 정리는 하지 않고 이름만 한 줄로 적는다. 몇 줄 때문에 새 라이브러리를 넣지 않는다.
4. 새 분기나 계산(특히 점수와 배정)에는 시험을 하나 남긴다.
5. "완료"는 증거가 있을 때만 말한다. 코드는 시험을 돌린 결과, 화면은 직접 열어 본 결과.
6. 답 끝에 건너뛴 것, 확인하지 못한 것, 위험을 한두 줄로 적는다.
7. 결정과 이유는 `docs/handoff/`의 해당 지시서 아래 "결과" 칸에 적는다.

## 절대 하지 않는 것
- PIN이 든 파일을 커밋하지 않는다: `server/seed/seed.sql`, `*PRIVATE*`, `pins_PRIVATE.csv`. `.gitignore`에 있다. PIN을 화면, 문서, 로그에 적지 않는다.
- 인증키와 토큰을 파일에 적거나 출력하지 않는다. `wrangler secret put`은 사용자가 직접 한다.
- 네이버, 카카오, 구글 지도의 가게 정보를 자동으로 모으거나 저장하지 않는다. 네이버 지도 검색으로 가는 링크는 된다.
- 실제 가게를 주인 동의 없이 "약속 가게"로 표시하지 않는다. 약속 가게는 이름에 "(예시)"가 붙은 가상 가게만.
- 입력 검증, 데이터 손실 방지, 가게 PIN 확인을 줄이지 않는다.
- `wrangler.toml`의 `database_id`를 바꾸지 않는다.
- 운영 DB의 기록을 지우는 명령은 사용자에게 먼저 묻는다.
- 담당자 화면(`/ops/`)의 내용을 손님 화면(`/`)에 넣지 않는다.

## 화면 품질
- 글자가 잘리거나 말줄임표로 끝나면 안 된다. 폭 360, 375, 390, 412에서 확인한다.
- 손님 화면은 5개 언어(ko, en, ja, zh-CN, zh-TW). 새 문구는 다섯 언어 모두 넣는다.
- 쓸모없이 키운 숫자, 흔한 글꼴, 대문자 꼬리표, 카드만 나열한 화면은 피한다. 기존 화면의 색과 글꼴(`--lamp`, `--name`)을 그대로 쓴다.
- 대회장 가게는 예시이고 대회장 기록은 시연 기록임이 화면에서 보여야 한다.

## 구조 지도: 업무 흐름 → 파일
| 업무 흐름 | 화면 파일 | API | 서버 함수 (`server/src/bamtable.js`) |
|---|---|---|---|
| 손님이 지도에서 골목을 본다 | `public/app.js`, `public/map/bammap.js` | `/api/map`, `/api/hours` | `mapView` |
| 손님이 분위기로 가게를 찾는다 | `public/app.js` | `/api/ask` | `ask`, `aiPick`, `matchShop`, `openNow` |
| 손님이 테이블 QR을 찍고 앉는다 | `public/app.js` | `/api/menu`, `/api/visit` | `tableMenu`, `sit` |
| 가게가 손님 번호를 확인한다 | `public/s/s.js` | `/api/confirm` | `confirm` |
| 가게가 약속·메뉴를 관리한다 | `public/s/s.js` | `/api/bshop/{id}/home·pledge·menu` | `shopHome`, `pledge`, `menuEdit` |
| 주민이 평가한다 | `public/r/r.js` (`/r/?a=DEMO`) | `/api/vote` | `vote`, `residentView` |
| 점수와 다음 주 배정 | (서버) | | `scoreAlley`, `loopOf`, `spillOf` |
| 담당자 성적표와 주간 마감 | `public/ops/ops.js` | `/api/scorecard`, `/api/feed`, `/api/ops/close-week` | `scorecard`, `closeWeek` |
| 팀 영업시간·분위기 입력 | `public/ops/hours.js` | `/api/hours/todo`, `/api/ops/hours`, `/api/ops/vibes` | `handle` 안 |
| 세 화면 공통 고리와 안내창 | `public/loop.js`, `public/intro.js` | | |

예전 밤빛지도 코드(`/api/guest/*`, `/api/shop/*`, `/api/ops/summary·queue·picks·area·simulate·field·llm/eval·transit/check`, `public/ops/nightmap.js`, `src/extras.js`, `src/estimate.js`)는 12/18 밤에 지웠다. `src/index.js`는 `bamtable.js`로 넘기기만 한다.

## 실행
```
cd server
npm install
npm test                  # 시험 7개. server/seed/seed.sql 과 demo_shop_PRIVATE.sql 이 있어야 돈다
node ../dev/serve.mjs     # http://localhost:8787 , 운영 토큰은 dev
npx wrangler deploy       # 코드와 화면만 배포. 사용자가 배포하라고 한 뒤에만
```
PIN 파일 4개는 저장소에 없다. 이 PC에서는 `..\nightlight\server\seed\`에서 `server\seed\`로 복사해 쓴다 (커밋되지 않는다).

`.cmd` 파일은 줄바꿈이 CRLF여야 한다.

## 역할
- 코드 수정, 시험, 배포, 깃허브 올리기는 이 저장소에서 Claude Code가 한다.
- 설계, 실제 사이트 확인, 발표자료, 문서는 claude.ai 프로젝트 "야경마스터"의 Claude가 한다. 지시서는 `docs/handoff/`에 번호 순서로 들어온다.
