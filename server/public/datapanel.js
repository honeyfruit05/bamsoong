// 골목 데이터판: 손님이 남긴 기록을 서울시 성적표와 같은 계산으로 보여 준다 (가게 참여 화면, 가입 가게 화면이 함께 쓴다)
// 공개 응답에는 가게 이름이 없다. 가입 가게에는 우리 가게 숫자(mine)가 더 온다
import { VIBE } from '/rate.js';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (x) => (x == null ? '기록 없음' : Math.round(x * 100) + '%');
const kst = (iso) => { const k = new Date(Date.parse(iso) + 9 * 3600e3).toISOString(); return `${+k.slice(5, 7)}/${+k.slice(8, 10)} ${k.slice(11, 16)}`; };
const LANG = { ko: '한국어', en: '영어', ja: '일본어', 'zh-CN': '중국어 간체', 'zh-TW': '중국어 번체' };
const GRADE = { good: '우수', keep: '유지', low: '미달', hold: '판정 보류' };

// 12시간 막대: 높이는 그 시간의 최댓값 기준. 숫자는 막대 위에
function bars(rows, key, label) {
  const max = Math.max(1, ...rows.map((r) => r[key]));
  return `<div class="dbars" role="img" aria-label="${esc(label)}: ${rows.map((r) => `${r.h}시 ${r[key]}`).join(', ')}">${rows.map((r) => `<span><i style="height:${Math.round((r[key] / max) * 100)}%"></i><b class="num">${r[key] || ''}</b><em class="num">${r.h}</em></span>`).join('')}</div>`;
}
export function dataHtml(d) {
  const g = d.guest, n = d.neighbor, r = d.rating, w = d.ways, sc = d.score;
  const langs = g.langs.length ? g.langs.map((l) => `${esc(LANG[l.lang] || l.lang)} ${l.n}`).join(', ') : '기록 없음';
  const tags = r && r.tags.length ? r.tags.map((t) => `${esc(VIBE.ko[t.k] || t.k)} ${t.n}`).join(', ') : '기록 없음';
  const next = sc.next.provisional ? `다음 주 테이블 ${sc.next.tables}개, 마감 ${esc(sc.next.close_at)} 예상 (판정까지 손님 ${sc.next.need}팀 더)` : `다음 주 테이블 ${sc.next.tables}개, 마감 ${esc(sc.next.close_at)}`;
  const parts = sc.parts.promise == null ? '약속 가게가 아직 없어 점수 계산 전' : `손님 ${sc.parts.guest} + 이웃 ${sc.parts.neighbor} + 약속 ${sc.parts.promise} = ${sc.trend}점 (${GRADE[sc.grade === 'hold' ? 'hold' : sc.grade]})`;
  return `<div class="dpanel">
    <p class="dhead"><b>${esc(d.alley.name)}</b> ${kst(d.since)}부터, ${kst(d.at)} 기준${d.demo ? ' <span class="dtag">대회장 시연 기록</span>' : ''}</p>
    <dl class="dkey num">
      <div><dt>앉은 손님</dt><dd>${g.sittings}팀</dd></div>
      <div><dt>가게 이용</dt><dd>${g.visits}번</dd></div>
      <div><dt>재방문 의향</dt><dd>${r && r.n ? pct(r.again) : '기록 없음'}</dd></div>
      <div><dt>이웃 조용해요</dt><dd>${n.quiet} : ${n.noisy}</dd></div>
    </dl>
    <h3>시간대별 앉은 손님 <small>최근 12시간</small></h3>
    ${bars(d.timeline, 'sit', '시간대별 앉은 손님')}
    <table class="dtab num"><tbody>
      <tr><th>들어온 길</th><td>직접 ${w.direct}, 넘김 ${w.from}, AI 안내 ${w.ask}, 체험 ${w.tour}</td></tr>
      <tr><th>손님 언어</th><td>${langs}</td></tr>
      <tr><th>외국어 손님</th><td>${pct(g.foreign)}</td></tr>
      <tr><th>여러 가게 이용</th><td>${pct(g.multi)}${g.stay_min != null ? `, 머문 시간 가운데값 ${g.stay_min}분` : ''}</td></tr>
      <tr><th>손님이 고른 분위기</th><td>${tags}</td></tr>
      <tr><th>가게별 이용</th><td>${d.shops.n ? `약속 가게 ${d.shops.n}곳, 많은 순 ${d.shops.visits.join(', ')}` : '약속 가게 없음'}</td></tr>
      <tr><th>골목 점수</th><td>${parts}</td></tr>
      <tr><th>배정</th><td>이번 주 테이블 ${d.alley.tables}개, 마감 ${esc(d.alley.close_at)}. ${next}</td></tr>
      ${d.weeks.length ? `<tr><th>지난 주들</th><td>${d.weeks.map((x) => `${esc(x.week)} ${x.score ?? '-'}점, ${x.tables}개`).join(' / ')}</td></tr>` : ''}
    </tbody></table>
  </div>`;
}
export function mineHtml(m) {
  if (!m) return '';
  if (m.not_member) return `<p class="foot">아직 약속 가게가 아니어서 우리 가게 숫자가 없어요. 넘긴 손님 ${m.sent}팀.</p>`;
  return `<div class="dpanel mine">
    <dl class="dkey num">
      <div><dt>우리 가게 이용</dt><dd>${m.visits}팀</dd></div>
      <div><dt>골목 안 몫</dt><dd>${pct(m.share)}</dd></div>
      <div><dt>골목 안 순위</dt><dd>${m.rank ? m.rank + '위' : '-'}</dd></div>
      <div><dt>외국어 손님</dt><dd>${pct(m.foreign)}</dd></div>
    </dl>
    <h3>시간대별 우리 가게 이용 <small>최근 12시간</small></h3>
    ${bars(m.hours, 'visit', '시간대별 우리 가게 이용')}
    <table class="dtab num"><tbody>
      <tr><th>손님 평가</th><td>좋았어요 ${m.good}, 아쉬워요 ${m.bad}</td></tr>
      <tr><th>약속</th><td>${m.kept}/${m.of} 지킴, 이번 주 신고 ${m.reports}건</td></tr>
      <tr><th>넘긴 손님</th><td>${m.sent}팀이 우리 가게 넘김 주소로 골목 테이블에 앉았어요</td></tr>
    </tbody></table>
  </div>`;
}
