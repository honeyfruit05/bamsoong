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

// ---------- 맨 위: 오늘 밤 요약 한 줄 (큰 숫자는 하나) ----------
function headline(t) {
  const A = t.alleys, sum = (k) => A.reduce((s, a) => s + (a[k] || 0), 0);
  const occ = sum('occupied'), tab = sum('tables'), ton = sum('tonight'), conf = sum('confirmed'), nz = sum('noisy'), nt = sum('next_tables');
  const cell = (label, val, sub = '') => `<div><dt>${label}</dt><dd class="num">${val}${sub ? `<small>${sub}</small>` : ''}</dd></div>`;
  return `<section class="cy-head">
    <div class="cy-hero"><p class="cy-cap">오늘 밤 테이블 QR <small>${kst(t.from)}부터, 시범 야장 ${A.length}곳</small></p><p class="cy-big num"><b>${ton}</b><small>팀</small></p></div>
    <dl class="cy-kpi">
      ${cell('지금 앉은 테이블', `${occ}<i>/</i>${tab}`, `최근 ${t.recent_min}분`)}
      ${cell('가게 번호 확인', pc(conf, ton) == null ? '–' : pc(conf, ton) + '%', `${conf}/${ton}팀`)}
      ${cell('주민 소음 신고', `${nz}`, '건, 이번 주')}
      ${cell('다음 주 테이블', `${tab}→${nt}`, nt - tab ? (nt > tab ? `+${nt - tab}` : `−${tab - nt}`) : '변동 없음')}
    </dl></section>`;
}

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

// ---------- 활기 추이: 큰 선 그래프, 끝에 이름 ----------
function trend(t, sel) {
  const C = colOf(t), W = 640, H = 220, L = 40, R = 132, T = 10, B = 24, pts = t.alleys[0]?.act_line || [], n = pts.length, rg = actRange(t);
  const X = (i) => L + (n <= 1 ? 0 : (i / (n - 1)) * (W - L - R)), Y = (v) => T + (1 - (v - rg[0]) / (rg[1] - rg[0] || 1)) * (H - T - B);
  const ticks = [rg[0], (rg[0] + rg[1]) / 2, rg[1]];
  // 끝 이름표가 겹치지 않게 14px 씩 벌린다
  const ends = t.alleys.map((a) => ({ a, y: Y(a.act_line?.at(-1)?.act ?? 0) })).sort((p, q) => p.y - q.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
  return `<section class="cy-sec"><h2>활기 추이 <small>30분마다</small></h2>
    <svg class="cy-line" viewBox="0 0 ${W} ${H}" role="img" aria-label="활기 추이: ${t.alleys.map((a) => `${esc(a.name)} 지금 ${Math.round((a.act || 0) * 100)}`).join(', ')}">
    ${ticks.map((f) => `<line x1="${L}" x2="${W - R}" y1="${Y(f)}" y2="${Y(f)}" stroke="rgba(226,232,245,.08)"/><text x="${L - 6}" y="${Y(f) + 4}" text-anchor="end" class="ax">${Math.round(f * 100)}</text>`).join('')}
    ${pts.map((p, i) => (kst(p.t).endsWith(':00') ? `<text x="${X(i)}" y="${H - 6}" text-anchor="middle" class="ax">${+kst(p.t).slice(0, 2)}시</text>` : '')).join('')}
    ${t.alleys.map((a) => { const v = a.act_line || [], dim = sel && sel !== 'all' && sel !== a.id; return `<g opacity="${dim ? 0.25 : 1}"><polyline fill="none" stroke="${C[a.id]}" stroke-width="2.5" stroke-linejoin="round" points="${v.map((p, k) => `${X(k).toFixed(1)},${Y(p.act).toFixed(1)}`).join(' ')}"/>${v.map((p, k) => `<circle cx="${X(k).toFixed(1)}" cy="${Y(p.act).toFixed(1)}" r="2.6" fill="${C[a.id]}"/>`).join('')}${v.map((p, k) => `<circle cx="${X(k).toFixed(1)}" cy="${Y(p.act).toFixed(1)}" r="7" fill="transparent"><title>${esc(short(a.name))} ${kst(p.t)} 활기 ${Math.round(p.act * 100)}</title></circle>`).join('')}${v.length ? `<circle cx="${X(v.length - 1)}" cy="${Y(v.at(-1).act)}" r="4" fill="${C[a.id]}" stroke="#1A2234" stroke-width="2"/>` : ''}</g>`; }).join('')}
    ${ends.map(({ a, y }) => `<text x="${W - R + 10}" y="${y + 4}" class="lb">${esc(short(a.name))} <tspan class="num">${Math.round((a.act || 0) * 100)}</tspan></text>`).join('')}
    </svg></section>`;
}

// ---------- 오늘 밤 10분 단위 QR, 야장별로 쌓기 ----------
function bins(t, sel) {
  const C = colOf(t), mx = Math.max(1, ...t.bins.map((b) => t.alleys.reduce((s, a) => s + (b.n[a.id] || 0), 0)));
  const tot = t.alleys.reduce((s, a) => s + a.tonight, 0);
  return `<section class="cy-sec"><h2>테이블 QR <small>${t.bin_min}분 단위, 합계 ${tot}팀</small></h2>
    <div class="cy-bins" role="img" aria-label="${t.bin_min}분 단위 테이블 QR, 합계 ${tot}팀">${t.bins.map((b) => { const s = t.alleys.reduce((x, a) => x + (b.n[a.id] || 0), 0);
      return `<span class="c" title="${kst(b.t)} ${s}팀">${t.alleys.map((a) => { const v = b.n[a.id] || 0; return v ? `<i style="height:${(v / mx) * 100}%;background:${C[a.id]};opacity:${sel && sel !== 'all' && sel !== a.id ? 0.25 : 1}"></i>` : ''; }).join('')}${kst(b.t).endsWith(':00') && +kst(b.t).slice(0, 2) % 2 === 0 ? `<em class="num">${+kst(b.t).slice(0, 2)}시</em>` : ''}</span>`; }).join('')}</div>
    <p class="cy-leg">${t.alleys.map((a) => `<span><i style="background:${C[a.id]}"></i>${esc(short(a.name))}</span>`).join('')}</p></section>`;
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
// 지금 활기를 세 자료의 몫으로. 없는 자료는 빼고 나머지 비중으로 나눈다 (서버 actOf 와 같다)
const SRC = [['qr', '테이블 QR', '#F3E3C3'], ['city', '서울시 혼잡도', '#5b95e0'], ['sdot', 'S-DoT 소음', '#9AA5BC']];
function mix(t, sel) {
  return `<section class="cy-sec"><h2>활기는 어디서 <small>지금 값을 세 자료의 몫으로</small></h2>
    <table class="cy-mini"><thead><tr><th class="l">야장</th>${SRC.map(([k]) => `<th>${{ qr: '테이블 QR', city: '혼잡도', sdot: '소음' }[k]} <small>${Math.round(t.weights[k] * 100)}%</small></th>`).join('')}<th>활기</th></tr></thead><tbody>${t.alleys.map((a) => { const src = a.src || {}, ks = SRC.filter(([k]) => src[k] != null), Wt = ks.reduce((s, [k]) => s + t.weights[k], 0) || 1;
      return `<tr class="${sel && sel !== 'all' && sel !== a.id ? 'dim' : ''}"><td class="l">${esc(short(a.name))}</td>${SRC.map(([k]) => `<td class="num">${src[k] == null ? '–' : Math.round(((t.weights[k] * Math.max(0, Math.min(1, src[k]))) / Wt) * 100)}</td>`).join('')}<td class="num"><b>${Math.round((a.act || 0) * 100)}</b></td></tr>`; }).join('')}</tbody></table>
    <p class="cy-note">세 몫을 더하면 활기</p></section>`;
}

// ---------- 관제탑 (12/19 04시 은수 "관제탑은 이 버전이 훨 낫다": 영훈 테마 시안 7번 배치) ----------
// 왼쪽 메뉴(관제, 참여 승인, 다음 주 배정) + 위 야장 고르기 + 작은 지도 + 숫자 카드 넷 + 추천 순위·활기 + 골목 유형 + 10분 QR
// 시안과 다른 점: 주민 카드는 소음 신고(조용해요 없앰), 유형 이름은 지금 이름, 공공데이터는 맨 아래 한 줄
const TKEYS = Object.keys(TCOL);
const nick = (n) => String(n).replace(/ 야장$/, '').replace(/^성수동/, '').replace(/상점가$/, '');
const LET = (k) => k.split('-').map((x) => ({ loud: 'L', quiet: 'Q', group: 'G', solo: 'S', local: 'R', tourist: 'T' })[x]).join('');
const av = (ty, n = 30) => ty ? `<span class="tq-av" style="width:${n}px;height:${n}px;--t:${TCOL[ty]}"><img src="${charSrc(ty)}" alt="" onerror="this.remove()"></span>` : `<span class="tq-av none" style="width:${n}px;height:${n}px">?</span>`;
const SEATP = { free: ['ok', '자리 여유'], some: ['soon', '자리 임박'], few: ['soon', '자리 임박'], full: ['full', '만석'] };
const pill = (a) => { const [c, l] = SEATP[a.seat] || SEATP.free; return `<span class="tq-pill ${c}"><i></i>${l}${a.seat === 'full' ? '' : ` ${a.free ?? ''}`}</span>`; };
// 짧은 막대 (최대 120px, 화면 끝까지 뻗지 않는다)
const hb = (rows) => `<div class="tq-hb">${rows.map(([l, f, v, c, vc]) => `<div><span>${l}</span><span class="tq-bar"><u style="width:${Math.round(Math.max(0, Math.min(1, f)) * 100)}%;${c ? `background:${c}` : ''}"></u></span><b class="num"${vc ? ` style="color:${vc}"` : ''}>${v}</b></div>`).join('')}</div>`;

// 작은 지도: 실제 지도가 아니라 야장 세 곳의 실제 위도·경도 위치를 그대로 옮긴 개략도
function miniMap(t, sel) {
  const W = 380, H = 300, A = t.alleys.filter((a) => a.lat && a.lng), rk = Object.fromEntries(t.rank.map((r) => [r.id, r.rank]));
  if (!A.length) return '';
  const la = A.map((a) => a.lat), ln = A.map((a) => a.lng), pad = 0.0016;
  const x0 = Math.min(...ln) - pad, x1 = Math.max(...ln) + pad, y0 = Math.min(...la) - pad * 0.8, y1 = Math.max(...la) + pad * 0.8;
  const X = (v) => 30 + ((v - x0) / (x1 - x0)) * (W - 60), Y = (v) => 24 + (1 - (v - y0) / (y1 - y0)) * (H - 90);
  let o = `<svg viewBox="0 0 ${W} ${H}" class="tq-map" role="img" aria-label="야장 세 곳 위치와 지금 앉은 테이블"><defs><radialGradient id="tqgl"><stop offset="0" stop-color="#FFF6E0"/><stop offset=".3" stop-color="#F3E3BC" stop-opacity=".7"/><stop offset=".6" stop-color="#E8D6AE" stop-opacity=".2"/><stop offset="1" stop-color="#E8D6AE" stop-opacity="0"/></radialGradient></defs><rect width="${W}" height="${H}" rx="12" fill="#151C2E"/>`;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) o += `<rect x="${i * 78 + 10}" y="${j * 76 + 10}" width="58" height="56" rx="7" fill="#1A2235" opacity="${0.5 + ((i * 7 + j * 3) % 4) * 0.1}"/>`;
  o += `<path d="M0 ${H * 0.93} Q ${W / 2} ${H * 0.86} ${W} ${H * 0.95} L ${W} ${H} L 0 ${H}Z" fill="#14304A" opacity=".8"/><text x="10" y="${H - 6}" class="tq-mt" fill="#4F6E8E">한강</text>`;
  let lab = '';
  for (const a of A) {
    const x = X(a.lng), y = Y(a.lat), act = a.act || 0, R = 34 + act * 40, ty = a.char?.type, dim = sel && sel !== 'all' && sel !== a.id;
    o += `<g opacity="${dim ? 0.3 : 1}"><circle cx="${x}" cy="${y}" r="${R}" fill="url(#tqgl)" opacity="${(0.3 + act * 0.7).toFixed(2)}"/>`;
    for (let k = 0; k < a.tables; k++) { const g = (k / a.tables) * Math.PI * 2 - Math.PI / 2, cx = x + Math.cos(g) * 27, cy = y + Math.sin(g) * 27; o += k < a.occupied ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="2.8" fill="#FFF3D6"/>` : `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="2.5" fill="#151C2E" stroke="#E8D6AE" stroke-width="1.2"/>`; }
    o += ty ? `<circle cx="${x}" cy="${y}" r="18" fill="${TCOL[ty]}"/><clipPath id="tqc${a.id}"><circle cx="${x}" cy="${y}" r="18"/></clipPath><image clip-path="url(#tqc${a.id})" href="${charSrc(ty)}" x="${x - 21}" y="${y - 19}" width="42" height="42"/>` : `<circle cx="${x}" cy="${y}" r="5" fill="#FFF6E0"/>`;
    o += '</g>';
    lab += `<div class="tq-ml${dim ? ' dim' : ''}" style="left:${((x / W) * 100).toFixed(1)}%;top:${(((y + 34) / H) * 100).toFixed(1)}%"><b><span class="rk">${rk[a.id] ?? ''}</span>${esc(short(a.name))}</b>${pill(a)}</div>`;
  }
  return `<div class="tq-mapw">${o}</svg>${lab}</div>`;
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
  return `<div class="tq-rank">${t.rank.map((r) => { const a = by[r.id], mv = r.base - r.rank; return `<div data-cy="${esc(a.id)}" class="${sel === a.id ? 'on' : sel && sel !== 'all' ? 'dim' : ''}"><b class="num">${r.rank}</b>${mv > 0 ? `<span class="cy-up">▲${mv}</span>` : mv < 0 ? `<span class="cy-dn">▼${-mv}</span>` : '<span class="cy-eq">–</span>'}${av(a.char?.type)}<span class="nm">${esc(a.name)}${a.demo ? ' <em>시연</em>' : ''}</span>${pill(a)}</div>`; }).join('')}</div>`;
}
// 활기 선: 굵고 짧게 (선 3px, 끝점 이름)
function actChart(t, sel) {
  const C = colOf(t), W = 380, H = 150, L = 26, R = 8, T = 8, B = 20, pts = t.alleys[0]?.act_line || [], n = pts.length, rg = actRange(t);
  const X = (i) => L + (n <= 1 ? 0 : (i / (n - 1)) * (W - L - R)), Y = (v) => T + (1 - (v - rg[0]) / (rg[1] - rg[0] || 1)) * (H - T - B);
  return `<svg class="tq-line" viewBox="0 0 ${W} ${H}" role="img" aria-label="활기 추이">
    ${[rg[0], rg[1]].map((f) => `<line x1="${L}" x2="${W - R}" y1="${Y(f)}" y2="${Y(f)}" stroke="rgba(226,232,245,.08)"/><text x="${L - 5}" y="${Y(f) + 4}" text-anchor="end" class="ax">${Math.round(f * 100)}</text>`).join('')}
    ${pts.map((p, i) => (kst(p.t).endsWith(':00') && +kst(p.t).slice(0, 2) % 2 === 0 ? `<text x="${X(i)}" y="${H - 4}" text-anchor="middle" class="ax">${+kst(p.t).slice(0, 2)}시</text>` : '')).join('')}
    ${t.alleys.map((a) => { const v = a.act_line || [], dim = sel && sel !== 'all' && sel !== a.id; return `<g opacity="${dim ? 0.25 : 1}"><polyline fill="none" stroke="${C[a.id]}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${v.map((p, k) => `${X(k).toFixed(1)},${Y(p.act).toFixed(1)}`).join(' ')}"/>${v.length ? `<circle cx="${X(v.length - 1)}" cy="${Y(v.at(-1).act)}" r="4.5" fill="${C[a.id]}" stroke="#1A2235" stroke-width="2"/>` : ''}${v.map((p, k) => `<circle cx="${X(k).toFixed(1)}" cy="${Y(p.act).toFixed(1)}" r="7" fill="transparent"><title>${esc(short(a.name))} ${kst(p.t)} 활기 ${Math.round(p.act * 100)}</title></circle>`).join('')}</g>`; }).join('')}
  </svg><p class="cy-leg">${t.alleys.map((a) => `<span><i style="background:${C[a.id]}"></i>${esc(short(a.name))} <b class="num">${Math.round((a.act || 0) * 100)}</b></span>`).join('')}</p>`;
}
function chars(t) {
  const on = new Set(t.alleys.map((a) => a.char?.type).filter(Boolean));
  return `<div class="tq-chr">${t.alleys.map((a) => { const c = a.char || {}, x = c.axes, ty = c.type; return `<div>${av(ty, 34)}<div><p><span>${esc(short(a.name))} ${ty ? `<b style="color:${TCOL[ty]}">${LET(ty)} ${esc(typeName(ty, 'ko'))}</b>` : '<span class="mute">유형 전</span>'}</span><small class="num">평가 ${c.an ?? 0}</small></p>${x ? `<small class="num">시끌 ${Math.round(x.s * 100)}% · 단체 ${Math.round(x.c * 100)}% · ${x.g >= 0.5 ? `로컬 ${Math.round(x.g * 100)}` : `관광 ${Math.round((1 - x.g) * 100)}`}%</small>` : `<small>평가 ${t.char_min}건부터</small>`}</div></div>`; }).join('')}</div>
    <h3 class="tq-st">8가지 유형 <small>L·Q × G·S × R·T</small></h3>
    <div class="tq-g8">${TKEYS.map((k) => `<div class="${on.has(k) ? '' : 'off'}">${av(k, 44)}<b style="color:${TCOL[k]}">${LET(k)}</b><small>${esc(typeName(k, 'ko'))}</small></div>`).join('')}</div>`;
}
function qrBars(t, sel) {
  const C = colOf(t), mx = Math.max(1, ...t.bins.map((b) => t.alleys.reduce((s, a) => s + (b.n[a.id] || 0), 0))), tot = t.alleys.reduce((s, a) => s + a.tonight, 0);
  return { tot, html: `<div class="cy-bins tq-bins" role="img" aria-label="${t.bin_min}분 단위 테이블 QR, 합계 ${tot}팀">${t.bins.map((b) => { const s = t.alleys.reduce((x, a) => x + (b.n[a.id] || 0), 0);
      return `<span class="c" title="${kst(b.t)} ${s}팀">${t.alleys.map((a) => { const v = b.n[a.id] || 0; return v ? `<i style="height:${(v / mx) * 100}%;background:${C[a.id]};opacity:${sel && sel !== 'all' && sel !== a.id ? 0.25 : 1}"></i>` : ''; }).join('')}${kst(b.t).endsWith(':00') && +kst(b.t).slice(0, 2) % 2 === 0 ? `<em class="num">${+kst(b.t).slice(0, 2)}시</em>` : ''}</span>`; }).join('')}</div>
    <p class="cy-leg">${t.alleys.map((a) => `<span><i style="background:${C[a.id]}"></i>${esc(short(a.name))}</span>`).join('')}</p>` };
}
// 공공데이터 한 줄: 혼잡도 지금 값, S-DoT 동별 평균, 혼잡 비율
function publicLine(t, d, live) {
  const parts = [];
  for (const place of ['성수카페거리', '인사동']) { const last = live[place]?.rows?.at(-1); if (last) parts.push(`혼잡도 ${esc(place)} <b>${esc(CONG_EN[last.congest] || last.congest)}</b>${last.ppl_min ? ` ${(last.ppl_min / 10000).toFixed(1)}~${(last.ppl_max / 10000).toFixed(1)}만 명` : ''} <small>${kst(last.at)}</small>`); }
  const seen = new Set(); for (const a of d?.alleys || []) if (a.neighbor?.sdot && !seen.has(a.dong) && seen.add(a.dong)) parts.push(`S-DoT ${esc(a.dong)} <b>${a.neighbor.sdot.mean}dB</b>`);
  const sp = d?.spill, R = d?.rules?.spill; if (sp && R && sp.rate != null) parts.push(`${R.hours[0]}~${R.hours[1] + 1}시 약간 붐빔 이상 <b>${Math.round(sp.rate * 100)}%</b>`);
  return parts.length ? `<p class="tq-pub num"><span class="k">공공데이터</span>${parts.join('<i>·</i>')}</p>` : '';
}
export function towerHtml({ t, d, live = {}, sel = 'all' }) {
  if (!t) return '<p class="cy-note">불러오는 중</p>';
  const q = qrBars(t, sel);
  return `<div class="tq">
    <div class="tq-top"><div class="tq-c tq-mapc">${miniMap(t, sel)}</div>${cards(t, sel)}</div>
    <div class="tq-bot">
      <section class="tq-c"><h2>손님 앱 추천 순위 <small>손님 화면 그대로</small></h2>${rankList(t, sel)}<p class="cy-note">▲▼ 사장님 잔여석 입력으로 바뀐 자리</p>
        <h2 class="tq-h2b">활기 <small>QR + 혼잡도 + S-DoT, 30분마다</small></h2>${actChart(t, sel)}</section>
      <section class="tq-c"><h2>골목 캐릭터 <small>손님 평가 세 축</small></h2>${chars(t)}</section>
      <section class="tq-c"><h2>10분마다 QR 앉기 <small>오늘 밤 합계 <b class="num">${q.tot}</b>팀</small></h2>${q.html}</section>
    </div>
    ${publicLine(t, d, live)}
  </div>`;
}
// 다음 주 배정 메뉴: 야장 비교표(점수 세 몫)와 공공데이터 자세히
export function planHtml({ t, d, live = {}, sel = 'all' }) {
  if (!t) return '<p class="cy-note">불러오는 중</p>';
  return `<div class="cy">${table(t, sel)}<h2 class="cy-part">공공데이터</h2><div class="cy-three"><div>${congestion(live, t.from)}${spillLine(d)}</div>${sdot(d)}${mix(t, sel)}</div></div>`;
}
export function cityHtml({ t, d, live = {}, sel = 'all' }) {
  if (!t) return '<p class="cy-note">불러오는 중</p>';
  return `<div class="cy">
    ${headline(t)}
    ${table(t, sel)}
    <div class="cy-two">${trend(t, sel)}${bins(t, sel)}</div>
    <h2 class="cy-part">공공데이터</h2>
    <div class="cy-three"><div>${congestion(live, t.from)}${spillLine(d)}</div>${sdot(d)}${mix(t, sel)}</div>
  </div>`;
}
