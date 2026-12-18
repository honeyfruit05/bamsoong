// 서울시 담당자 관제판 (/ops/). 사장님 화면(/s/)과 나눈 뒤의 본판 (12/19)
// 읽는 순서: 맨 위 오늘 밤 요약 한 줄 → 야장 비교표(순위 ▲▼) → 활기 추이 → 공공데이터(혼잡도, S-DoT)
// 참고한 원칙: 영국 정부 분석직 대시보드 지침(요약은 위, 추세는 가운데, 세부는 아래, 같은 색은 같은 뜻),
//   ONS 대시보드 지침(가장 중요한 것을 맨 위에), IBCS(차이는 +/− 와 색, 표의 숫자는 오른쪽 정렬, 칸은 선 대신 여백)
// 값이 없으면 – 로 두고 지어내지 않는다. 가게 이름과 PIN은 이 화면에 없다
import { TCOL, typeName } from '/rate.js';
import { charSrc } from '/char/char.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kst = (iso) => new Date(Date.parse(iso) + 9 * 3600e3).toISOString().slice(11, 16);
const short = (n) => String(n).replace(/ 야장$/, '');
const pc = (a, b) => (b ? Math.round((a / b) * 100) : null);
// 야장마다 고정한 색 (순위가 바뀌어도 색은 야장을 따라간다). 어두운 판 #1A2234 에서 색각 검사 통과한 세 색
export const ACOL = ['#338ced', '#e76624', '#00a888'];
const colOf = (t) => Object.fromEntries(t.alleys.map((a, i) => [a.id, ACOL[i % ACOL.length]]));
const SEAT = { free: ['여유', '#0aac23'], some: ['임박', '#fbb315'], few: ['임박', '#fbb315'], full: ['만석', '#9AA5BC'] };
const seatOf = (k) => SEAT[k] || SEAT.free;
// 차이: 좋은 쪽은 초록, 나쁜 쪽은 주황. 색만으로 말하지 않게 ▲▼ 와 +/− 를 함께
const delta = (v, unit = '') => (v > 0 ? `<b class="cy-up">▲ +${v}${unit}</b>` : v < 0 ? `<b class="cy-dn">▼ −${-v}${unit}</b>` : '<b class="cy-eq">–</b>');

// 활기 눈금: 0~100 전체 대신 오늘 밤 값이 있는 구간만 (변화가 보이게). 모든 야장이 같은 눈금을 쓴다
// 값 자체는 손님 첫 화면과 같은 계산(최근 90분 테이블 QR 60% + 혼잡도 25% + S-DoT 15%)이라 30분 사이 변화가 원래 완만하다
export function actRange(t) {
  const v = t.alleys.flatMap((a) => (a.act_line || []).map((p) => p.act));
  if (!v.length) return [0, 1];
  let lo = Math.max(0, Math.floor((Math.min(...v) - 0.05) * 10) / 10), hi = Math.min(1, Math.ceil((Math.max(...v) + 0.05) * 10) / 10);
  if (hi - lo < 0.3) { const m = (hi + lo) / 2; lo = Math.max(0, m - 0.15); hi = Math.min(1, lo + 0.3); lo = Math.max(0, hi - 0.3); }
  return [lo, hi];
}
// 작은 활기 선 (모든 야장이 같은 눈금)

// ---------- 야장 비교표: 손님 첫 화면 순서대로 ----------
function table(t, sel) {
  const C = colOf(t), by = Object.fromEntries(t.alleys.map((a) => [a.id, a]));
  const rows = t.rank.map((r) => {
    const a = by[r.id], mv = r.base - r.rank, [sl, sc] = seatOf(a.seat), dn = a.next_tables - a.tables;
    const ty = a.char?.type;
    const parts = [['guest'], ['neighbor'], ['promise']];
    return `<tr data-cy="${esc(a.id)}" class="${sel === a.id ? 'on' : sel && sel !== 'all' ? 'dim' : ''}">
      <td class="rk num">${r.rank}</td><td class="mv num">${mv > 0 ? `<span class="cy-up">▲${mv}</span>` : mv < 0 ? `<span class="cy-dn">▼${-mv}</span>` : '<span class="cy-eq">–</span>'}</td>
      <td class="nm"><i class="dot" style="background:${C[a.id]}"></i><b>${esc(short(a.name))}</b>${a.demo ? '<em>시연 기록</em>' : ''}${ty ? `<small style="color:${TCOL[ty]}">${esc(typeName(ty, 'ko'))}</small>` : `<small class="mute">평가 ${a.char?.an ?? 0}/${t.char_min}</small>`}</td>
      <td class="ac num"><b>${Math.round((a.act || 0) * 100)}</b></td>
      <td class="num"><b>${a.occupied}</b><i>/</i>${a.tables}<span class="seat" style="--c:${sc}">${sl}</span></td>
      <td class="num">${a.tonight ? `<b>${pc(a.confirmed, a.tonight)}%</b><small>${a.confirmed}/${a.tonight}</small>` : '–'}</td>
      <td class="num"><b>${a.noisy}</b><small>건</small></td>
      <td class="sc num"><b>${a.score == null ? '–' : Math.round(a.score)}</b>${a.hold ? '<small>보류</small>' : `<small>${parts.map(([k]) => (a.parts[k] == null ? '–' : Math.round(a.parts[k]))).join(' · ')}</small>`}</td>
      <td class="nx num">${a.tables}→<b>${a.next_tables}</b> ${delta(dn)}</td></tr>`;
  }).join('');
  return `<section class="cy-sec cy-tbl"><h2>야장 비교 <small>${kst(t.at)} 기준</small></h2>
    <div class="cy-scroll"><table class="cy-t">
      <thead><tr><th>순위</th><th>변동</th><th class="l">야장 · 유형</th><th>활기 <small>지금</small></th><th>앉은 테이블</th><th>번호 확인</th><th>소음 신고</th><th>골목 점수</th><th>다음 주 테이블</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    <p class="cy-note">▲▼ 잔여석 반영 · 골목 점수 아래 숫자는 손님(40) · 이웃(35) · 약속(25)</p></section>`;
}

// ---------- 공공데이터 ----------
const CONG = ['여유', '보통', '약간 붐빔', '붐빔'];
const CONG_EN = { Comfortable: '여유', Moderate: '보통', Normal: '보통', 'Slightly crowded': '약간 붐빔', 'Slightly Crowded': '약간 붐빔', Crowded: '붐빔' };
const CCOL = ['#2a4a78', '#3a6db0', '#5b95e0', '#9cc4ff'];   // 한 색(파랑) 옅음→짙음 대신 어두운 판에서는 어두움→밝음
function congestion(live, from) {
  const strip = (place) => {
    const d = live[place], rows = (d?.rows || []).filter((r) => Date.parse(r.at) >= Date.parse(from)), last = d?.rows?.at(-1);
    const lv = (r) => CONG.indexOf(CONG_EN[r.congest] || r.congest);
    return `<div class="cy-cg"><p><b>${esc(place)}</b><span class="num">${last ? `${esc(CONG_EN[last.congest] || last.congest)}${last.ppl_min ? `, ${(last.ppl_min / 10000).toFixed(1)}~${(last.ppl_max / 10000).toFixed(1)}만 명` : ''} <small>${kst(last.at)}</small>` : '기록 없음'}</span></p>
      ${rows.length ? `<p class="cy-cnt num">${CONG.map((c, i) => { const n = rows.filter((r) => lv(r) === i).length; return `<span class="${n ? '' : 'mute'}"><i style="background:${CCOL[i]}"></i>${c} <b>${n}</b></span>`; }).join('')}</p>` : '<p class="cy-cnt mute">오늘 밤 기록 없음</p>'}</div>`;
  };
  return `<section class="cy-sec"><h2>실시간 혼잡도 <small>서울시 실시간 도시데이터, 5분 수집</small></h2>
    ${strip('성수카페거리')}${strip('인사동')}
    <p class="cy-note">18시부터 5분 기록 건수</p></section>`;
}
function spillLine(d) {
  const sp = d?.spill, R = d?.rules?.spill;
  if (!sp || !R) return '';
  return `<p class="cy-note num">${R.hours[0]}~${R.hours[1] + 1}시 ${esc(sp.place)} 약간 붐빔 이상 <b>${sp.rate == null ? '기록 부족' : Math.round(sp.rate * 100) + '%'}</b> (${sp.crowded}/${sp.records}건)</p>`;
}
// S-DoT 밤 소음: 동마다 22~01시 평균 dB 을 30~70 dB 눈금 위 점으로
function sdot(d) {
  const seen = new Set(), rows = (d?.alleys || []).filter((a) => a.neighbor?.sdot && !seen.has(a.dong) && seen.add(a.dong));
  if (!rows.length) return '';
  return `<section class="cy-sec"><h2>밤 소음 <small>S-DoT 동 단위, 22~01시 평균</small></h2>
    <table class="cy-mini"><thead><tr><th class="l">동</th><th>평균</th><th>50dB 넘은 시간</th><th>센서</th></tr></thead><tbody>${rows.map((a) => { const s = a.neighbor.sdot; return `<tr><td class="l">${esc(a.dong)}</td><td class="num"><b>${s.mean}</b><small>dB</small></td><td class="num ${(s.over50 || 0) >= 0.3 ? 'cy-dn' : ''}">${Math.round((s.over50 || 0) * 100)}%</td><td class="num">${s.sensors}</td></tr>`; }).join('')}</tbody></table></section>`;
}
// ---------- 관제탑 (12/19 04시 은수 "관제탑은 이 버전이 훨 낫다": 영훈 테마 시안 7번 배치) ----------
// 왼쪽 메뉴(관제, 참여 승인, 다음 주 배정) + 위 야장 고르기 + 작은 지도 + 숫자 카드 넷 + 추천 순위·활기 + 골목 유형 + 10분 QR
// 시안과 다른 점: 주민 카드는 소음 신고(조용해요 없앰), 유형 이름은 지금 이름, 공공데이터는 맨 아래 한 줄
const nick = (n) => String(n).replace(/ 야장$/, '').replace(/^성수동/, '').replace(/상점가$/, '');
const av = (ty, n = 30) => ty ? `<span class="tq-av" style="width:${n}px;height:${n}px;--t:${TCOL[ty]}"><img src="${charSrc(ty)}" alt="" onerror="this.remove()"></span>` : `<span class="tq-av none" style="width:${n}px;height:${n}px">?</span>`;
const SEATP = { free: ['ok', '자리 여유'], some: ['soon', '자리 임박'], few: ['soon', '자리 임박'], full: ['full', '만석'] };
const pill = (a) => { const [c, l] = SEATP[a.seat] || SEATP.free; return `<span class="tq-pill ${c}"><i></i>${l}${a.seat === 'full' ? '' : ` ${a.free ?? ''}`}</span>`; };
// 짧은 막대 (최대 120px, 화면 끝까지 뻗지 않는다)
const hb = (rows) => `<div class="tq-hb">${rows.map(([l, f, v, c, vc]) => `<div><span>${l}</span><span class="tq-bar"><u style="width:${Math.round(Math.max(0, Math.min(1, f)) * 100)}%;${c ? `background:${c}` : ''}"></u></span><b class="num"${vc ? ` style="color:${vc}"` : ''}>${v}</b></div>`).join('')}</div>`;

// 작은 지도: 손님 지도와 같은 빛 (야장 길 띠에 유형 색 빛 번짐, 밝기 = 활기). 캐릭터는 넣지 않는다 (골목 캐릭터 칸에만)
// 실제 지도 타일이 아니라 야장 길(streets.json)과 위치를 그대로 옮긴 개략도
function miniMap(t, sel, streets) {
  const W = 380, H = 300, A = t.alleys.filter((a) => a.lat && a.lng), rk = Object.fromEntries(t.rank.map((r) => [r.id, r.rank]));
  if (!A.length) return '';
  const lineOf = (a) => { const l = streets?.[a.id]?.line; return Array.isArray(l) && l.length > 1 ? l : null; };
  const P = A.flatMap((a) => lineOf(a) || [[a.lng, a.lat]]), pad = 0.0014;
  const x0 = Math.min(...P.map((p) => p[0])) - pad, x1 = Math.max(...P.map((p) => p[0])) + pad, y0 = Math.min(...P.map((p) => p[1])) - pad * 0.8, y1 = Math.max(...P.map((p) => p[1])) + pad * 0.8;
  const sc = Math.min((W - 60) / (x1 - x0), (H - 90) / ((y1 - y0) * 1.26)), ox = (W - (x1 - x0) * sc) / 2, oy = 24;
  const X = (v) => ox + (v - x0) * sc, Y = (v) => oy + (y1 - v) * sc * 1.26;
  let o = `<svg viewBox="0 0 ${W} ${H}" class="tq-map" role="img" aria-label="야장 세 곳의 빛, 밝을수록 활기"><defs><filter id="tqbl" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><feGaussianBlur stdDeviation="9"/></filter><filter id="tqbs" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><feGaussianBlur stdDeviation="3"/></filter></defs><rect width="${W}" height="${H}" rx="12" fill="#121A2B"/>`;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) o += `<rect x="${i * 78 + 10}" y="${j * 76 + 10}" width="58" height="56" rx="7" fill="#1A2235" opacity="${0.45 + ((i * 7 + j * 3) % 4) * 0.08}"/>`;
  let lab = '';
  const labs = [];
  for (const a of A) {
    const ty = a.char?.type, col = ty ? TCOL[ty] : '#E8D6AE', act = a.act || 0, dim = sel && sel !== 'all' && sel !== a.id, l = lineOf(a);
    const pts = l ? l.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(' ') : null, mid = l ? l[Math.floor(l.length / 2)] : [a.lng, a.lat], cx = X(mid[0]), cy = Y(mid[1]);
    o += `<g opacity="${dim ? 0.25 : 1}">`;
    o += pts ? `<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="44" stroke-linecap="round" stroke-linejoin="round" filter="url(#tqbl)" opacity="${(0.45 + act * 0.55).toFixed(2)}"/><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" filter="url(#tqbs)" opacity="${(0.6 + act * 0.4).toFixed(2)}"/><polyline points="${pts}" fill="none" stroke="#FFF6E0" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>`
      : `<circle cx="${cx}" cy="${cy}" r="34" fill="${col}" filter="url(#tqbl)" opacity="${(0.45 + act * 0.55).toFixed(2)}"/><circle cx="${cx}" cy="${cy}" r="9" fill="${col}" filter="url(#tqbs)"/>`;
    o += `<circle cx="${cx}" cy="${cy}" r="5" fill="#FFF6E0"/></g>`;
    labs.push({ a, dim, x: cx, y: cy + 16 });
  }
  // 이름표가 겹치면 아래 것을 더 내린다 (이름표 높이 약 46px, 폭 약 130px)
  labs.sort((p, q) => p.y - q.y);
  for (let i = 1; i < labs.length; i++) for (let j = 0; j < i; j++) if (Math.abs(labs[i].x - labs[j].x) < 130 && labs[i].y - labs[j].y < 48) labs[i].y = labs[j].y + 48;
  for (const { a, dim, x, y } of labs) lab += `<div class="tq-ml${dim ? ' dim' : ''}" style="left:${((x / W) * 100).toFixed(1)}%;top:${((y / H) * 100).toFixed(1)}%"><b><span class="rk">${rk[a.id] ?? ''}</span>${esc(short(a.name))}</b>${pill(a)}</div>`;
  return `<div class="tq-mapw">${o}</svg>${lab}</div><p class="tq-mapn">밝을수록 손님이 많아요</p>`;
}
function cards(t, sel) {
  const A = t.alleys.filter((a) => !sel || sel === 'all' || a.id === sel), sum = (k) => A.reduce((s, a) => s + (a[k] || 0), 0);
  const occ = sum('occupied'), tab = sum('tables'), ton = sum('tonight'), conf = sum('confirmed'), nz = sum('noisy'), nt = sum('next_tables'), mx = Math.max(1, ...A.map((a) => a.noisy || 0)), mt = Math.max(1, ...A.map((a) => Math.max(a.tables, a.next_tables)));
  const card = (k, v, body) => `<div class="tq-c tq-k"><span class="k">${k}</span><span class="v num">${v}</span>${body}</div>`;
  return `<div class="tq-q4">
    ${card('손님 · 지금 앉은 테이블', `<em>${occ}</em><small>/${tab}</small>`, hb(A.map((a) => [esc(nick(a.name)), a.tables ? a.occupied / a.tables : 0, `${a.occupied}/${a.tables}`, '#E8D6AE'])))}
    ${card('가게 · 손님 번호 확인', `${pc(conf, ton) ?? '–'}<small>%</small>`, hb([['확인', ton ? conf / ton : 0, conf, '#0aac23'], ['못 받음', ton ? (ton - conf) / ton : 0, ton - conf, '#9AA5BC']]))}
    ${card('주민 · 소음 신고', `${nz}<small>건</small>`, hb(A.map((a) => [esc(nick(a.name)), (a.noisy || 0) / mx, `${a.noisy || 0}건`, '#f18a59'])))}
    ${card('서울시 · 다음 주 테이블', `${tab}<small>→ ${nt}</small>`, hb(A.map((a) => [esc(nick(a.name)), a.next_tables / mt, `${a.tables}→${a.next_tables}`, '#3D7BEA', a.next_tables > a.tables ? '#0aac23' : a.next_tables < a.tables ? '#f18a59' : ''])))}
  </div>`;
}
function rankList(t, sel) {
  const by = Object.fromEntries(t.alleys.map((a) => [a.id, a]));
  return `<div class="tq-rank">${t.rank.map((r) => { const a = by[r.id], mv = r.base - r.rank; return `<div data-cy="${esc(a.id)}" class="${sel === a.id ? 'on' : sel && sel !== 'all' ? 'dim' : ''}"><b class="num">${r.rank}</b>${mv > 0 ? `<span class="cy-up">▲${mv}</span>` : mv < 0 ? `<span class="cy-dn">▼${-mv}</span>` : '<span class="cy-eq">–</span>'}<span class="nm">${esc(a.name)}${a.demo ? ' <em>시연</em>' : ''}</span>${pill(a)}</div>`; }).join('')}</div>`;
}
// 활기: 야장마다 한 줄씩 굵은 영역 그래프 (같은 눈금 0~100, 30분마다). 끝 숫자가 지금 값
function actChart(t, sel) {
  const C = colOf(t), W = 360, H = 54, pts = t.alleys[0]?.act_line || [], n = pts.length;
  const X = (i) => (n <= 1 ? 0 : (i / (n - 1)) * W), Y = (v) => 4 + (1 - Math.max(0, Math.min(1, v))) * (H - 6);
  const hours = pts.map((p, i) => [i, kst(p.t)]).filter(([, k]) => k.endsWith(':00') && +k.slice(0, 2) % 2 === 0);
  return `<div class="tq-act">${t.alleys.map((a) => { const v = a.act_line || [], dim = sel && sel !== 'all' && sel !== a.id, line = v.map((p, k) => `${X(k).toFixed(1)},${Y(p.act).toFixed(1)}`).join(' ');
    return `<div class="r${dim ? ' dim' : ''}"><p><span><i style="background:${C[a.id]}"></i>${esc(short(a.name))}</span><b class="num">${Math.round((a.act || 0) * 100)}</b></p>
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(a.name)} 활기, 지금 ${Math.round((a.act || 0) * 100)}"><line x1="0" x2="${W}" y1="${Y(0.5)}" y2="${Y(0.5)}" stroke="rgba(226,232,245,.08)" vector-effect="non-scaling-stroke"/>${v.length ? `<polygon points="0,${H} ${line} ${W},${H}" fill="${C[a.id]}" opacity=".45"/><polyline points="${line}" fill="none" stroke="${C[a.id]}" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>` : ''}</svg></div>`; }).join('')}
    <p class="tq-ax num">${hours.map(([i, k]) => `<span style="left:${((X(i) / W) * 100).toFixed(1)}%">${+k.slice(0, 2)}시</span>`).join('')}</p></div>`;
}
// 골목 캐릭터: 야장마다 그림 하나와 유형 이름만 (세 축 %, 8유형 표는 12/19 은수 요청으로 뺌)
function chars(t) {
  return `<div class="tq-chr">${t.alleys.map((a) => { const ty = a.char?.type; return `<div>${av(ty, 56)}<p><span>${esc(short(a.name))}</span>${ty ? `<b style="color:${TCOL[ty]}">${esc(typeName(ty, 'ko'))}</b>` : `<small>평가 ${t.char_min}건부터</small>`}</p></div>`; }).join('')}</div>`;
}
// 시간대별 손님: 테이블 QR로 앉은 팀을 한 시간씩 묶어 야장별로 쌓는다 (10분 칸은 읽기 어렵다는 은수 피드백)
function hourly(t, sel) {
  const C = colOf(t), H = {};
  for (const b of t.bins) { const h = kst(b.t).slice(0, 2); H[h] ??= {}; for (const a of t.alleys) H[h][a.id] = (H[h][a.id] || 0) + (b.n[a.id] || 0); }
  const hs = Object.keys(H), sum = (h) => t.alleys.reduce((x, a) => x + (H[h][a.id] || 0), 0), mx = Math.max(1, ...hs.map(sum)), tot = t.alleys.reduce((s, a) => s + a.tonight, 0);
  return { tot, html: `<div class="tq-hr" role="img" aria-label="시간대별 손님 팀 수, 합계 ${tot}팀">${hs.map((h) => { const s = sum(h);
      return `<span class="c"><b class="num">${s || ''}</b><span class="st" style="height:${(s / mx) * 100}%">${t.alleys.map((a) => { const v = H[h][a.id] || 0; return v ? `<i style="flex:${v} 1 0;background:${C[a.id]};opacity:${sel && sel !== 'all' && sel !== a.id ? 0.25 : 1}" title="${esc(short(a.name))} ${+h}시 ${v}팀"></i>` : ''; }).join('')}</span><em class="num">${+h}시</em></span>`; }).join('')}</div>
    <p class="cy-leg">${t.alleys.map((a) => `<span><i style="background:${C[a.id]}"></i>${esc(short(a.name))}</span>`).join('')}</p>` };
}
export function towerHtml({ t, d, live = {}, sel = 'all', streets = null }) {
  if (!t) return '<p class="cy-note">불러오는 중</p>';
  const q = hourly(t, sel);
  return `<div class="tq">
    <div class="tq-top"><div class="tq-c tq-mapc">${miniMap(t, sel, streets)}</div>${cards(t, sel)}</div>
    <div class="tq-bot">
      <section class="tq-c"><h2>추천 순위 <small>실제 기록 기준</small></h2>${rankList(t, sel)}<p class="cy-note">▲▼ 사장님 잔여석 입력으로 바뀐 자리</p>
        <h2 class="tq-h2b">활기 흐름 <small>18시부터, 30분마다</small></h2>${actChart(t, sel)}</section>
      <section class="tq-c"><h2>시간대별 손님 <small>테이블 QR로 앉은 팀, 오늘 밤 <b class="num">${q.tot}</b>팀</small></h2>${q.html}</section>
      <section class="tq-c"><h2>골목 캐릭터</h2>${chars(t)}</section>
    </div>
  </div>`;
}
// 다음 주 배정 메뉴: 야장 비교표(점수 세 몫)와 공공데이터 자세히
export function planHtml({ t, d, live = {}, sel = 'all' }) {
  if (!t) return '<p class="cy-note">불러오는 중</p>';
  return `<div class="cy">${table(t, sel)}<h2 class="cy-part">공공데이터</h2><div class="cy-two"><div>${congestion(live, t.from)}${spillLine(d)}</div>${sdot(d)}</div></div>`;
}
