// 골목 성적표 (성동구·서울시 담당자용 데스크톱). 손님 화면에는 들어가지 않는다
// 이번 주 손님 지표, 이웃 지표, 약속 이행률을 합쳐 다음 주 테이블 수와 운영 시간을 낸다
// 큰 화면 모드: /ops/?screen=1 (대회장 모니터. 입력 칸 없이 성적표와 최근 기록만, 4초마다 갱신)
import { loopHtml, loopFrom, timelineHtml } from '/loop.js';
import { VIBE, charHtml } from '/rate.js';
import { introOnce, openIntro, INTRO } from '/intro.js';
import { createBamMap, alleyFeatures, Marker } from '/map/bammap.js';
import { dataHtml } from '/datapanel.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (x) => (x == null ? '-' : Math.round(x * 100) + '%');
const kst = (iso, withDay) => { const k = new Date(Date.parse(iso) + 9 * 3600e3).toISOString(); return (withDay ? `${+k.slice(5, 7)}/${+k.slice(8, 10)} ` : '') + k.slice(11, 16); };
const ROLE = { pilot: '시범 골목', demo: '본선 대회장 골목', reference: '기준 골목 (밤 상권 강함)', compare: '비교 장소' };
const GRADE = { good: '우수', keep: '유지', low: '미달', hold: '판정 보류' };
const LANG = { en: 'English', ko: '한국어', ja: '日本語', 'zh-CN': '简体中文', 'zh-TW': '繁體中文' };
const Q = new URLSearchParams(location.search);
const SCREEN = Q.has('screen');
const SCREEN_TABLE = Math.max(1, Math.min(40, +Q.get('table') || 1));   // 모니터 옆 테이블 번호 (?screen=1&table=12)
const st = { prev: {}, delta: {}, d: null, feed: [], live: {}, AL: null, sel: Q.get('a') || 'DEMO', msg: '', msgOk: true };
let L, map;

async function api(path, body, head = {}) {
  const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...head }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.error || '오류 ' + r.status); e.status = r.status; throw e; }
  return d;
}
// 고리 그래프: 끝까지 뻗는 막대 대신 작은 원 하나로 비율을 보인다
function ring(frac, size = 16, w = 2.5, col = 'var(--lamp)') {
  const r = (size - w) / 2, c = 2 * Math.PI * r, h = size / 2, f = frac == null ? null : Math.max(0, Math.min(1, frac));
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${h}" cy="${h}" r="${r}" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="${w}"/>${f ? `<circle cx="${h}" cy="${h}" r="${r}" fill="none" stroke="${col}" stroke-width="${w}" stroke-dasharray="${(f * c).toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 ${h} ${h})"/>` : ''}</svg>`;
}
// 원 그래프 (부채꼴): 전체 중 일부일 때만 쓴다
function pie(frac, size = 46, col = 'var(--lamp)') {
  const h = size / 2, r = h / 2, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac || 0));
  return `<svg class="pie" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${h}" cy="${h}" r="${h - 0.75}" fill="rgba(255,255,255,.04)" stroke="rgba(255,255,255,.14)" stroke-width="1.5"/><circle cx="${h}" cy="${h}" r="${r}" fill="none" stroke="${col}" stroke-width="${h - 1.5}" stroke-dasharray="${(f * c).toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 ${h} ${h})"/></svg>`;
}
// QR은 미리 만들어 둔 그림 (외부 라이브러리 없이, 대회장 와이파이가 느려도 뜬다)
const qrImg = (file, alt) => `<img src="/qr/${file}.svg" alt="${esc(alt)}" width="164" height="164">`;

// ---------- 지도: 골목 경계를 등급으로 칠한다 ----------
const FILL = { good: [143, 217, 168], keep: [255, 217, 160], low: [255, 140, 110], hold: [163,158,153] };
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
// 지도는 바뀐 것만 고친다: 골목 층은 내용이 같으면 그대로, 이름표는 처음 만든 뒤 글자만 바꾼다
const marks = new Map();
function syncMap() {
  if (!map || !st.d || !st.AL) return;
  map.setAlleys(alleyFeatures(st.AL, st.d.alleys, (a) => {
    const c = hex(FILL[a.grade] || FILL.hold), on = a.id === st.sel;
    return { fc: c, lc: c, fo: on ? 0.16 : 0.08, lo: on ? 0.9 : 0.45, lw: on ? 2 : 1.2, dash: a.role === 'demo' ? 'long' : a.grade === 'hold' ? 'dot' : null };
  }));
  const show = st.d.alleys.filter((a) => !SCREEN || a.id === st.sel);
  for (const a of show) {
    let m = marks.get(a.id);
    if (!m) {
      const el = document.createElement('div'); el.className = 'mkw';
      m = { el, mk: new Marker({ element: el, anchor: 'center' }).setLngLat([a.lng, a.lat]).addTo(map.map), html: '' };
      marks.set(a.id, m);
    }
    const h = `<div class="mk alley" data-a="${a.id}"><b>${esc(a.name)}</b><span class="num">${a.score == null ? GRADE.hold : a.score + '점'}, 테이블 ${a.tables}</span></div>`;
    if (h !== m.html) { m.el.innerHTML = h; m.html = h; }
  }
  for (const [id, m] of marks) if (!show.some((a) => a.id === id)) { m.mk.remove(); marks.delete(id); }
}

// ---------- 판 ----------
function render() {
  const d = st.d;
  if (!d) { $('#panel').innerHTML = '<h1>골목 성적표</h1><p class="sub">불러오는 중</p>'; return; }
  const a = d.alleys.find((x) => x.id === st.sel) || d.alleys[0];
  $('#live').innerHTML = `<i></i>실시간, ${esc(kst(d.at))} 기준`;
  if (SCREEN) { $('#panel').innerHTML = screen(a); syncMap(); return; }
  $('#maplegend').innerHTML = `<div class="row"><span><i style="background:rgb(143,217,168)"></i>우수 (80점 이상)</span><span><i style="background:rgb(255,217,160)"></i>유지</span><span><i style="background:rgb(255,140,110)"></i>미달 (60점 미만)</span><span><i style="background:rgb(163,158,153)"></i>판정 보류</span></div>
    <div class="note">색칠한 띠와 점선 띠는 우리가 제안하는 구역이에요 (밤 장사 가게가 가장 모인 길, 자체 계산). 띠 위의 점은 지금 테이블 수만큼의 대략적인 자리예요. 점선 원은 본선 대회장 골목 (상상플래닛 반경 150m). 불빛은 음식점 ${(L?.points?.length || 0).toLocaleString('ko-KR')}곳 (성수 2,897곳과 서울 달빛야장·제안 골목 주변)</div>`;
  const st2 = (k) => d.alleys.reduce((t, x) => t + (k(x) || 0), 0), jc = st.joins?.count;
  $('#panel').innerHTML = `
    <header class="hdr"><b class="ttl">밤테이블</b><span class="sub2">골목 성적표</span><span class="wk num">${esc(d.week)}</span><span class="lvd num"><i></i>${esc(kst(d.at))}</span><span class="sp"></span><button type="button" class="btn sm ghost" data-help>안내</button><a class="btn sm ghost" href="/ops/?screen=1" target="_blank" rel="noopener">큰 화면</a></header>
    <div class="kp tiles">
      ${kt(st2((x) => x.guest.sittings), '테이블 QR', '회')}${kt(st2((x) => x.guest.visits), '가게 확인', '건')}${kt(st2((x) => x.neighbor.quiet + x.neighbor.noisy), '주민 평가', '명')}
      ${kt(st2((x) => (x.role === 'reference' ? 0 : x.tables)), '운영 테이블', '개')}${kt(st2((x) => x.members), '약속 가게', '곳')}${kt(jc ? jc.pending + jc.approved : '–', '가게 신청 대기', '건')}
    </div>
    <section class="pn atbl"><h3>골목 <small>눌러서 고르기</small></h3>${alleyTable(d)}</section>
    <section class="pn rel4"><h3>네 관계 <small>${esc(a.name)}${a.role === 'demo' ? ', 시연 기록' : ''}</small></h3>${rel4(a, d)}</section>
    <div class="xw">${st.data && st.data.alley.id === a.id ? dataHtml(st.data) : ''}</div>
    <div class="jn">${joins()}</div>
    <section class="pn adm"><h3>운영</h3>
      <form class="pickf" data-form="close"><input type="password" name="t" placeholder="운영 토큰" autocomplete="off" aria-label="운영 토큰"><button class="btn sm">이번 주 마감</button></form>
      <form class="pickf" data-form="venue"><input type="password" name="t" placeholder="운영 토큰" autocomplete="off" aria-label="운영 토큰"><button class="btn sm ghost">대회장 지금부터 세기</button></form>
      ${st.msg ? `<p class="${st.msgOk ? 'ok' : 'err'}">${esc(st.msg)}</p>` : ''}
      <p class="note">마감: 점수대로 다음 주 테이블과 마감 시각 적용, 6시간 안 두 번은 안 됨</p>
    </section>
    <details class="more"><summary>근거, 비교, 규칙</summary>
      ${a.venue ? venue(a, d.venue) : ''}${dalbit()}${compare(d)}${liveSec()}${foreign(d, a)}${qr(a)}${rules(d.rules)}
      <p class="foot">${d.sources.map((x) => `${esc(x.name)}, ${esc(x.period)}: ${esc(x.use)}`).join('<br>')}</p>
    </details>`;
  syncMap();
}

// 관제판 조각: 수치 칸, 골목 표, 네 관계
const kt = (v, label, unit) => `<div class="tile"><b class="num">${v}</b><span>${label}</span><small>${unit}</small></div>`;
const GCOL = { good: '#8FD9A8', keep: '#FFD9A0', low: '#E8846B', hold: '#77706A' };
const arrow = (from, to) => `${esc(from)}<i>→</i><b class="${to < from ? 'dn' : to > from ? 'up' : ''}">${esc(to)}</b>`;
function alleyTable(d) {
  return `<table class="at num"><thead><tr><th>골목</th><th>점수</th><th>테이블</th><th>마감</th><th>QR</th><th>조용</th></tr></thead><tbody>
    ${d.alleys.map((x) => { const tr = x.trend, sc = x.score ?? tr.score, g = x.score == null ? 'hold' : x.grade, nx = x.grade === 'hold' ? tr : x.next, q = x.neighbor.quiet + x.neighbor.noisy;
      return `<tr data-a="${x.id}" class="${x.id === st.sel ? 'on' : ''}"><td><b>${esc(x.name)}</b>${x.role === 'demo' ? '<em>시연</em>' : x.role === 'reference' ? '<em>기준</em>' : ''}${x.rating ? `<span class="chx">${x.rating.character.length ? esc(x.rating.character.map((t) => VIBE.ko[t.k]).join(' · ')) : `캐릭터 평가 ${x.rating.n}/${x.rating.n + x.rating.need}`}</span>` : ''}</td>
        <td><span class="gbar"><i style="width:${sc ?? 0}%;background:${GCOL[g]}"></i></span><b>${sc == null ? '–' : Math.round(sc)}</b>${x.score == null ? '<small>보류</small>' : ''}</td>
        <td>${arrow(x.tables, nx.tables)}</td><td>${arrow(x.close_at, nx.close_at)}</td><td>${x.guest.sittings}</td><td>${q ? pct(x.neighbor.quiet / q) : '–'}</td></tr>`; }).join('')}
  </tbody></table>`;
}
// 네 관계: 관계마다 큰 숫자 하나와 막대 하나. 기록이 없으면 –
function rel4(a, d) {
  const g = a.guest, n = a.neighbor, w = a.ways, sp = d.spill, p = a.promise, q = n.quiet + n.noisy;
  const bar = (f, col = 'var(--lamp)') => `<span class="rb"><i style="width:${f == null ? 0 : Math.max(0, Math.min(1, f)) * 100}%;background:${col}"></i></span>`;
  const box = (who, big, unit, cap, f, col, more) => `<div class="r4"><span class="who">${who}</span><b class="num">${big}<small>${unit}</small></b><span class="cap">${cap}</span>${bar(f, col)}${more ? `<span class="more num">${more}</span>` : ''}</div>`;
  return `<div class="r4g">
    ${box('공급자 ↔ 공급자', w.from, '팀', '넘김으로 앉음', sp.rate, '#FF9A3C', `카페거리 붐빔 ${sp.rate == null ? '–' : pct(sp.rate)}${a.next.spill ? `, 테이블 +${a.next.spill}` : ''}`)}
    ${box('공급자 ↔ 수요자', g.multi == null ? '–' : Math.round(g.multi * 100), g.multi == null ? '' : '%', '2곳 이상 이용', g.multi, '#8FD9A8', `쏠림 지니 ${g.gini == null ? '–' : g.gini.toFixed(2)}`)}
    ${box('공급자 ↔ 정부', a.score ?? (a.trend.score == null ? '–' : Math.round(a.trend.score)), '점', a.score == null ? '추세, 판정 보류' : GRADE[a.grade], (a.score ?? a.trend.score ?? 0) / 100, GCOL[a.score == null ? 'hold' : a.grade], `테이블 ${a.tables}→${(a.grade === 'hold' ? a.trend : a.next).tables}`)}
    ${box('수요자 ↔ 정부', p.compliance == null ? '–' : Math.round(p.compliance * 100), p.compliance == null ? '' : '%', '약속 이행', p.compliance, '#9EC5FF', `신고 ${p.reports}, 조용 ${q ? pct(n.quiet / q) : '–'}`)}
  </div>`;
}
// 판정 전에도 쌓이고 있는 기록을 먼저 보여 준다
// 방금 바뀐 점수: 6초 동안 증감을 보여 준다
function trackDelta(d) {
  for (const a of d.alleys) {
    const v = a.trend.score, p = st.prev[a.id];
    if (v != null && p != null && Math.abs(v - p) >= 0.05) st.delta[a.id] = { v: v - p, t: Date.now() };
    if (v != null) st.prev[a.id] = v;
  }
}
const deltaOf = (a) => { const x = st.delta[a.id]; return x && Date.now() - x.t < 6000 ? x.v : null; };
function liveLine(x) {
  const g = x.guest, n = x.neighbor, R = st.d.rules;
  const need = x.grade === 'hold' && g.sittings < R.min_data.sittings ? ` <i>판정까지 QR ${R.min_data.sittings - g.sittings}회</i>` : '';
  return `테이블 QR <b>${g.sittings}</b>회, 가게 확인 <b>${g.visits}</b>건, 조용해요 <b>${n.quiet}</b> 시끄러워요 <b>${n.noisy}</b>${need}`;
}
// 네 관계: 고른 골목의 이번 주 기록을 한 줄씩. 기록이 없으면 없다고 쓴다
function relations(a, d) {
  const g = a.guest, n = a.neighbor, w = a.ways, sp = d.spill, votes = n.quiet + n.noisy, none = '기록 없음', dT = a.next.tables - a.tables;
  const li = (who, what, facts) => `<div><dt>${who}<small>${what}</small></dt><dd>${facts.map((f) => `<span>${f}</span>`).join('')}</dd></div>`;
  return `<section class="rel num"><h2>${esc(a.name)}의 네 관계${a.role === 'demo' ? ' <em>시연 기록</em>' : ''}</h2><dl>
    ${li('공급자 ↔ 공급자', '넘친 손님을 골목 테이블로', [`다른 가게가 넘겨 앉은 팀 <b>${w.from}</b>`, `${esc(sp.place)} 붐빔 <b>${sp.rate == null ? `기록 부족 (${sp.records}건)` : pct(sp.rate)}</b>`, `그에 따른 테이블 <b>${a.next.spill ? `+${a.next.spill}개` : '변동 없음'}</b>`])}
    ${li('공급자 ↔ 수요자', '손님의 바람을 듣고 가게와', [`가게별 쏠림(지니) <b>${g.gini == null ? none : g.gini.toFixed(2)}</b>`, `여러 가게 이용 <b>${g.multi == null ? none : pct(g.multi)}</b>`])}
    ${li('공급자 ↔ 정부', '골목을 돕고 이름을 알리고', [`이번 주 <b>${a.score == null ? GRADE.hold : a.score + '점'}</b>`, `다음 주 테이블 <b>${a.tables} → ${a.next.tables}개</b>${dT ? ` (${dT > 0 ? '+' : ''}${dT})` : ''}`, `캐릭터 <b>${a.rating.character.length ? esc(a.rating.character.map((t) => VIBE.ko[t.k]).join(', ')) : '평가를 모으는 중'}</b>`])}
    ${li('수요자 ↔ 정부', '확인할 수 있는 약속을 보증', [`약속 이행률 <b>${a.promise.compliance == null ? none : pct(a.promise.compliance)}</b>`, `위반 신고 <b>${a.promise.reports}건</b>`, `주민 조용해요 <b>${votes ? `${pct(n.quiet / votes)} (${votes}명)` : none}</b>`])}
  </dl></section>`;
}
function totals(d) {
  const s = (f) => d.alleys.reduce((t, a) => t + (f(a) || 0), 0);
  return `<dl class="tot num"><div><dt>테이블 QR</dt><dd>${s((a) => a.guest.sittings)}회</dd></div><div><dt>가게 확인</dt><dd>${s((a) => a.guest.visits)}건</dd></div><div><dt>주민 평가</dt><dd>${s((a) => a.neighbor.quiet + a.neighbor.noisy)}명</dd></div><div><dt>운영 테이블</dt><dd>${s((a) => (a.role === 'reference' ? 0 : a.tables))}개</dd></div></dl>`;
}
function alleyRow(x) {
  const tDiff = x.next.tables - x.tables, cDiff = x.next.change;
  const tr = x.trend;
  const nx = x.grade === 'hold'
    ? (tr.score == null ? `약속 가게가 생기면 점수가 나와요. 테이블 ${x.tables}개, ${x.open_at}~${x.close_at}` : `지금 추세 ${tr.score.toFixed(1)}점: 다음 주 테이블 ${x.tables} → <b class="${tr.tables < x.tables ? 'down' : ''}">${tr.tables}</b>, 마감 ${x.close_at} → <b class="${tr.tables < x.tables ? 'down' : ''}">${tr.close_at}</b>`)
    : `다음 주 테이블 ${x.tables} → <b class="${tDiff < 0 ? 'down' : ''}">${x.next.tables}</b>, 마감 ${x.close_at} → <b class="${cDiff < 0 ? 'down' : ''}">${x.next.close_at}</b>`;
  const spill = x.next.spill ? `, 카페거리 넘침 +${x.next.spill}` : '';
  return `<li data-a="${x.id}" class="${x.id === st.sel ? 'on' : ''}"><span><span class="an">${esc(x.name)}</span><span class="role">${esc(ROLE[x.role] || '')}</span></span>
    <span class="sc num ${x.score == null ? 'hold' : ''}">${x.score == null ? GRADE.hold : `${x.score}점<span class="grade ${x.grade}">${GRADE[x.grade]}</span>`}</span>
    <span class="lv num">${liveLine(x)}</span>
    <span class="nx num">${x.grade === 'hold' && x.next.spill ? `다음 주 테이블 ${x.tables} → <b>${x.next.tables}</b> (카페거리 넘침), ${x.open_at}~${x.close_at}` : nx + spill}</span></li>`;
}

function row(label, val, target, frac) {
  return `<div><dt>${label}</dt><dd class="v">${frac != null ? ring(frac) : ''}<span>${val}</span></dd><dd class="t">${target}</dd></div>`;
}

function detail(a) {
  const g = a.guest, n = a.neighbor, p = a.promise, R = st.d.rules;
  const sd = n.sdot;
  return `<section class="sec"><h2>${esc(a.name)} <span class="num">${a.score == null ? GRADE.hold : a.score + ' / 100'}</span></h2>
    ${st.AL?.streets?.[a.id] ? `<p class="sub num" style="margin:-6px 0 10px">${esc(st.AL.streets[a.id].road)} ${st.AL.streets[a.id].m}m 구간 (우리 제안)</p>` : ''}
    ${loopHtml(loopFrom(a, R), { delta: deltaOf(a) })}
    ${charHtml({ rating: a.rating, quiet: n.quiet, noisy: n.noisy }, 'ko', a.role === 'demo')}
    ${a.rating.tags.length ? `<h3 class="h3">손님이 고른 골목 분위기</h3><dl class="rows num">${a.rating.tags.map((t) => row(VIBE.ko[t.k], `${t.n}건`, `평가 ${a.rating.n}건 중`, t.n / a.rating.n)).join('')}</dl>` : ''}
    ${timelineHtml(a.timeline)}
    <div class="parts">
      <div class="part"><h3>손님 <b class="num">${ring(g.score == null ? null : g.score / R.weights.guest, 18, 3)}${g.score == null ? '-' : g.score} / ${R.weights.guest}</b></h3><dl class="rows num">
        ${row('테이블 QR 이용', `${g.sittings}회`, `목표 주 ${R.target_sittings}회`, g.sittings / R.target_sittings)}
        ${row('들어온 길', `직접 ${a.ways.direct}, 넘김 ${a.ways.from}, 체험 ${a.ways.tour}`, '팀', null)}
        ${a.ways.shops.length ? row('손님을 넘긴 가게', a.ways.shops.map((s) => `${esc(s.name)} ${s.n}`).join(', '), '팀', null) : ''}
        ${row('가게 확인', `${g.visits}건`, '', null)}
        ${row('가게별 쏠림 (지니)', g.gini == null ? '-' : g.gini.toFixed(2), `${R.gini_ok} 이하`, g.gini == null ? null : 1 - g.gini)}
        ${row('골목 2차 (가게 2곳 이상)', pct(g.multi), `${R.multi_ok * 100}% 이상`, g.multi == null ? null : g.multi / R.multi_ok)}
        ${row('골목에 다시 오고 싶다', a.rating.n ? `${pct(a.rating.again)} (평가 ${a.rating.n}건)` : '-', `평가 ${R.min_data.ratings}건부터 반영`, a.rating.again)}
        ${row('체류 (중앙값)', g.stay_min == null ? '-' : g.stay_min + '분', '2주차 실측 후', null)}
        ${row('외국어 화면 비율', pct(g.foreign), '', null)}
      </dl></div>
      <div class="part"><h3>이웃 <b class="num">${ring(n.score / R.weights.neighbor, 18, 3)}${n.score} / ${R.weights.neighbor}</b></h3><dl class="rows num">
        ${row('주민 조용해요', n.quiet_rate == null ? `${n.quiet + n.noisy}명` : `${pct(n.quiet_rate)} (${n.quiet}/${n.quiet + n.noisy})`, `${R.quiet_ok * 100}% 이상`, n.quiet_rate == null ? null : n.quiet_rate / R.quiet_ok)}
        ${row(`${esc(a.dong)} S-DoT 22~01시`, sd ? `평균 ${sd.mean}dB` : '-', `${R.noise_line}dB 주의선`, null)}
        ${row('50dB 넘은 시간 비율', sd ? pct(sd.over50) : '-', '늘지 않을 것', sd ? 1 - sd.over50 / 0.2 : null)}
        ${row('옥외영업 민원', '자치구 연동 예정', '', null)}
      </dl></div>
      <div class="part"><h3>약속 <b class="num">${ring(p.score == null ? null : p.score / R.weights.promise, 18, 3)}${p.score == null ? '-' : p.score} / ${R.weights.promise}</b></h3><dl class="rows num">
        ${row('약속 이행률', pct(p.compliance), '90% 이상', p.compliance)}
        ${row('손님 위반 신고', `${p.reports}건`, '', null)}
        ${row('약속 가게', `${a.members}곳`, '', null)}
      </dl>
      ${a.shops.length ? `<ul class="list">${a.shops.map((s) => `<li><div><div class="nm">${esc(s.name)}</div><div class="k num">약속 ${s.kept}/${s.of}, 확인 손님 ${s.visits}명${s.good + s.bad ? `, 좋았어요 ${s.good}, 아쉬웠어요 ${s.bad}` : ''}${s.reports ? `, 신고 ${s.reports}건` : ''}${s.badge === 'paused' ? ', 배지 정지' : ''}</div></div></li>`).join('')}</ul>` : ''}</div>
    </div>
    <p class="why">${a.grade === 'hold' ? esc(a.why.join(', ') || '판정 기준 전') + '. 데이터가 모일 때까지 테이블 수와 시간은 그대로예요.' : `${GRADE[a.grade]}: 다음 주 테이블 ${a.next.tables}개, ${a.open_at}~${a.next.close_at}`}</p>
  </section>`;
}

// 본선 대회장: 참가자가 손님(라운지·커넥트홀 테이블)과 주민(3층 개발장)이 되어 만든 기록
function venue(a, v) {
  const c = v.closed;
  const res = c ? `<p class="rxout"><span>${esc(kst(c.closed_at, true))} 마감: 테이블 ${c.prev_tables} → <b>${c.tables}</b>, 마감 시각 ${esc(c.prev_close)} → <b>${esc(c.close_at)}</b></span><span class="d num">마감 때 기록: 테이블 QR ${c.sittings}회, 가게 확인 ${c.visits}건, 조용해요 ${c.quiet}, 시끄러워요 ${c.noisy}, ${c.score == null ? '판정 보류' : c.score + '점, ' + GRADE[c.grade]}</span></p>` : '';
  return `<section class="sec"><h2>${esc(v.label)} <span class="num" style="font-size:12.5px">${v.started ? esc(kst(v.since, true)) + '부터' : '12/18 15:00 시작'}</span></h2>
    <p class="sub" style="margin:-6px 0 12px">참가자가 손님(라운지와 커넥트홀 테이블 QR)과 주민(${esc(v.entrance)} QR)이 되어 만든 기록이에요. 실제 성수 골목에서 잰 값이 아니에요.</p>
    <dl class="rows num">
      ${a.venue.zones.map((z) => row(esc(z.ko), `${z.sittings}회`, '', null)).join('')}
      ${row('화면 언어', a.venue.langs.length ? a.venue.langs.map(([k, n]) => `${esc(LANG[k] || k)} ${n}`).join(', ') : '-', '', null)}
    </dl>${res}</section>`;
}

// 서울 달빛야장 연계: 서울시가 정한 운영수칙을 매주 지켰는지 재는 도구
function dalbit() {
  return `<section class="sec"><h2>서울 달빛야장 연계</h2>
    <p class="sub" style="margin:-6px 0 12px">서울시는 상생협의체를 통해 상권별 운영수칙(영업 구역, 운영시간, 소음·쓰레기·위생 관리)을 만들고 있어요. 이 성적표는 그 수칙이 매주 지켜졌는지를 재요.</p>
    <dl class="rows map2">
      <div><dt>영업 구역</dt><dd>테이블 QR이 찍힌 골목과 테이블 번호</dd></div>
      <div><dt>운영시간</dt><dd>마감 시각 약속, 다음 주 마감 시각</dd></div>
      <div><dt>소음</dt><dd>주민 조용해요와 시끄러워요, S-DoT 동 단위 참고값</dd></div>
      <div><dt>쓰레기·위생</dt><dd>쓰레기 정리 약속, 손님 위반 신고</dd></div>
    </dl>
    <h3 class="h3">성적표를 쓸 수 있는 곳 (제안)</h3>
    <ul class="uses">
      <li>2027년 2월 신규 상권 공모: 후보 골목을 시범 성적표로 비교</li>
      <li>1기 6곳(세로수길, 건대맛의거리, 상봉, 창동역, 사당1동, 사당오락) 운영 점검</li>
      <li>서울시가 검토 중인 성과 인센티브(최대 5억 원)의 근거</li>
      <li>시범운영 매출 효과(실시간 도시데이터, 일 매출 최대 32%)와 함께 볼 주민 지표</li>
    </ul>
    <p class="foot" style="margin-top:10px">출처: 서울시 보도자료 2026.12.15 (시범운영 결과, 운영수칙, 2027년 신규 상권), 연합뉴스 2026.11.25 (1기 6곳, 2028년 25곳), 머니투데이 2026.7.15 (성과 인센티브 검토)</p>
  </section>`;
}

function compare(d) {
  const all = [...d.alleys.filter((x) => x.night_share != null), ...d.compare].filter((x, i, arr) => arr.findIndex((y) => y.id === x.id) === i);
  const mx = Math.max(...all.map((x) => x.night_share));
  return `<section class="sec"><h2>밤 외식 매출 비중 <span class="num" style="font-size:12.5px">21~06시, 2025년</span></h2>
    <p class="sub" style="margin:-6px 0 12px">시범 골목은 저녁 장사는 되는데 21시 이후 비중이 서울 골목상권 중간(15.7%)보다 낮은 곳이에요. 성수119안전센터는 밤이 이미 강한 기준 골목, 인사동은 자연 증가분을 거르는 비교 장소예요.</p>
    <ul class="pies">${all.sort((x, y) => x.night_share - y.night_share).map((x) => `<li class="${x.role}">${pie(x.night_share, 46, x.role === 'pilot' ? 'var(--lamp)' : '#A39E99')}<span class="n num">${(x.night_share * 100).toFixed(1)}%</span><span class="nm">${esc(x.name)}</span></li>`).join('')}</ul></section>`;
}

function foreign(d, a) {
  const f = d.foreign?.[a.dong];
  if (!f) return '';
  const hs = [18, 19, 20, 21, 22, 23, 0], mx = Math.max(...hs.map((h) => f[h] || 0));
  return `<section class="sec"><h2>${esc(a.dong)} 단기체류 외국인 <span class="num" style="font-size:12.5px">2026년 7월 평균</span></h2>
    <div class="hours">${hs.map((h) => `<div class="${h >= 19 && h <= 22 ? 'on' : ''}" style="height:${((f[h] || 0) / mx) * 100}%" title="${h}시 ${f[h]}명"><span>${h}시</span></div>`).join('')}</div>
    <p class="sub num" style="margin-top:26px">21시 ${f[21]?.toLocaleString()}명, 23시 ${f[23]?.toLocaleString()}명. 색칠한 칸이 테이블 운영 시간이에요.</p></section>`;
}

function qr(a) {
  const base = location.origin;
  const t = `${base}/?t=${a.id}.1`, r = `${base}/r/?a=${a.id}`;
  return `<section class="sec"><h2>${esc(a.name)} QR</h2><div class="qr">
    <figure><div class="box">${qrImg(`${a.id}-t1`, '1번 테이블 QR')}</div><figcaption>손님 테이블 QR (1번 테이블)<br>${esc(t)}</figcaption></figure>
    <figure><div class="box">${qrImg(`${a.id}-r`, '주민 입구 QR')}</div><figcaption>주민 입구 QR<br>${esc(r)}</figcaption></figure></div>
    ${a.id === 'DEMO' ? '<p class="sub" style="margin-top:10px">인쇄용 탁상 카드: <a href="/ops/print.html" target="_blank" rel="noopener">/ops/print.html</a> (3층 라운지 1~20번, 1층 커넥트홀 21~40번, 개발장 주민 안내)</p>' : ''}</section>`;
}

function rules(R) {
  return `<section class="sec"><h2>배정 규칙</h2><p class="rules">
    점수 = 손님 ${R.weights.guest} + 이웃 ${R.weights.neighbor} + 약속 ${R.weights.promise}.
    ${R.grade.good}점 이상이면 테이블 +${R.step.tables}개와 마감 +${R.step.minutes}분 (최대 ${R.bounds.tables[1]}개, ${R.bounds.close[1]}),
    ${R.grade.keep}점 미만이면 테이블 -${R.step.tables}개와 마감 -${R.step.minutes}분 (최소 ${R.bounds.tables[0]}개, ${R.bounds.close[0]}).
    테이블 QR 이용이 ${R.min_data.sittings}회 미만이거나 약속 가게가 없으면 판정을 보류해요. 주민 평가가 ${R.min_data.votes}명 미만이면 S-DoT 값만 써요.
    손님 점수는 이용량, 가게별 분산, 여러 가게 이용, 골목 평가의 평균이에요. 골목 평가는 가게 확인을 받은 손님만 남기고, ${R.min_data.ratings}건부터 넣어요.
    첫 주 테이블 수는 21시 이후 외식 매출 비중이 낮을수록 많게 (4~8개) 정해요. 밤이 약한 골목일수록 테이블로 채울 자리가 커서예요.
    판정 전에도 같은 식으로 지금 추세를 보여 주지만, 실제 배정은 주간 마감 때만 바뀌어요.
    ${R.spill ? `이번 주 ${R.spill.hours[0]}~${R.spill.hours[1] + 1}시 ${R.spill.place}가 ${Math.round(R.spill.ok * 100)}% 이상 붐비면(실시간 도시데이터) 넘친 손님을 받을 시범 골목은 테이블 +${R.spill.tables}개를 더 받아요. 붐비는 성수동카페거리 자신은 받지 않아요.` : ''}</p></section>`;
}

// 실시간 도시데이터 (5분 수집): 성수카페거리와 비교 장소 인사동
const CONG = { '여유': '여유', '보통': '보통', '약간 붐빔': '약간 붐빔', '붐빔': '붐빔', Comfortable: '여유', Normal: '보통', 'Slightly Crowded': '약간 붐빔', Crowded: '붐빔' };
function spillLine() {
  const sp = st.d?.spill, R = st.d?.rules?.spill;
  if (!sp || !R) return '';
  return `<p class="rxout"><span>이번 주 ${R.hours[0]}~${R.hours[1] + 1}시 ${esc(sp.place)} 붐빔 비율: <b>${sp.rate == null ? '기록 부족' : Math.round(sp.rate * 100) + '%'}</b></span><span class="d num">기록 ${sp.records}건 중 약간 붐빔 이상 ${sp.crowded}건. ${Math.round(R.ok * 100)}% 이상이면 넘친 손님을 받을 시범 골목에 다음 주 테이블 +${R.tables} (미달 골목 제외, 기록 ${R.min_records}건 이상일 때)</span></p>`;
}
function liveSec() {
  const row = (place) => {
    const d = st.live[place]; const r = d?.rows?.at(-1);
    return `<div><dt>${esc(place)}</dt><dd>${r ? `${esc(CONG[r.congest] || r.congest || '-')}${r.ppl_min ? `, ${(r.ppl_min / 10000).toFixed(1)}만~${(r.ppl_max / 10000).toFixed(1)}만 명` : ''}` : '기록 없음'}</dd><dd class="t">${r ? esc(kst(r.at)) : ''}</dd></div>`;
  };
  const last = st.live['성수카페거리']?.last, total = st.live['성수카페거리']?.total ?? 0;
  return `<section class="sec"><h2>실시간 도시데이터 <span class="num" style="font-size:12.5px">5분마다 기록</span></h2>
    <dl class="rows num">${row('성수카페거리')}${row('인사동')}</dl>
    ${spillLine()}
    <p class="sub" style="margin-top:8px">${last ? `마지막 수집 ${esc(kst(last.at, true))} (${last.by === 'cron' ? '자동' : '수동'})${last.err?.length ? `, 실패: ${esc(last.err.join(' / '))}` : ''}` : '아직 자동 수집 기록이 없어요.'} 성수카페거리 누적 ${total}건.</p>
    <form class="pickf" data-form="live" style="margin-top:8px"><input type="password" name="t" placeholder="운영 토큰" autocomplete="off" aria-label="운영 토큰"><button class="btn sm ghost">지금 한 번 받기</button></form>
  </section>`;
}

// ---------- 큰 화면 ----------
const FEED = {
  sit: (r) => [r.zone ? `${r.zone} ${r.table}번 테이블` : `${r.table}번 테이블`, `QR, ${LANG[r.lang] || r.lang || ''}`],
  visit: (r) => [r.shop, `가게 확인, ${r.table}번 테이블`],
  quiet: () => ['개발장 주민', '조용해요'],
  noisy: () => ['개발장 주민', '시끄러워요']
};
function screen(a) {
  const d = st.d, v = d.venue, R = d.rules, g = a.guest, n = a.neighbor, p = a.promise, c = v.closed;
  const part = (name, sc, w, facts) => `<div class="sp"><div class="spr">${ring(sc == null ? null : sc / w, 104, 9)}<span class="num">${sc == null ? '-' : sc}<small>/${w}</small></span></div><b>${name}</b><p class="num">${facts}</p></div>`;
  const next = a.grade === 'hold'
    ? `판정 보류: ${esc(a.why.join(', ') || '데이터 부족')}. 다음 배정은 테이블 ${a.tables}개, ${a.open_at}~${a.close_at} 그대로`
    : `${GRADE[a.grade]}. 다음 배정은 테이블 ${a.tables} → <b>${a.next.tables}</b>개, 마감 ${a.close_at} → <b>${a.next.close_at}</b>`;
  const feed = st.feed.length
    ? `<ol class="feed">${st.feed.slice(0, 9).map((r) => { const [x, y] = (FEED[r.k] || (() => [r.k, '']))(r); return `<li class="${r.k}"><span class="tm num">${esc(kst(r.at))}</span><span class="fx">${esc(x)}</span><span class="fy">${esc(y)}</span></li>`; }).join('')}</ol>`
    : '<p class="sub">아직 기록이 없어요. 테이블 QR을 찍으면 여기에 바로 나와요.</p>';
  return `
    <header class="sh"><p class="kicker"><b>밤테이블</b> 골목 성적표</p><h1>${esc(a.name)} <span class="sc num">${a.score == null ? GRADE.hold : a.score + '점, ' + GRADE[a.grade]}</span></h1>
      <p class="sub">${esc(v.label)}, ${v.started ? esc(kst(v.since, true)) + '부터' : '12/18 15:00부터 셉니다'}. 참가자가 손님과 주민이 되어 만든 기록이에요.</p></header>
    <div class="sparts">
      ${part('손님', g.score, R.weights.guest, `테이블 QR ${g.sittings}회, 가게 확인 ${g.visits}건, 골목 2차 ${pct(g.multi)}`)}
      ${part('이웃', n.score, R.weights.neighbor, `개발장 주민 조용해요 ${n.quiet}, 시끄러워요 ${n.noisy}${n.sdot ? `, ${a.dong} S-DoT 22~01시 평균 ${n.sdot.mean}dB` : ''}`)}
      ${part('약속', p.score, R.weights.promise, `약속 이행률 ${pct(p.compliance)}, 위반 신고 ${p.reports}건`)}
    </div>
    ${relations(a, d)}
    ${loopHtml(loopFrom(a, R), { delta: deltaOf(a) })}
    ${c ? `<p class="sclosed num">${esc(kst(c.closed_at, true))} 주간 마감 결과: 테이블 ${c.prev_tables} → ${c.tables}개, 마감 ${esc(c.prev_close)} → ${esc(c.close_at)}</p>` : ''}
    <h2 class="sh2">방금 들어온 기록</h2>${feed}
    <div class="sqr">
      <figure>${qrImg(`DEMO-t${SCREEN_TABLE}`, '테이블 QR')}<figcaption>손님: 이 자리 테이블 QR<br><span class="num">${esc(v.zones.find((z) => SCREEN_TABLE >= z.from && SCREEN_TABLE <= z.to)?.ko || '')} ${SCREEN_TABLE}번</span></figcaption></figure>
      <figure>${qrImg('DEMO-r', '주민 QR')}<figcaption>주민: ${esc(v.entrance)}<br>조용해요, 시끄러워요</figcaption></figure>
    </div>
    <p class="foot">점수 = 손님 ${R.weights.guest} + 이웃 ${R.weights.neighbor} + 약속 ${R.weights.promise}. ${R.grade.good}점 이상이면 테이블 +${R.step.tables}개와 마감 +${R.step.minutes}분, ${R.grade.keep}점 미만이면 그만큼 줄여요. 개인 정보는 받지 않아요.</p>`;
}

// 가게 참여 신청 (공급자 플랫폼). 실제 가게 신청은 본인 확인 전이라 적어 낸 글을 보이지 않는다
const JST = { pending: '검토 대기', approved: '승인, 현장 확인 대기', checked: '현장 확인, 배지 켜짐', held: '본인 확인 뒤 처리', rejected: '반려' };
function joins() {
  const j = st.joins;
  if (!j) return '';
  const H = j.helps, c = j.count;
  const act = (r) => {
    const b = r.status === 'pending' ? '<button class="btn sm" name="act" value="approve">승인</button><button class="btn sm ghost" name="act" value="reject">반려</button>'
      : r.status === 'approved' ? '<button class="btn sm" name="act" value="checked">현장 확인 완료</button><button class="btn sm ghost" name="act" value="reject">반려</button>' : '';
    return b ? `<form class="pickf" data-form="join" data-id="${esc(r.id)}" style="margin-top:8px"><input type="password" name="t" placeholder="운영 토큰" autocomplete="off" aria-label="운영 토큰">${b}</form>` : '';
  };
  return `<section class="sec"><h2>가게 참여 신청 <a class="sub" href="/s/apply/" style="font-size:12.5px;margin-left:6px">신청 화면</a></h2>
    <div class="jt num">${[[c.pending, '검토 대기'], [c.approved, '현장 확인 대기'], [c.checked, '배지 켜짐'], [c.held, '본인 확인 대기']].map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('')}</div>
    <p class="sub num" style="margin-top:8px">유료 도움 관심: ${Object.entries(j.wants).map(([k, n]) => `${esc(H[k].ko)} ${n}`).join(', ')}. 승인 전 신청은 손님 화면에 안 나와요.</p>
    ${j.rows.length ? `<ol class="jlist" style="list-style:none;margin-top:10px">${j.rows.map((r) => `<li style="padding:10px 0;border-top:1px solid var(--line)">
      <div><b>${esc(r.name)}</b> <span class="sub">${esc(JST[r.status] || r.status)}</span></div>
      <div class="sub num">${esc(r.alley || '')}, 약속 ${r.kept}/7${r.wants.length ? ', 관심: ' + r.wants.map((w) => esc(H[w]?.ko || w)).join(', ') : ''}, ${esc(kst(r.at, true))}</div>
      ${r.example ? `<div class="sub">${(r.menu || []).map((m) => `${esc(m.ko)}${m.price ? ' ' + Number(m.price).toLocaleString('ko-KR') + '원' : ''}`).join(', ')}${r.hours ? ' / ' + esc(r.hours) : ''}${r.line ? ' / ' + esc(r.line) : ''}</div>` : ''}
      ${act(r)}</li>`).join('')}</ol>` : '<p class="sub">아직 신청이 없어요.</p>'}
    ${st.jmsg ? `<p class="${st.jok ? 'ok' : 'err'}" style="margin-top:8px">${esc(st.jmsg)}</p>` : ''}
  </section>`;
}

// ---------- 불러오기 ----------
async function load() {
  try {
    st.d = await api('/api/scorecard');
    if (!SCREEN) st.joins = await api('/api/joins').catch(() => st.joins || null);
    if (!SCREEN) st.data = await api('/api/data?alley=' + encodeURIComponent(st.sel)).catch(() => st.data || null);
    trackDelta(st.d);
    if (SCREEN) st.feed = (await api(`/api/feed?alley=${encodeURIComponent(st.sel)}&n=12`)).rows;
    else if (!st.liveAt || Date.now() - st.liveAt > 60000) {
      st.liveAt = Date.now();
      for (const place of ['성수카페거리', '인사동']) st.live[place] = await api('/api/live?place=' + encodeURIComponent(place)).catch(() => null);
    }
  } catch (e) { st.msg = e.message; st.msgOk = false; }
  if (document.activeElement && document.activeElement.closest('#panel form')) { syncMap(); return; }  // 입력 중에는 판을 다시 그리지 않는다
  render();
}
document.addEventListener('keydown', (e) => { if (SCREEN && e.key === 'Escape') location.href = '/ops/'; });
document.addEventListener('click', (e) => {
  if (SCREEN) return;
  if (e.target.closest('[data-help]')) return openIntro('ops', INTRO.ops);
  const a = e.target.closest('[data-a]');
  if (a) { st.sel = a.dataset.a; const x = st.d.alleys.find((y) => y.id === st.sel); if (x && map) { const g = st.AL.alleys.find((y) => y.id === x.id); map.fit(g && g.rings ? g.rings.flat() : [[x.lng - 0.002, x.lat - 0.0015], [x.lng + 0.002, x.lat + 0.0015]], { top: 90, bottom: 150, left: 60, right: 60 }, 17); } render(); }
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, token = String(new FormData(f).get('t') || '');
  try {
    if (f.dataset.form === 'join') {
      const act = e.submitter?.value;
      const r = await api('/api/ops/join', { id: f.dataset.id, act }, { 'x-ops-token': token });
      st.jmsg = { approved: '승인했어요. 현장 확인을 마치면 배지가 켜져요.', held: '실제 가게라 본인 확인 뒤 처리로 옮겼어요.', checked: r.member ? '현장 확인을 마쳤어요. 약속 가게 배지가 켜졌어요.' : '현장 확인을 마쳤어요. 일곱 가지를 모두 지키지 않아 배지는 아직이에요.', rejected: '반려했어요.' }[r.status]; st.jok = true;
      f.reset(); document.activeElement?.blur(); return load();
    }
    if (f.dataset.form === 'close') {
      const r = await api('/api/ops/close-week', {}, { 'x-ops-token': token });
      const v = r.alleys.find((x) => x.id === 'DEMO' && !x.skipped);
      st.msg = `${r.week} 주를 마감했어요.${v ? ` 대회장 골목 테이블 ${v.prev_tables} → ${v.tables}개, 마감 ${v.prev_close} → ${v.close_at}.` : ''}`; st.msgOk = true;
    }
    if (f.dataset.form === 'live') {
      const r = await api('/api/ops/collect-live', {}, { 'x-ops-token': token });
      st.msg = r.ok.length ? `실시간 도시데이터를 받았어요: ${r.ok.join(', ')}` : '받지 못했어요. 실시간 도시데이터 칸의 실패 이유를 봐 주세요.'; st.msgOk = !!r.ok.length; st.liveAt = 0;
    }
    if (f.dataset.form === 'venue') {
      const r = await api('/api/ops/venue-start', {}, { 'x-ops-token': token });
      st.msg = `대회장 골목을 ${kst(r.since, true)}부터 새로 세요.`; st.msgOk = true;
    }
  } catch (err) { const m = err.message === 'forbidden' ? '운영 토큰이 맞지 않아요' : err.message; if (f.dataset.form === 'join') { st.jmsg = m; st.jok = false; } else { st.msg = m; st.msgOk = false; } }
  f.reset(); document.activeElement?.blur();
  load();
});

(async () => {
  if (SCREEN) document.body.classList.add('screen');
  [L, st.AL] = await Promise.all([fetch('/data/lights.json').then((r) => r.json()), fetch('/data/alleys.json').then((r) => r.json())]);
  st.AL.streets = await fetch('/data/streets.json').then((r) => r.json()).then((d) => d.alleys).catch(() => null);   // 없으면 예전처럼 구역으로 그린다
  const v = st.AL.alleys.find((x) => x.id === st.sel);
  try { map = createBamMap($('#map'), { L, lang: 'ko', dim: 0.55, attrib: 'bottom-right',
    center: SCREEN && v ? [v.lng, v.lat] : [127.0560, 37.5445], zoom: SCREEN && v ? 17.1 : 15.5 }); } catch { map = null; }
  await load();
  // 처음 열 때 성적표 골목이 모두 보이게 맞춘다 (큰 화면은 고른 골목 하나)
  if (map && !SCREEN && st.d) {
    const pts = st.d.alleys.flatMap((a) => { const g = st.AL.alleys.find((y) => y.id === a.id); return g && g.rings ? g.rings.flat() : [[a.lng, a.lat]]; });
    if (pts.length) map.fit(pts, { top: 90, bottom: 60, left: 60, right: 60 }, 16.5);
  }
  if (!SCREEN) introOnce('ops', INTRO.ops);
  setInterval(() => { if (!document.hidden) load(); }, 4000);   // 탭을 안 보고 있으면 쉰다   // 손님 QR, 가게 확인, 주민 평가가 들어오면 바로 바뀐다
  // 큰 화면: 모니터가 잠들지 않게 (브라우저가 허용할 때만)
  if (SCREEN && navigator.wakeLock) { const lock = () => navigator.wakeLock.request('screen').catch(() => {}); lock(); document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && lock()); }
})();
