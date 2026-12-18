---
version: alpha
name: 밤테이블
description: 서울 달빛야장 테이블 운영 도구의 손님·가게·주민·담당자 화면. 밤빛 지도 판.
colors:
  night: "#141211"        # 바탕. 순수 검정 대신 따뜻한 검정
  sheet: "#211D1B"        # 아래 판
  ink: "#F3F4F5"          # 본문
  ink-2: "#A39E99"        # 보조 글자
  line: "rgba(243,244,245,0.09)"
  line-2: "rgba(243,244,245,0.16)"
  lamp: "#FFD9A0"         # 등불색. 켜진 것, 주 버튼, 핵심 숫자 하나에만
  on-lamp: "#141211"
  band: "#FF9A3C"         # 지도의 골목 띠
  up: "#8FD9A8"           # 늘어난 배정
typography:
  name: { fontFamily: "BamTitle (Noto Sans KR 700)", note: "제목. 브랜드, 골목, 가게, 테이블 번호, 도장에만. 12/18 을지로체에서 바꿈" }
  ui:   { fontFamily: "Noto Sans KR", fontWeight: "400 / 600", note: "안내, 메뉴, 숫자(tabular-nums). 12/18 은수 결정, 자체 호스팅 /fonts/noto-kr/" }
rounded: { control: 12px, sheet: 18px }
---

# 밤테이블 DESIGN.md

AI 코딩 도구가 이 저장소의 화면을 고칠 때 먼저 읽는 디자인 지침이다. 형식은 Google Labs의 DESIGN.md 형식(YAML 토큰 + 이유를 적은 글)을 따랐다. 토큰 값의 원본은 `server/public/app.css`의 `:root`이고, 둘이 다르면 app.css가 맞다.

## 방향
밤 골목에 놓인 영수증과 장부. 빛나는 것은 지금 켜진 골목과 주 버튼 하나뿐이다. 빨강과 남색은 쓰지 않는다(12/18 은수 결정).

## 하는 것
- 위계는 크기보다 글꼴과 색으로 만든다. 이름은 Noto Sans KR 700(BamTitle), 나머지는 Noto Sans KR 400·600.
- 구역은 상자 대신 가는 선(`--line`)과 여백으로 나눈다. 상자는 진짜로 한 덩어리인 것(주문 번호표, 고리 표)에만 쓴다.
- 실제 숫자를 보여 준다. 점수는 "손님 7.0/40 + 이웃 35.0/35 + 약속 25.0/25"처럼 어디서 왔는지와 함께.
- 큰 숫자는 한 화면에 하나. 등불색으로.
- 대회장 가게는 이름에 "(예시)", 대회장 기록은 "시연 기록" 꼬리표를 단다.
- 새 문구는 손님 화면이면 5개 언어 모두. 폭 360, 375, 390, 412에서 잘림 없이.
- 움직임은 transform과 opacity만, 감속 곡선, 한 화면에 한 번.

## 하지 않는 것 (AI 화면에서 흔히 보이는 표시)
- 둥근 카드 안에 또 카드, 같은 모양 카드만 나열한 화면.
- 카드마다 빛 번짐 그림자(주 버튼의 등불 빛은 예외, 은수 결정), 유리 흐림, 보라·하늘색 그라디언트, 그라디언트 글자.
- 큰 숫자 + 작은 꼬리표 + 강조 띠로 된 "지표 카드" 틀.
- 제목을 다시 풀어 쓰는 설명문, 지나치게 친절한 안내. 한 줄이면 한 줄로.
- 모든 버튼을 주 버튼으로. 주 버튼은 화면에 하나.
- 대문자 꼬리표, Inter·Roboto 같은 영문 기본 글꼴. 본문은 Noto Sans KR 하나로 통일한다.
- 지도 서비스의 가게 사진·정보 자동 수집.

## 참고한 자료 (12/18 검색)
- Google Labs, DESIGN.md 형식: https://github.com/google-labs-code/design.md
- Google 블로그, Stitch와 DESIGN.md 공개: https://blog.google/innovation-and-ai/models-and-research/google-labs/stitch-design-md/
- Impeccable(Paul Bakaus) 반패턴 목록: https://www.mintlify.com/pbakaus/impeccable/concepts/anti-patterns
- Fixing Visual AI Slop: https://trilogyai.substack.com/p/fixing-visual-ai-slop
- Design skills for AI agents: https://dev.to/guayoyo_tech/design-skills-for-ai-agents-how-to-stop-getting-generic-interfaces-12bg
