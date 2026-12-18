// 서울시 담당자 관제판 (/ops/). 사장님 화면(/s/)과 나눈 뒤의 본판 (12/19)
// 읽는 순서: 맨 위 오늘 밤 요약 한 줄 → 야장 비교표(순위 ▲▼) → 활기 추이 → 공공데이터(혼잡도, S-DoT)
// 참고한 원칙: 영국 정부 분석직 대시보드 지침(요약은 위, 추세는 가운데, 세부는 아래, 같은 색은 같은 뜻),
//   ONS 대시보드 지침(가장 중요한 것을 맨 위에), IBCS(차이는 +/− 와 색, 표의 숫자는 오른쪽 정렬, 칸은 선 대신 여백)
// 값이 없으면 – 로 두고 지어내지 않는다. 가게 이름과 PIN은 이 화면에 없다
import { TCOL, typeName } from '/rate.js';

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
function spark(line, col, rg = [0, 1], w = 96, h = 26) {
  if (!line || line.length < 2) return '';
  const N = (v) => (v - rg[0]) / (rg[1] - rg[0] || 1);
  const X = (i) => 1 + (i / (line.length - 1)) * (w - 4), Y = (v) => 2 + (1 - N(v)) * (h - 4);
  const last = line.at(-1);
  return `<svg class="cy-spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><line x1="0" x2="${w}" y1="${Y(0.5)}" y2="${Y(0.5)}" stroke="rgba(226,232,245,.08)"/><polyline fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" points="${line.map((p, i) => `${X(i).toFixed(1)},${Y(p.act).toFixed(1)}`).join(' ')}"/><circle cx="${X(line.length - 1)}" cy="${Y(last.act)}" r="3" fill="${col}"/></svg>`;
}

// ---------- 맨 위: 오늘 밤 요약 한 줄 (큰 숫자는 하나) ----------
function headline(t) {
  const A = t.alleys, sum = (k) => A.reduce((s, a) => s + (a[k] || 0), 0);
  const occ = sum('occupied'), tab = sum('tables'), ton = sum('tonight'), conf = sum('confirmed'), q = sum('quiet'), nz = sum('noisy'), nt = sum('next_tables');
  const cell = (label, val, sub = '') => `<div><dt>${label}</dt><dd class="num">${val}${sub ? `<small>${sub}</small>` : ''}</dd></div>`;
  return `<section class="cy-head">
    <div class="cy-hero"><p class="cy-cap">오늘 밤 테이블 QR <small>${kst(t.from)}부터, 시범 야장 ${A.length}곳</small></p><p class="cy-big num"><b>${ton}</b><small>팀</small></p></div>
    <dl class="cy-kpi">
      ${cell('지금 앉은 테이블', `${occ}<i>/</i>${tab}`, `최근 ${t.recent_min}분`)}
      ${cell('가게 번호 확인', pc(conf, ton) == null ? '–' : pc(conf, ton) + '%', `${conf}/${ton}팀`)}
      ${cell('주민 조용해요', pc(q, q + nz) == null ? '–' : pc(q, q + nz) + '%', `${q}:${nz}`)}
      ${cell('다음 주 테이블', `${tab}→${nt}`, nt - tab ? (nt > tab ? `+${nt - tab}` : `−${tab - nt}`) : '변동 없음')}
    </dl></section>`;
}

// ---------- 야장 비교표: 손님 첫 화면 순서대로 ----------
function table(t, sel) {
  const rg = actRange(t), C = colOf(t), by = Object.fromEntries(t.alleys.map((a) => [a.id, a]));
  const rows = t.rank.map((r) => {
    const a = by[r.id], mv = r.base - r.rank, [sl, sc] = seatOf(a.seat), dn = a.next_tables - a.tables;
    const qn = a.quiet + a.noisy, ty = a.char?.type;
    const parts = [['guest', 40, '#F3E3C3'], ['neighbor', 35, '#7FB6F0'], ['promise', 25, '#9AA5BC']];
    return `<tr data-cy="${esc(a.id)}" class="${sel === a.id ? 'on' : sel && sel !== 'all' ? 'dim' : ''}">
      <td class="rk num">${r.rank}</td><td class="mv num">${mv > 0 ? `<span class="cy-up">▲${mv}</span>` : mv < 0 ? `<span class="cy-dn">▼${-mv}</span>` : '<span class="cy-eq">–</span>'}</td>
      <td class="nm"><i class="dot" style="background:${C[a.id]}"></i><b>${esc(short(a.name))}</b>${a.demo ? '<em>시연 기록</em>' : ''}${ty ? `<small style="color:${TCOL[ty]}">${esc(typeName(ty, 'ko'))}</small>` : `<small class="mute">평가 ${a.char?.an ?? 0}/${t.char_min}</small>`}</td>
      <td class="ac"><span class="acw"><span class="num"><b>${Math.round((a.act || 0) * 100)}</b></span>${spark(a.act_line, C[a.id], rg)}</span></td>
      <td class="num"><b>${a.occupied}</b><i>/</i>${a.tables}<span class="seat" style="--c:${sc}">${sl}</span></td>
      <td class="num">${a.tonight ? `<b>${pc(a.confirmed, a.tonight)}%</b><small>${a.confirmed}/${a.tonight}</small>` : '–'}</td>
      <td class="num">${qn ? `<b>${pc(a.quiet, qn)}%</b><small>${a.quiet}:${a.noisy}</small>` : '–'}</td>
      <td class="sc num"><span class="cy-stk" role="img" aria-label="손님 ${a.parts.guest ?? '–'}, 이웃 ${a.parts.neighbor ?? '–'}, 약속 ${a.parts.promise ?? '–'}">${parts.map(([k, , c]) => `<i style="width:${a.parts[k] || 0}%;background:${c}"></i>`).join('')}</span><b>${a.score == null ? '–' : Math.round(a.score)}</b>${a.hold ? '<small>보류</small>' : ''}</td>
      <td class="nx num">${a.tables}→<b>${a.next_tables}</b> ${delta(dn)}</td></tr>`;
  }).join('');
  return `<section class="cy-sec cy-tbl"><h2>야장 비교 <small>${kst(t.at)} 기준</small></h2>
    <div class="cy-scroll"><table class="cy-t">
      <thead><tr><th>순위</th><th>변동</th><th class="l">야장 · 유형</th><th>활기 <small>18시부터</small></th><th>앉은 테이블</th><th>번호 확인</th><th>조용해요</th><th>골목 점수</th><th>다음 주 테이블</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    <p class="cy-note">▲▼ 잔여석 반영 · 점수 <i style="background:#F3E3C3"></i>손님 40 <i style="background:#7FB6F0"></i>이웃 35 <i style="background:#9AA5BC"></i>약속 25</p></section>`;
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
      <div class="cy-strip" role="img" aria-label="${esc(place)} 오늘 밤 혼잡도 ${rows.length}건">${rows.map((r) => { const k = lv(r); return `<i style="background:${k < 0 ? 'rgba(226,232,245,.08)' : CCOL[k]}" title="${kst(r.at)} ${esc(CONG_EN[r.congest] || r.congest)}"></i>`; }).join('') || '<span class="mute">오늘 밤 기록 없음</span>'}</div></div>`;
  };
  return `<section class="cy-sec"><h2>실시간 혼잡도 <small>서울시 실시간 도시데이터, 5분 수집</small></h2>
    ${strip('성수카페거리')}${strip('인사동')}
    <p class="cy-leg">${CONG.map((c, i) => `<span><i style="background:${CCOL[i]}"></i>${c}</span>`).join('')}</p></section>`;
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
  const lo = 30, hi = 70, X = (v) => ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * 100;
  return `<section class="cy-sec"><h2>밤 소음 <small>S-DoT 동 단위, 22~01시 평균</small></h2>
    <ul class="cy-dots">${rows.map((a) => { const s = a.neighbor.sdot; return `<li><span class="l">${esc(a.dong)}</span><span class="tr"><i class="m50" style="left:${X(50)}%"></i><i class="pt" style="left:${X(s.mean)}%"></i></span><b class="num">${s.mean}dB</b><small class="num">50dB 넘은 시간 ${Math.round((s.over50 || 0) * 100)}%</small></li>`; }).join('')}</ul>
    <p class="cy-note num">눈금 ${lo}~${hi}dB, 세로선 50dB. 센서 ${rows.map((a) => `${esc(a.dong)} ${a.neighbor.sdot.sensors}개`).join(', ')}</p></section>`;
}
// 지금 활기를 세 자료의 몫으로. 없는 자료는 빼고 나머지 비중으로 나눈다 (서버 actOf 와 같다)
const SRC = [['qr', '테이블 QR', '#F3E3C3'], ['city', '서울시 혼잡도', '#5b95e0'], ['sdot', 'S-DoT 소음', '#9AA5BC']];
function mix(t, sel) {
  return `<section class="cy-sec"><h2>활기는 어디서 <small>지금 값을 세 자료의 몫으로</small></h2>
    <ul class="cy-bars">${t.alleys.map((a) => { const src = a.src || {}, ks = SRC.filter(([k]) => src[k] != null), Wt = ks.reduce((s, [k]) => s + t.weights[k], 0) || 1;
      return `<li class="${sel && sel !== 'all' && sel !== a.id ? 'dim' : ''}"><span class="l">${esc(short(a.name))}</span><span class="b">${ks.map(([k, l, c]) => `<i style="width:${((t.weights[k] * Math.max(0, Math.min(1, src[k]))) / Wt) * 100}%;background:${c}" title="${l}"></i>`).join('')}</span><b class="num">${Math.round((a.act || 0) * 100)}</b></li>`; }).join('')}</ul>
    <p class="cy-leg">${SRC.map(([k, l, c]) => `<span><i style="background:${c}"></i>${l} ${Math.round(t.weights[k] * 100)}%</span>`).join('')}</p></section>`;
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
