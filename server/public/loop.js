// 기록 → 점수 → 다음 주 배정. 가게, 주민, 성적표 화면이 같은 모양으로 보여 준다
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GRADE = { good: '우수', keep: '유지', low: '미달', hold: '판정 전' };
const f1 = (x) => (x == null ? '-' : Number(x).toFixed(1));
// 성적표 API의 골목 한 줄을 같은 모양으로 바꾼다
export const loopFrom = (a, R) => ({ name: a.name, tables: a.tables, close_at: a.close_at, sittings: a.guest.sittings, visits: a.guest.visits, quiet: a.neighbor.quiet, noisy: a.neighbor.noisy, members: a.members, trend: a.trend,
  rules: { good: R.grade.good, keep: R.grade.keep, tables: R.step.tables, minutes: R.step.minutes, quiet_ok: R.quiet_ok, w: R.weights } });
// 시간대별 기록 막대 그래프 (최근 12시간). 손님 쪽(QR, 가게 확인)과 주민 쪽(조용해요, 시끄러워요)을 한 시간 칸에 나란히
export function timelineHtml(tl, title = '시간대별 기록, 최근 12시간') {
  if (!tl || !tl.length) return '';
  const W = 420, H = 120, L = 6, B = 22, T = 10, cw = (W - L * 2) / tl.length, max = Math.max(1, ...tl.map((t) => Math.max(t.sit + t.visit, t.quiet + t.noisy)));
  const y = (v) => (H - B - T) * (v / max);
  const total = tl.reduce((s, t) => s + t.sit + t.visit + t.quiet + t.noisy, 0);
  const bars = tl.map((t, i) => {
    const x = L + i * cw, bw = Math.min(14, cw * 0.3), gx = x + cw / 2 - bw - 1.5, nx = x + cw / 2 + 1.5, base = H - B;
    const r = (xx, v0, v, c) => (v ? `<rect x="${xx.toFixed(1)}" y="${(base - y(v0 + v)).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1.5, y(v)).toFixed(1)}" rx="2" fill="${c}"/>` : '');
    return `<g><title>${t.h}시: 테이블 QR ${t.sit}, 가게 확인 ${t.visit}, 조용해요 ${t.quiet}, 시끄러워요 ${t.noisy}</title>${r(gx, 0, t.sit, '#FFD9A0')}${r(gx, t.sit, t.visit, '#FF9A3C')}${r(nx, 0, t.quiet, '#8FC9E8')}${r(nx, t.quiet, t.noisy, '#FF8C6E')}<text x="${(x + cw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${t.h}</text></g>`;
  }).join('');
  return `<figure class="tline"><figcaption>${esc(title)}<span class="lg"><i style="background:#FFD9A0"></i>테이블 QR<i style="background:#FF9A3C"></i>가게 확인<i style="background:#8FC9E8"></i>조용해요<i style="background:#FF8C6E"></i>시끄러워요</span></figcaption>
    ${total ? `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}"><line x1="${L}" y1="${H - B}" x2="${W - L}" y2="${H - B}" stroke="rgba(233,236,242,.18)"/><text x="${L}" y="${T + 2}" class="mx">최대 ${max}건</text>${bars}</svg>` : '<p class="empty">아직 기록이 없어요. 테이블 QR이나 주민 평가가 들어오면 시간대별로 쌓여요.</p>'}</figure>`;
}
export function loopHtml(l, { mark = '', delta = null } = {}) {
  if (!l) return '';
  const t = l.trend, R = l.rules, dT = t.tables - l.tables;
  const hl = (k) => (mark === k ? ' class="me"' : '');
  const score = t.no_members
    ? '<b>약속 가게가 생기면 점수가 나와요</b><span>약속 25점은 가게의 일곱 가지 약속에서 나와요</span>'
    : `<b class="num">${f1(t.score)}점${delta ? `<i class="dl ${delta > 0 ? 'up' : 'down'}">${delta > 0 ? '+' : ''}${delta.toFixed(1)}</i>` : ''}<i class="g ${t.grade}">${GRADE[t.grade]}</i></b><span class="num"><em${hl('guest')}>손님 ${f1(t.guest)}</em> + <em${hl('neighbor')}>이웃 ${f1(t.neighbor)}</em> + <em${hl('promise')}>약속 ${f1(t.promise)}</em></span>`;
  const next = t.no_members
    ? `<b class="num">테이블 ${l.tables}개, ${esc(l.close_at)} 마감 그대로</b>`
    : `<b class="num">테이블 ${l.tables} → <u class="${dT > 0 ? 'up' : dT < 0 ? 'down' : ''}">${t.tables}</u>개, 마감 ${esc(l.close_at)} → <u class="${dT > 0 ? 'up' : dT < 0 ? 'down' : ''}">${esc(t.close_at)}</u></b>`;
  const note = t.no_members ? '' : t.provisional ? `<span>지금 추세예요. 테이블 QR ${t.need}회가 더 쌓이면 주간 마감 때 그대로 적용돼요</span>` : '<span>주간 마감 때 그대로 적용돼요</span>';
  return `<div class="loopc"><section class="loop" aria-label="이번 주 기록이 다음 주 배정이 되는 과정">
    <div class="lp"><h3>이번 주 기록</h3><b class="num">테이블 QR ${l.sittings}회, 가게 확인 ${l.visits}건</b><span class="num"><em${hl('neighbor')}>조용해요 ${l.quiet}, 시끄러워요 ${l.noisy}</em></span></div>
    <div class="lp"><h3>점수</h3>${score}</div>
    <div class="lp"><h3>다음 주 배정</h3>${next}${note}</div>
    <p class="lrule num">${R.good}점 이상이면 테이블 +${R.tables}개와 마감 +${R.minutes}분, ${R.keep}점 미만이면 그만큼 줄어요. 손님 ${R.w.guest} + 이웃 ${R.w.neighbor} + 약속 ${R.w.promise}점.</p>
  </section></div>`;
}
