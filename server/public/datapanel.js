// 공급자 플랫폼 관제판: 손님 기록과 사장님 입력(잔여석)이 추천 순서와 다음 주 배정을 어떻게 바꾸는지 수치와 그래프로
// 가게 참여 화면(/s/join/)과 가입 가게 화면(/s/)이 함께 쓴다. 이용 수는 가게 이름과 함께 내려오지 않는다
import { VIBE } from '/rate.js';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pc = (x) => (x == null ? '–' : Math.round(x * 100) + '%');
const kst = (iso) => new Date(Date.parse(iso) + 9 * 3600e3).toISOString().slice(11, 16);
const LANG = { ko: '한국어', en: '영어', ja: '일본어', 'zh-CN': '중국어(간)', 'zh-TW': '중국어(번)' };
const SEAT = { free: ['여유', '#8FD9A8'], some: ['보통', '#FFD9A0'], few: ['임박', '#FF9A3C'], full: ['만석', '#E8846B'], stale: ['확인 필요', '#77706A'], none: ['미입력', 'transparent'] };
const GRADE = { good: '우수', keep: '유지', low: '미달', hold: '판정 보류' };

const tile = (v, label, sub = '') => `<div class="tile"><b class="num">${v}</b><span>${label}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
// 가로 막대 목록. 값이 모두 0이면 빈 줄 대신 0을 그대로 보이고 막대는 흐리게
function hbars(rows, unit = '') {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return `<ul class="hb">${rows.map((r) => `<li><span class="hl">${esc(r.label)}</span><span class="ht"><i style="width:${(r.n / max) * 100}%${r.color ? `;background:${r.color}` : ''}"></i></span><b class="num">${r.n}${unit}</b></li>`).join('')}</ul>`;
}
// 12시간 막대 두 줄 (앉음, 이용). 값이 없으면 바닥선만
function hours(rows, a, b) {
  const max = Math.max(1, ...rows.flatMap((r) => [r[a.k], b ? r[b.k] : 0]));
  const bar = (v, col) => `<i style="height:${Math.max((v / max) * 100, 2)}%;background:${col};opacity:${v ? 1 : 0.25}"></i>`;
  return `<div class="hrs" role="img" aria-label="${esc(a.label)} 시간대별: ${rows.map((r) => `${r.h}시 ${r[a.k]}`).join(', ')}">${rows.map((r) => `<span><span class="hp">${bar(r[a.k], a.col)}${b ? bar(r[b.k], b.col) : ''}</span><em class="num">${r.h}</em></span>`).join('')}</div>
    <p class="lg"><i style="background:${a.col}"></i><span>${esc(a.label)}</span>${b ? `<i style="background:${b.col}"></i><span>${esc(b.label)}</span>` : ''}</p>`;
}
function scoreBar(sc) {
  const p = sc.parts, seg = [['손님', p.guest, 40, '#FFD9A0'], ['이웃', p.neighbor, 35, '#8FD9A8'], ['약속', p.promise, 25, '#9EC5FF']];
  return `<div class="sbar" role="img" aria-label="골목 점수 ${sc.trend ?? '계산 전'}">${seg.map(([l, v, , c]) => `<i style="width:${v || 0}%;background:${c}" title="${l} ${v ?? '-'}"></i>`).join('')}</div>
    <ul class="sleg num">${seg.map(([l, v, m, c]) => `<li><i style="background:${c}"></i>${l} <b>${v ?? '–'}</b>/${m}</li>`).join('')}</ul>`;
}
// 야장 캐릭터: 손님 평가 꼬리표가 쌓여 자동으로 붙는다 (3건부터, 두 번째는 두 명 이상 고른 것만)
function character(r) {
  if (!r) return '<p class="empty">우리 테이블이 없는 골목은 평가를 받지 않아요</p>';
  const V = VIBE.ko, got = Object.fromEntries(r.tags.map((t) => [t.k, t.n]));
  const rows = Object.keys(V).map((k) => ({ label: V[k], n: got[k] || 0, color: r.character.includes(k) ? 'var(--lamp, #FFD9A0)' : '#77706A' })).sort((a, b) => b.n - a.n);
  const head = r.character.length
    ? `<p class="chr">${r.character.map((k) => `<b>${esc(V[k])}</b>`).join('')}</p>`
    : `<p class="chr wait"><b>평가 ${r.n}/${r.n + r.need}</b><span class="ct"><i style="width:${(r.n / (r.n + r.need)) * 100}%"></i></span></p>`;
  return `${head}${hbars(rows.slice(0, 6))}<p class="note num">가게 확인을 받은 손님 ${r.n}명 평가, 다시 오고 싶다 ${pc(r.again)}</p>`;
}
function rankList(d) {
  if (!d.rank || !d.rank.length) return '<p class="empty">약속 가게가 아직 없어요</p>';
  const filled = d.rank.filter((r) => r.seat).length;
  return `<ol class="rk">${d.rank.map((r) => { const mv = r.base - r.rank; const [lab, col] = SEAT[r.seat || 'none'];
    return `<li><b class="num">${r.rank}</b><em class="mv ${mv > 0 ? 'up' : mv < 0 ? 'down' : ''}">${mv > 0 ? '▲' + mv : mv < 0 ? '▼' + -mv : '–'}</em><span class="rn">${esc(r.name)}</span><span class="st"><i style="background:${col}${r.seat ? '' : ';border:1px solid var(--line-2)'}"></i>${lab}</span></li>`; }).join('')}</ol>
    <p class="note num">잔여석 입력 ${filled}/${d.rank.length}곳. ▲▼ 잔여석 때문에 바뀐 자리</p>`;
}
function seatStack(c) {
  const keys = ['free', 'some', 'few', 'full', 'stale', 'none'], n = keys.reduce((s, k) => s + c[k], 0) || 1;
  return `<div class="stk">${keys.filter((k) => c[k]).map((k) => `<i style="width:${(c[k] / n) * 100}%;background:${SEAT[k][1]}${k === 'none' ? ';box-shadow:inset 0 0 0 1px var(--line-2)' : ''}"></i>`).join('')}</div>
    <ul class="sleg num">${keys.map((k) => `<li><i style="background:${SEAT[k][1]}${k === 'none' ? ';border:1px solid var(--line-2)' : ''}"></i>${SEAT[k][0]} <b>${c[k]}</b></li>`).join('')}</ul>`;
}
export function dataHtml(d) {
  const g = d.guest, n = d.neighbor, r = d.rating, w = d.ways, sc = d.score, nx = sc.next;
  const qr = n.quiet + n.noisy ? n.quiet / (n.quiet + n.noisy) : null;
  const ways = [{ label: '직접 QR', n: w.direct }, { label: '넘김', n: w.from }, { label: '체험', n: w.tour }];
  const langs = g.langs.length ? g.langs.map((l) => ({ label: LANG[l.lang] || l.lang, n: l.n })) : [{ label: '기록 없음', n: 0 }];
  return `<div class="tower">
    <div class="thead"><span class="live"><i></i>${kst(d.at)}</span><b>${esc(d.alley.name)}</b>${d.demo ? '<em>대회장 시연 기록</em>' : ''}<span class="since">${new Date(Date.parse(d.since) + 9 * 3600e3).toISOString().slice(5, 16).replace('-', '/').replace('T', ' ')}부터</span></div>
    <div class="tiles">
      ${tile(g.sittings, '앉은 손님', '팀')}${tile(g.visits, '가게 이용', '번')}${tile(pc(g.foreign), '외국어 손님')}
      ${tile(r && r.n ? pc(r.again) : '–', '재방문 의향', r && r.n ? `${r.n}명 평가` : '평가 전')}${tile(pc(qr), '이웃 조용해요', `${n.quiet}:${n.noisy}`)}${tile(sc.trend ?? '–', '골목 점수', GRADE[sc.grade] || '')}
    </div>
    <div class="grid">
      <section class="pn"><h3>야장 캐릭터 <small>손님 평가로 자동</small></h3>${character(r)}</section>
      <section class="pn wide"><h3>추천 순위 <small>손님 테이블 화면 그대로</small></h3>${rankList(d)}</section>
      <section class="pn"><h3>잔여석 현황</h3>${d.seat_count ? seatStack(d.seat_count) : ''}</section>
      <section class="pn"><h3>다음 주 배정 ${nx.provisional ? '<small>예상</small>' : ''}</h3>
        <div class="alloc num"><span><b>${d.alley.tables}</b>→<b class="to">${nx.tables}</b><small>테이블</small></span><span><b>${esc(d.alley.close_at)}</b>→<b class="to">${esc(nx.close_at)}</b><small>마감</small></span></div>
        ${scoreBar(sc)}${nx.provisional && nx.need ? `<p class="note num">판정까지 손님 ${nx.need}팀</p>` : ''}</section>
      <section class="pn"><h3>들어온 길</h3>${hbars(ways)}</section>
      <section class="pn wide"><h3>시간대 <small>최근 12시간</small></h3>${hours(d.timeline, { k: 'sit', label: '앉음', col: '#FFD9A0' }, { k: 'visit', label: '가게 이용', col: '#8FD9A8' })}</section>
      <section class="pn"><h3>손님 언어</h3>${hbars(langs)}</section>
      <section class="pn"><h3>가게별 이용 <small>이름 없이</small></h3>${d.shops.n ? hbars(d.shops.visits.map((v, i) => ({ label: `${i + 1}`, n: v }))) : '<p class="empty">약속 가게 없음</p>'}</section>
      ${d.weeks.length ? `<section class="pn"><h3>지난 주</h3>${hbars(d.weeks.map((x) => ({ label: x.week.slice(5), n: x.score ?? 0 })), '점')}</section>` : ''}
    </div>
  </div>`;
}
export function mineHtml(m) {
  if (!m) return '';
  if (m.not_member) return `<div class="tiles">${tile(0, '우리 가게 이용', '약속 가게 전')}${tile(m.sent, '넘긴 손님', '팀')}</div>`;
  return `<div class="tower mine"><div class="tiles">
      ${tile(m.visits, '우리 가게 이용', '팀')}${tile(pc(m.share), '골목 안 몫')}${tile(m.rank ? m.rank + '위' : '–', '이용 순위')}
      ${tile(pc(m.foreign), '외국어 손님')}${tile(`${m.good}:${m.bad}`, '좋았어요:아쉬워요')}${tile(m.sent, '넘긴 손님', '팀')}
    </div>
    <section class="pn"><h3>우리 가게 시간대 <small>최근 12시간</small></h3>${hours(m.hours, { k: 'visit', label: '우리 가게 이용', col: '#8FD9A8' })}</section>
    <p class="note num">약속 ${m.kept}/${m.of}, 이번 주 신고 ${m.reports}건</p></div>`;
}
