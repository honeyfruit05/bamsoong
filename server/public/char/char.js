// 골목 캐릭터 8종: 유형 키 → 그림 경로와 퍼스널컬러
// 유형 키는 server/src/bamtable.js 의 AXES 순서(s 소리, c 어울림, g 손님)를 이은 것: `${s}-${c}-${g}`
// 색은 rate.js 의 TCOL 과 같은 값이다 (빨강·남색은 쓰지 않는다). 둘이 다르면 TCOL 이 맞다.
export const CHAR = {
  'loud-group-local': { src: '/char/loud-group-local.svg', color: '#FFB347' },     // 포장마차: 머리띠, 꼬치, 친구
  'loud-group-tourist': { src: '/char/loud-group-tourist.svg', color: '#FFA77A' }, // 축제마당: 모자, 깃발 줄, 친구
  'loud-solo-local': { src: '/char/loud-solo-local.svg', color: '#D9C3A0' },       // 단골집: 머리띠, 잔
  'loud-solo-tourist': { src: '/char/loud-solo-tourist.svg', color: '#F0B4C4' },   // 구경길: 모자, 사진기
  'quiet-group-local': { src: '/char/quiet-group-local.svg', color: '#C8E07A' },   // 동네마당: 차 한 잔씩, 친구
  'quiet-group-tourist': { src: '/char/quiet-group-tourist.svg', color: '#8FD9A8' }, // 쉼터: 모자, 긴 의자
  'quiet-solo-local': { src: '/char/quiet-solo-local.svg', color: '#FFE0B0' },     // 골목서재: 안경, 책
  'quiet-solo-tourist': { src: '/char/quiet-solo-tourist.svg', color: '#6FD0C0' }, // 밤산책: 모자, 손등불, 달
};
// 유형이 아직 없으면(평가 수 부족) null. 그림 안에 <title>로 한국어 이름이 들어 있으니 <img alt>는 화면 언어로 따로 준다
export const charSrc = (key) => CHAR[key]?.src ?? null;
