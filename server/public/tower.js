// 공급자 관제판: 서울시 담당자와 가입 사장님이 같은 화면을 본다 (/s/join/, /ops/)
// 데이터는 /api/tower 하나. 가게 이름과 PIN은 없고 골목 합계만 있다. 값이 없으면 0이나 – 로 두고 지어내지 않는다
import { TCOL, typeName, typeLetters } from '/rate.js';
import { charSrc } from '/char/char.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kst = (iso) => new Date(Date.parse(iso) + 9 * 3600e3).toISOString().slice(11, 16);
const COL = ['#FFD9A0', '#8FD9A8', '#C8B08A', '#9EC5FF'];
// 자리 단계는 손님 첫 화면과 같다: free 만 여유, some·few 는 임박
const SEAT0 = { free: ['여유', '#8FD9A8'], some: ['임박', '#FF9A3C'], few: ['임박', '#FF9A3C'], full: ['만석', '#8A847E'] };
const SEAT = new Proxy(SEAT0, { get: (o, k) => o[k] || o.free });
const SRC = [['qr', 'QR 앉기', '#FFD9A0'], ['city', '서울시 혼잡도', '#9EC5FF'], ['sdot', 'S-DoT 밤 소음', '#C8B08A']];
const short = (n) => n.replace(/ 야장$/, '');
const pc = (a, b) => (b ? Math.round((a / b) * 100) : null);

export function towerTabs(t, sel) {
  return `<div class="tw-tabs" role="group" aria-label="골목">${[['all', '성수 전체'], ...t.alleys.map((a) => [a.id, short(a.name) + (a.demo ? ' (예시)' : '')])]
    .map(([id, l]) => `<button type="button" data-tw="${esc(id)}" aria-pressed="${id === sel}">${esc(l)}</button>`).join('')}</div>`;
}

// 가로 막대 한 줄: 이름, 막대, 오른쪽 값
const bar = (label, frac, col, val, dim) => `<li class="${dim ? 'dim' : ''}"><span class="l">${esc(label)}</span><span class="b"><i style="width:${Math.max(0, Math.min(1, frac || 0)) * 100}%;background:${col}"></i></span><b class="num">${val}</b></li>`;

function big(title, value, unit, rows, note = '') {
  return `<section class="tw-big"><h3>${title}</h3><p class="v num"><b>${value}</b>${unit ? `<small>${unit}</small>` : ''}</p><ul class="tw-bars">${rows}</ul>${note ? `<p class="tw-note">${note}</p>` : ''}</section>`;
}

// 작은 지도: 위경도를 상자 안에 펴고, 빛 크기는 최근 90분 QR, 둘레 점은 테이블(찬 자리는 켜진 점)
function miniMap(t, sel) {
  const W = 420, H = 260, pad = 70, A = t.alleys;
  const xs = A.map((a) => a.lng), ys = A.map((a) => a.lat);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const px = (a) => pad + (x1 === x0 ? 0.5 : (a.lng - x0) / (x1 - x0)) * (W - 2 * pad), py = (a) => pad - 10 + (y1 === y0 ? 0.5 : (y1 - a.lat) / (y1 - y0)) * (H - 2 * pad);
  const mx = Math.max(1, ...A.map((a) => a.recent));
  return `<svg class="tw-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="성수 시범 골목 지도: ${A.map((a) => `${esc(a.name)} 빈 테이블 ${a.free}`).join(', ')}">
    <defs>${A.map((a, i) => `<radialGradient id="g${i}"><stop offset="0" stop-color="${COL[i % 4]}" stop-opacity=".55"/><stop offset="1" stop-color="${COL[i % 4]}" stop-opacity="0"/></radialGradient>`).join('')}</defs>
    ${A.map((a, i) => {
      const x = px(a), y = py(a), r = 34 + 30 * (a.recent / mx), dim = sel !== 'all' && sel !== a.id;
      const dots = Array.from({ length: a.tables }, (_, k) => { const th = (k / a.tables) * Math.PI * 2 - Math.PI / 2; return `<circle cx="${(x + Math.cos(th) * 15).toFixed(1)}" cy="${(y + Math.sin(th) * 15).toFixed(1)}" r="2.6" fill="${k < a.occupied ? '#FFE7C2' : 'none'}" stroke="#FFE7C2" stroke-width="${k < a.occupied ? 0 : 1}" opacity="${k < a.occupied ? 1 : 0.6}"/>`; }).join('');
      const [lab, col] = SEAT[a.seat];
      return `<g class="${dim ? 'dim' : ''}" data-tw="${esc(a.id)}"><circle cx="${x}" cy="${y}" r="${r.toFixed(0)}" fill="url(#g${i})"/>${dots}<circle cx="${x}" cy="${y}" r="3.2" fill="#FFF3DF"/>
        <text x="${x}" y="${y + 36}" text-anchor="middle" class="n">${esc(short(a.name))}${a.demo ? '(예시)' : ''}</text>
        <text x="${x}" y="${y + 52}" text-anchor="middle" class="s" fill="${col}">${lab}${a.seat === 'full' ? '' : ' ' + a.free + '석'}</text></g>`;
    }).join('')}</svg>`;
}

// 야장 캐릭터: 손님 세 축 평가(소리, 어울림, 손님)가 기준 수만큼 모이면 여덟 유형 중 하나가 붙는다
function chars(t, sel) {
  const AX = [['s', '시끌', '조용'], ['c', '여럿', '혼자'], ['g', '동네', '여행']];
  return `<ul class="tw-chars">${t.alleys.map((a) => { const c = a.char || {}, src = c.type ? charSrc(c.type) : null;
    return `<li class="${sel !== 'all' && sel !== a.id ? 'dim' : ''}">${src ? `<img src="${src}" alt="" width="56" height="56">` : '<span class="ph" aria-hidden="true">?</span>'}
      <div><b>${esc(short(a.name))}</b>${c.type ? `<span class="ty" style="color:${TCOL[c.type]}">${esc(typeName(c.type, 'ko'))} <small>${esc(typeLetters(c.type, 'ko'))}</small></span>` : `<span class="ty mute">평가 ${c.an ?? 0}/${t.char_min}, 모이면 유형이 붙어요</span>`}
      ${c.axes ? `<span class="ax num">${AX.map(([k, l, r]) => `<em>${l} <b>${Math.round((c.axes[k] ?? 0) * 100)}</b>:${100 - Math.round((c.axes[k] ?? 0) * 100)} ${r}</em>`).join('')}</span>` : ''}</div></li>`; }).join('')}</ul>`;
}
function rankList(t) {
  const by = Object.fromEntries(t.alleys.map((a) => [a.id, a]));
  return `<ol class="tw-rank">${t.rank.map((r) => { const a = by[r.id], mv = r.base - r.rank, [lab, col] = SEAT[r.seat];
    return `<li><b class="num">${r.rank}</b><em class="mv ${mv > 0 ? 'up' : mv < 0 ? 'dn' : ''}">${mv > 0 ? '▲' + mv : mv < 0 ? '▼' + -mv : '–'}</em>
      <span class="nm">${esc(short(a.name))}${a.demo ? ' (예시)' : ''}${a.char?.type ? `<small style="color:${TCOL[a.char.type]}">${esc(typeName(a.char.type, 'ko'))}</small>` : `<small class="mute">캐릭터 평가 ${a.char?.an ?? 0}/${t.char_min}</small>`}</span>
      <span class="pill" style="color:${col};border-color:${col}"><i style="background:${col}"></i>${lab}${r.seat === 'full' ? '' : ' ' + r.free}</span></li>`; }).join('')}</ol>`;
}

// 활기 흐름 (0~100): 손님 첫 화면과 같은 계산을 18시부터 30분마다
function lines(t, sel) {
  const W = 520, H = 170, L = 30, B = 22, pts = t.alleys[0]?.act_line || [];
  const n = pts.length, X = (i) => L + (n <= 1 ? (W - L) / 2 : (i / (n - 1)) * (W - L - 10)), Y = (v) => 8 + (1 - v) * (H - B - 8);
  return `<svg class="tw-line" viewBox="0 0 ${W} ${H}" role="img" aria-label="활기 흐름: ${t.alleys.map((a) => `${esc(a.name)} 지금 ${Math.round(a.act * 100)}`).join(', ')}">
    ${[0, 0.5, 1].map((f) => `<line x1="${L}" x2="${W}" y1="${Y(f)}" y2="${Y(f)}" stroke="rgba(255,255,255,.07)"/><text x="${L - 6}" y="${Y(f) + 4}" text-anchor="end" class="ax">${f * 100}</text>`).join('')}
    ${pts.map((p, i) => (kst(p.t).endsWith(':00') && (i % 2 === 0 || n < 8) ? `<text x="${X(i)}" y="${H - 5}" text-anchor="middle" class="ax">${+kst(p.t).slice(0, 2)}시</text>` : '')).join('')}
    ${t.alleys.map((a, i) => { const dim = sel !== 'all' && sel !== a.id, v = a.act_line || []; return `<g opacity="${dim ? 0.25 : 1}"><polyline fill="none" stroke="${COL[i % 4]}" stroke-width="2.4" points="${v.map((p, k) => `${X(k).toFixed(1)},${Y(p.act).toFixed(1)}`).join(' ')}"/>${v.length ? `<circle cx="${X(v.length - 1)}" cy="${Y(v.at(-1).act)}" r="4" fill="${COL[i % 4]}"/>` : ''}</g>`; }).join('')}
  </svg><p class="tw-leg">${t.alleys.map((a, i) => `<span><i style="background:${COL[i % 4]}"></i>${esc(short(a.name))}</span>`).join('')}</p>`;
}
// 지금 활기를 세 출처의 몫으로 쪼갠 막대. 없는 자료는 빼고 나머지 비중으로 나눈다 (actOf 와 같다)
function actParts(t, sel) {
  const rows = t.alleys.map((a) => {
    const src = a.src || {}, ks = SRC.filter(([k]) => src[k] != null), Wt = ks.reduce((s, [k]) => s + t.weights[k], 0) || 1;
    const seg = ks.map(([k, , c]) => `<i style="width:${((t.weights[k] * Math.max(0, Math.min(1, src[k]))) / Wt) * 100}%;background:${c}" title="${k}"></i>`).join('');
    return `<li class="${sel !== 'all' && sel !== a.id ? 'dim' : ''}"><span class="l">${esc(short(a.name))}</span><span class="b stk">${seg}</span><b class="num">${Math.round((a.act || 0) * 100)}</b></li>`;
  }).join('');
  const miss = SRC.filter(([k]) => t.alleys.every((a) => a.src?.[k] == null)).map(([, l]) => l);
  return `<ul class="tw-bars">${rows}</ul><p class="tw-leg">${SRC.map(([k, l, c]) => `<span><i style="background:${c}"></i>${l} ${t.weights[k]}</span>`).join('')}</p>${miss.length ? `<p class="tw-note">지금 기록 없음: ${miss.join(', ')} (있는 자료로 비중을 다시 나눔)</p>` : ''}`;
}

// 오늘 밤 10분 단위 QR 앉기, 골목별로 쌓은 막대
function qrBins(t, sel) {
  const mx = Math.max(1, ...t.bins.map((b) => t.alleys.reduce((s, a) => s + (b.n[a.id] || 0), 0)));
  return `<div class="tw-bins" role="img" aria-label="10분 단위 QR 앉기">${t.bins.map((b) => `<span class="c">${t.alleys.map((a, i) => { const v = b.n[a.id] || 0, dim = sel !== 'all' && sel !== a.id;
      return v ? `<i style="height:${(v / mx) * 100}%;background:${COL[i % 4]};opacity:${dim ? 0.25 : 1}" title="${esc(a.name)} ${kst(b.t)} ${v}팀"></i>` : ''; }).join('') || '<i class="z"></i>'}${kst(b.t).endsWith(':00') ? `<em class="num">${kst(b.t)}</em>` : ''}</span>`).join('')}</div>`;
}

export function towerHtml(t, sel = 'all') {
  const A = t.alleys, S = sel === 'all' ? A : A.filter((a) => a.id === sel), dim = (a) => sel !== 'all' && sel !== a.id;
  const sum = (k) => S.reduce((s, a) => s + (a[k] || 0), 0);
  const occ = sum('occupied'), tab = sum('tables'), ton = sum('tonight'), conf = sum('confirmed'), q = sum('quiet'), nz = sum('noisy'), nt = sum('next_tables');
  const tonightAll = A.reduce((s, a) => s + a.tonight, 0);
  return `<div class="tw">
    <div class="tw-left">
      <section class="tw-pn">${miniMap(t, sel)}</section>
      <section class="tw-pn"><h3>손님 앱 추천 순위 <small>지금 손님 화면 순서</small></h3>${rankList(t)}
        <p class="tw-note">▲▼ 잔여석 때문에 바뀐 자리. 활기 순, 만석은 맨 뒤</p></section>
      <section class="tw-pn"><h3>야장 캐릭터 <small>손님 세 축 평가로 자동</small></h3>${chars(t, sel)}</section>
    </div>
    <div class="tw-mid">
      ${big('손님 · 지금 앉은 테이블', occ, '/ ' + tab, A.map((a) => bar(short(a.name), a.tables ? a.occupied / a.tables : 0, '#FFD9A0', `${a.occupied}/${a.tables}`, dim(a))).join(''), `최근 ${t.recent_min}분 테이블 QR`)}
      ${big('가게 · 손님 번호 확인', pc(conf, ton) ?? '–', ton ? '%' : '', bar('확인', ton ? conf / ton : 0, '#8FD9A8', conf) + bar('못 받음', ton ? (ton - conf) / ton : 0, '#77706A', ton - conf), '오늘 밤 앉은 팀 기준')}
      ${big('주민 · 조용해요', pc(q, q + nz) ?? '–', q + nz ? '%' : '', bar('조용해요', q + nz ? q / (q + nz) : 0, '#8FD9A8', q) + bar('시끄러워요', q + nz ? nz / (q + nz) : 0, '#FF9A3C', nz), '이번 주 주민 QR')}
      ${big('서울시 · 다음 주 테이블', tab, `→ ${nt}`, A.map((a) => bar(short(a.name), a.tables ? Math.min(1, a.next_tables / Math.max(a.tables, a.next_tables)) : 0, '#FFD9A0', `${a.tables}→<span class="${a.next_tables > a.tables ? 'up' : a.next_tables < a.tables ? 'dn' : ''}">${a.next_tables}</span>`, dim(a))).join(''), A.some((a) => a.hold) ? '보류 골목은 지금 추세로 본 예상' : '')}
    </div>
    <div class="tw-right">
      <section class="tw-pn"><h3>활기 <small>18:00 부터, 손님 화면과 같은 계산</small></h3>${lines(t, sel)}
        <h3 class="sub3">지금 활기 <small>세 자료의 몫</small></h3>${actParts(t, sel)}</section>
      <section class="tw-pn"><h3>잔여석 <small>배정 − 최근 ${t.recent_min}분 QR, 사장님 자리 버튼 보정</small></h3>
        <ul class="tw-bars">${A.map((a) => `<li class="${dim(a) ? 'dim' : ''}"><span class="l">${esc(short(a.name))}</span><span class="b stk"><i style="width:${a.tables ? (a.occupied / a.tables) * 100 : 0}%;background:#FFD9A0"></i><i style="width:${a.tables ? (a.free / a.tables) * 100 : 0}%;background:${SEAT[a.seat][1]}"></i></span><b class="num">${a.free}</b></li>`).join('')}</ul></section>
      <section class="tw-pn"><h3>골목 점수 <small>손님 40 + 이웃 35 + 약속 25</small></h3>
        <ul class="tw-bars">${A.map((a) => `<li class="${dim(a) ? 'dim' : ''}"><span class="l">${esc(short(a.name))}</span><span class="b stk">${[['guest', '#FFD9A0'], ['neighbor', '#8FD9A8'], ['promise', '#C8B08A']].map(([k, c]) => `<i style="width:${a.parts[k] || 0}%;background:${c}"></i>`).join('')}</span><b class="num">${a.score == null ? '–' : Math.round(a.score)}${a.hold ? '<small>보류</small>' : ''}</b></li>`).join('')}</ul>
        <p class="tw-note">${t.rules.good}점 넘으면 다음 주 테이블 +${t.rules.step}, ${t.rules.keep}점 밑이면 −${t.rules.step}</p></section>
    </div>
    <section class="tw-pn tw-wide"><h3>오늘 밤 QR 앉기 <small>${t.bin_min}분 단위, 합계 <b class="num">${tonightAll}</b>팀</small></h3>${qrBins(t, sel)}</section>
  </div>`;
}
