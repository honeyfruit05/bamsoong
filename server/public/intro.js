// 처음 들어온 사람에게 이 화면이 무엇인지 알려 주는 안내창 (기기마다 한 번, '안내' 단추로 다시 볼 수 있다)
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const seen = (k) => { try { return localStorage.getItem('bt_intro_' + k); } catch { return '1'; } };
const mark = (k) => { try { localStorage.setItem('bt_intro_' + k, '1'); } catch { /* */ } };
export function openIntro(key, c) {
  if (document.querySelector('.xintro')) return;
  const el = document.createElement('div'); el.className = 'xintro';
  el.innerHTML = `<div class="xcard" role="dialog" aria-modal="true" aria-labelledby="xintroT">
    <p class="xk"><b>밤테이블</b>${esc(c.who)}</p>
    <h2 id="xintroT">${esc(c.title)}</h2>
    <p class="xlead">${esc(c.lead)}</p>
    <ol>${c.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    ${c.note ? `<p class="xnote">${esc(c.note)}</p>` : ''}
    <button type="button" class="xgo">${esc(c.go || '시작하기')}</button>
  </div>`;
  const close = () => { mark(key); el.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('.xgo')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(el);
  requestAnimationFrame(() => el.querySelector('.xgo').focus());
}
export function introOnce(key, c) { if (new URLSearchParams(location.search).has('intro') || !seen(key)) openIntro(key, c); }
export const INTRO = {
  resident: { who: '소음 신고', title: '야장 소리가 불편했나요?', lead: '골목 입구 QR로 들어온 주민이 쓰는 화면이에요. 민원을 넣는 대신 단추 하나로 알려요.',
    steps: ['불편하면 시끄러워요를 눌러요. 하루 한 번, 괜찮으면 누르지 않아도 돼요.', '이웃 점수(35점)는 S-DoT 밤 소음으로 자동으로 매기고, 신고 1건마다 깎여요.', '골목 점수에 따라 다음 주 테이블 수와 마감 시각이 늘거나 줄어요.'],
    note: '이름과 연락처는 받지 않아요. 잘못 눌렀으면 바로 취소할 수 있어요.', go: '평가하러 가기' },
  shop: { who: '가게', title: '약속을 지킨 가게에 밤 테이블을', lead: '골목 가게 사장님이 쓰는 화면이에요. 가입하면 서울시 공식 앱에서 야장 불빛을 눌렀을 때 우리 가게가 나오고, 앱으로 생긴 매출에서만 3.5%를 내요. 약속을 지킨 골목일수록 테이블과 영업 시간을 더 받아요.',
    steps: ['일곱 가지 약속을 모두 지키면 약속 가게가 되고, 손님 테이블 화면에 우리 메뉴가 올라가요.', '주문이 들어오면 손님 번호를 확인해요. 확인한 주문이 이용 기록이 되고, 손님은 계산 뒤 평가하고 스탬프를 받아요.', '이 기록과 이웃 소음이 매주 골목 점수가 되어 다음 주 테이블 수와 마감 시각을 정해요.', '홍보해 주세요를 누르면 손님 앱 목록과 지도에 "홍보"로 떠요. 클릭당 150원이에요.'],
    note: '가게 번호와 PIN은 운영팀이 직접 알려 드려요.', go: '가게 화면으로' },
  ops: { who: '달빛야장 관제탑, 성동구와 서울시 담당자용', title: '달빛야장 테이블을 누가, 몇 개, 몇 시까지', lead: '밤테이블은 골목 야장의 테이블을 매주 다시 배정하는 운영 도구예요. 약속을 지킨 골목은 더 받고, 주민이 불편한 골목은 줄어요.',
    steps: ['관제에서 야장별 손님 테이블 QR, 가게의 번호 확인, 주민 소음 신고를 5분마다 봐요.', '골목 점수는 손님 40점, 이웃 35점, 약속 25점이에요. 이웃 점수는 S-DoT 밤 소음으로 자동으로 매기고, 소음 신고 1건마다 2점이 깎여요.', '80점 이상이면 다음 주 테이블 +2개와 마감 +30분, 60점 미만이면 그만큼 줄어요.', '다음 주 배정에서 이번 주 마감을 누르면 배정이 적용돼요. 요약에서 골목별 점수 근거를 볼 수 있어요.'],
    note: '손님, 주문, 평가, 소음 신고 숫자에는 시연용으로 만든 예시 기록이 들어 있어요. 매출과 S-DoT 밤 소음은 공공데이터이고 기간을 함께 적었어요.', go: '관제탑 보기' }
};
