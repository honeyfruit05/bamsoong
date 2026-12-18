// 야장 성향 유형 8종 캐릭터: 유형 키 → 그림 경로와 퍼스널컬러
// 그림 규칙 (12/19 은수 참고 그림): 시끌 = 웃는 입과 소리 물결, 조용 = 감은 눈과 별빛, 단체 = 둘, 혼자 = 하나, 로컬 = 머리띠, 관광 = 모자. 몸, 모자, 머리띠 줄에 유형 색
// 유형 키는 server/src/bamtable.js 의 AXES 순서(s 소리, c 어울림, g 손님)를 이은 것: `${s}-${c}-${g}`
// 색은 rate.js 의 TCOL 과 같은 값이다 (빨강·남색은 쓰지 않는다). 둘이 다르면 TCOL 이 맞다.
export const CHAR = {
  'loud-group-local': { src: '/char/loud-group-local.svg', color: '#FFB347' },     // 동네잔치(LGR): 머리띠, 꼬치, 둘
  'loud-group-tourist': { src: '/char/loud-group-tourist.svg', color: '#FFA77A' }, // 축제마당(LGT): 모자, 깃발 줄, 둘
  'loud-solo-local': { src: '/char/loud-solo-local.svg', color: '#D9C3A0' },       // 단골 포차(LSR): 머리띠, 포차 천막, 맥주
  'loud-solo-tourist': { src: '/char/loud-solo-tourist.svg', color: '#F0B4C4' },   // 여행자 펍(LST): 모자, 바, 칵테일
  'quiet-group-local': { src: '/char/quiet-group-local.svg', color: '#C8E07A' },   // 골목 마루(QGR): 머리띠, 평상, 찻주전자, 둘
  'quiet-group-tourist': { src: '/char/quiet-group-tourist.svg', color: '#8FD9A8' }, // 야경 테라스(QGT): 모자, 난간, 야경, 둘
  'quiet-solo-local': { src: '/char/quiet-solo-local.svg', color: '#FFE0B0' },     // 혼술 아지트(QSR): 머리띠, 와인잔, 작은 스탠드
  'quiet-solo-tourist': { src: '/char/quiet-solo-tourist.svg', color: '#6FD0C0' }, // 산책 쉼터(QST): 모자, 초승달 길, 랜턴
};
// 유형이 아직 없으면(평가 수 부족) null. 그림 안에 <title>로 한국어 이름이 들어 있으니 <img alt>는 화면 언어로 따로 준다
export const charSrc = (key) => CHAR[key]?.src ?? null;
