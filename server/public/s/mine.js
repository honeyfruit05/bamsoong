// 사장님 화면 조각: 가입 가게(/s/)와 둘러보기(/s/join/)가 함께 쓴다 (12/19 서울시 관제판과 나눔)
// 사장님이 묻는 것만: 오늘 밤 우리 야장은 어떤가, 평가는 어떤가, 다음 주 테이블은 몇 개인가
// 서울시 비교표, 공공데이터 원자료는 /ops/ 에만 있다
import { TCOL, typeName, typeLetters } from '/rate.js';
import { charSrc } from '/char/char.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kst = (iso) => new Date(Date.parse(iso) + 9 * 3600e3).toISOString().slice(11, 16);
const pc = (a, b) => (b ? Math.round((a / b) * 100) : null);
const SEAT = { free: ['여유', '#0aac23'], some: ['임박', '#fbb315'], few: ['임박', '#fbb315'], full: ['만석', '#9AA5BC'] };

// 18시부터 활기 선. 0~100 눈금, 끝점에 지금 값
function line(pts, W = 340, H = 64) {
  if (!pts || pts.length < 2) return '<p class="foot" style="margin:0">18시 뒤 30분이 지나면 선이 그려져요</p>';
  // 눈금은 오늘 밤 값이 있는 구간만 (서울시 관제판과 같다). 0~100 전체로 그리면 변화가 납작해진다
  const vs = pts.map((p) => p.act); let lo = Math.max(0, Math.floor((Math.min(...vs) - 0.05) * 10) / 10), hi = Math.min(1, Math.ceil((Math.max(...vs) + 0.05) * 10) / 10);
  if (hi - lo < 0.3) { hi = Math.min(1, lo + 0.3); lo = Math.max(0, hi - 0.3); }
  const L = 2, R = 34, T = 6, B = 16, n = pts.length, X = (i) => L + (i / (n - 1)) * (W - L - R), Y = (v) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const lst = pts.at(-1);
  return `<svg class="mn-line" viewBox="0 0 ${W} ${H}" role="img" aria-label="오늘 밤 활기 흐름, 지금 ${Math.round(lst.act * 100)}">
    <line x1="${L}" x2="${W - R}" y1="${Y(lo)}" y2="${Y(lo)}" stroke="rgba(226,232,245,.12)"/>
    ${pts.map((p, i) => (kst(p.t).endsWith(':00') && +kst(p.t).slice(0, 2) % 2 === 0 ? `<text x="${X(i)}" y="${H - 3}" text-anchor="middle" class="ax">${+kst(p.t).slice(0, 2)}시</text>` : '')).join('')}
    <polyline fill="none" stroke="var(--lamp)" stroke-width="2" stroke-linejoin="round" points="${pts.map((p, i) => `${X(i).toFixed(1)},${Y(p.act).toFixed(1)}`).join(' ')}"/>
    <circle cx="${X(n - 1)}" cy="${Y(lst.act)}" r="4" fill="var(--lamp)" stroke="#1A2234" stroke-width="2"/>
    <text x="${W - R + 8}" y="${Y(lst.act) + 4}" class="lb">${Math.round(lst.act * 100)}</text></svg>`;
}

// 오늘 밤 우리 야장: a = /api/tower 의 골목 하나, r = 그 골목의 추천 순위, n = 시범 야장 수
export function nightHtml(a, r, n, extra = '') {
  if (!a) return '';
  const [sl, sc] = SEAT[a.seat] || SEAT.free;
  return `<section class="sec mn"><h2>오늘 밤 ${esc(a.name)}${a.demo ? ' <em class="mn-demo">시연 기록</em>' : ''} <small>${kst(a.act_line?.at(-1)?.t || new Date().toISOString())} 기준</small></h2>
    <dl class="mn-row num">
      <div><dt>활기</dt><dd><b>${Math.round((a.act || 0) * 100)}</b><small>/100</small></dd></div>
      <div><dt>앉은 테이블</dt><dd><b>${a.occupied}</b><small>/${a.tables}</small><span class="mn-seat" style="--c:${sc}">${sl}</span></dd></div>
      <div><dt>남은 테이블</dt><dd><b>${a.free}</b><small>/${a.tables}</small></dd></div>
    </dl>
    ${line(a.act_line)}${extra}</section>`;
}

// 두 값을 나눈 막대 한 줄 (좋음은 초록, 아쉬움은 주황, 글자로도 적는다)
const split = (label, good, bad, gl, bl) => {
  const t = good + bad;
  return `<li><span class="l">${label}</span><span class="b">${t ? `<i style="width:${(good / t) * 100}%;background:#0aac23"></i><i style="width:${(bad / t) * 100}%;background:#f18a59"></i>` : ''}</span><span class="v num">${t ? `${gl} <b>${good}</b> · ${bl} <b>${bad}</b>` : '아직 없음'}</span></li>`;
};
// 평가: 우리 가게 손님 평가(가입 가게만), 주민, 골목 유형
export function rateHtml({ char, charMin, mine, quiet, noisy, again, qLabel = '이번 주' }) {
  const src = char?.type ? charSrc(char.type) : null;
  return `<section class="sec mn"><h2>평가 <small>${qLabel}</small></h2>
    <ul class="mn-split">
      ${mine ? split('우리 가게 손님', mine.good, mine.bad, '좋았어요', '아쉬워요') : ''}
      <li class="mn-nz"><span class="l">주민 소음 신고</span><span class="v num"><b>${noisy}</b>건 · 신고 1건마다 −2점</span></li>
    </ul>
    <div class="mn-char">${src ? `<img src="${src}" alt="" width="52" height="52">` : '<span class="ph" aria-hidden="true">?</span>'}
      <p>${char?.type ? `골목 유형 <b style="color:${TCOL[char.type]}">${esc(typeName(char.type, 'ko'))}</b> <small>${esc(typeLetters(char.type, 'ko'))}</small>` : `골목 유형은 손님 평가 ${charMin}건부터 <small class="num">지금 ${char?.an ?? 0}건</small>`}
      ${again != null ? `<br><small class="num">다시 오고 싶다 ${Math.round(again * 100)}%</small>` : ''}</p></div>
  </section>`;
}

// 다음 주 테이블: 이 화면의 큰 숫자 하나. 점수는 세 몫으로 쪼개 어디서 왔는지 보인다
export function nextHtml({ tables, next, close, nextClose, parts, score, hold, need, rules }) {
  const d = next - tables, P = [['손님', parts.guest, 40, '#F3E3C3'], ['이웃', parts.neighbor, 35, '#7FB6F0'], ['약속', parts.promise, 25, '#9AA5BC']];
  return `<section class="sec mn"><h2>다음 주 테이블 ${hold ? '<small>지금 추세로 본 예상</small>' : '<small>주간 마감 때 바뀜</small>'}</h2>
    <p class="mn-next num"><span>${tables}</span><i>→</i><b>${next}</b><small>개</small>${d ? `<em class="${d > 0 ? 'mn-up' : 'mn-dn'}">${d > 0 ? '▲ +' + d : '▼ −' + -d}</em>` : '<em class="mn-eq">그대로</em>'}</p>
    <p class="mn-close num">마감 ${esc(close)}${nextClose && nextClose !== close ? ` → <b>${esc(nextClose)}</b>` : ' 그대로'}</p>
    <div class="mn-stk" role="img" aria-label="골목 점수 ${score ?? '계산 전'}">${P.map(([, v, , c]) => `<i style="width:${v || 0}%;background:${c}"></i>`).join('')}</div>
    <ul class="mn-leg num">${P.map(([l, v, m, c]) => `<li><i style="background:${c}"></i>${l} <b>${v ?? '–'}</b>/${m}</li>`).join('')}<li class="t">골목 점수 <b>${score == null ? '–' : Math.round(score)}</b></li></ul>
    <p class="foot" style="margin-top:8px">${rules ? `${rules.good}점 이상이면 +${rules.step ?? rules.tables}개, ${rules.keep}점 미만이면 −${rules.step ?? rules.tables}개.` : ''}${need ? ` 판정까지 손님 ${need}팀 더.` : ''}</p>
  </section>`;
}

// 우리 가게 숫자 (가입 가게만): 한 줄 목록과 시간대 막대
export function shopNumsHtml(m, today) {
  if (!m) return '';
  const row = (l, v) => `<div><dt>${l}</dt><dd>${v}</dd></div>`;
  const hrs = m.hours || [], mx = Math.max(1, ...hrs.map((h) => h.visit));
  return `<section class="sec mn"><h2>우리 가게 <small>이번 주</small></h2>
    <dl class="stats num">
      ${row('이용 팀', m.not_member ? '약속 가게 전' : `${m.visits}팀`)}${row('골목 안 몫', m.share == null ? '–' : pc(m.share, 1) + '%')}
      ${row('외국어 손님', m.foreign == null ? '–' : pc(m.foreign, 1) + '%')}${row('넘긴 손님', `${m.sent}팀`)}
      ${today ? row('오늘 QR 손님', `${today.visits}명`) + row('그중 외국어', `${today.foreign}명`) : ''}
    </dl>
    ${hrs.length ? `<div class="mn-hrs" role="img" aria-label="시간대별 우리 가게 이용: ${hrs.map((h) => `${h.h}시 ${h.visit}`).join(', ')}">${hrs.map((h) => `<span><i style="height:${Math.max(2, (h.visit / mx) * 100)}%;opacity:${h.visit ? 1 : 0.3}"></i><em>${h.h % 3 === 0 ? h.h : ''}</em></span>`).join('')}</div><p class="foot" style="margin-top:4px">최근 12시간, 시간마다 우리 가게 이용</p>` : ''}
  </section>`;
}
