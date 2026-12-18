import { introOnce, openIntro, INTRO } from '/intro.js';
import { nightHtml, rateHtml, nextHtml, shopNumsHtml } from '/s/mine.js';
// 사장님 화면: /s/  (가게 번호와 PIN으로 들어온다). 12/19 서울시 관제판(/ops/)과 나눔
// 맨 위는 매일 누르는 것(잔여석, 손님 번호), 그 아래는 오늘 밤 우리 야장, 평가, 다음 주 테이블. 약속·메뉴는 접어 둔다
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ss = { get: (k) => { try { return sessionStorage.getItem('bt_' + k); } catch { return null; } }, set: (k, v) => { try { v == null ? sessionStorage.removeItem('bt_' + k) : sessionStorage.setItem('bt_' + k, v); } catch { /* */ } } };
const st = { open: {}, tower: null, shop: ss.get('shop'), pin: ss.get('pin'), demo: ss.get('demo') === '1', d: null, msg: '', ok: true, draft: {}, rm: null };
// 시연용 가상 가게(S99로 시작)는 PIN 없이 연다. ?demo=1은 밤숭이네, ?demo=가게 번호는 그 가게. 메뉴와 약속 바꾸기만 서버가 막는다
const demoQ = new URLSearchParams(location.search).get('demo'), DEMO_SHOP = /^S99\d{3}$/.test(demoQ) ? demoQ : 'S99901';
if (demoQ === '1' || demoQ === DEMO_SHOP) { st.shop = DEMO_SHOP; st.pin = null; st.demo = true; ss.set('shop', DEMO_SHOP); ss.set('pin', null); ss.set('demo', '1'); history.replaceState(null, '', location.pathname); }
const why = (err) => (st.demo && err.status === 401 ? '시연 가게에서는 메뉴와 약속을 바꿀 수 없어요.' : err.message);
async function api(p, body) {
  const r = await fetch(p, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-shop-pin': st.pin || '', ...(st.key ? { 'x-shop-key': st.key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || '오류 ' + r.status); e.status = r.status; throw e; }
  return j;
}
async function load() {
  try { st.d = await api(`/api/bshop/${st.shop}/home`); st.draft = Object.fromEntries(st.d.promises.map((p) => [p.k, p.v || 'no'])); }
  catch (e) { st.data = null; if (e.status === 401 || e.status === 429) { st.shop = st.pin = st.key = null; st.demo = false; ss.set('shop', null); ss.set('pin', null); ss.set('demo', null); st.msg = e.message; st.ok = false; } }
  render();
  if (st.d) { [st.data, st.tower] = await Promise.all([api(`/api/bshop/${st.shop}/data`).catch(() => null), api('/api/tower').catch(() => st.tower)]); render(); }
}
const QR_SHOP = /^S9990[1-5]$/;   // 넘김 QR 그림을 미리 만들어 둔 예시 가게 (tools/make_qr.py)
const fromUrl = (id) => `${location.origin}/?from=${id}`;
const won = (n) => (n == null ? '가격 없음' : Number(n).toLocaleString('ko-KR') + '원');
// 좌석 상태 원터치와 설비. 오래 그대로 두면 손님 화면에 "변동 확인 필요"로 보인다 (만석 60분, 나머지 3시간)
const SEATS = [['free', '여유'], ['some', '보통'], ['few', '임박'], ['full', '만석']];
const KINDS = [['open', '개방형', '지붕 없는 야외'], ['semi', '반차폐', '파라솔, 방풍막'], ['all', '전천후', '지붕, 커튼, 난방']];
const ago = (iso) => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 1 ? '방금' : m < 60 ? `${m}분 전` : `${Math.floor(m / 60)}시간 전`; };
function seats(x) {
  if (!x) return '';
  const cur = x.state === 'stale' ? null : x.state;
  return `<h3 class="kicker mn-k">지금 좌석 <span>${x.at ? `${ago(x.at)}에 바꿈` : '아직 안 정함'}</span></h3>
    <div class="seatbtns" role="group" aria-label="지금 좌석">${SEATS.map(([k, t]) => `<button type="button" data-seat="${k}" aria-pressed="${cur === k}">${t}</button>`).join('')}</div>
    ${x.state === 'stale' ? '<p class="msg no">손님 화면에 "변동 확인 필요"로 보이고 있어요. 지금 상태를 눌러 주세요.</p>' : '<p class="foot" style="margin-top:6px">만석은 60분, 나머지는 3시간 뒤 "변동 확인 필요"로 바뀌어요</p>'}`;
}
function kinds(x) {
  if (!x) return '';
  return `<p class="foot" style="margin-top:0">손님 화면에 날씨 걱정 없이 앉을 수 있는지로 나가요</p>
    <div class="seatbtns kinds" role="group" aria-label="좌석 설비">${KINDS.map(([k, t, sub]) => `<button type="button" data-kind="${k}" aria-pressed="${x.kind === k}">${t}<small>${sub}</small></button>`).join('')}</div>`;
}
// 홍보 신청과 요금제 (결제 없음, 단가는 서버 PLANS·PROMO 한 곳)
const price = (x) => x?.label || '';
const mmdd = (iso) => new Date(Date.parse(iso) + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
function promoTab(d) {
  const p = d.promo || {}, P = d.promoPrice || {};
  return `<div class="mn-pro">
      <p class="mn-pst"><span class="state ${p.on ? 'on' : 'off'}">${p.on ? `${mmdd(p.until)}까지 홍보 중` : '홍보 안 함'}</span><span class="num">${esc(price(P))}</span></p>
      <p class="foot" style="margin:6px 0 10px">${esc(P.sub || '')}.${P.days ? ` 한 번에 ${P.days}일씩이에요.` : ''}${P.rule ? `<br>${esc(P.rule)}` : ''}</p>
      ${p.ready === false ? '<p class="foot">홍보 기능을 준비하고 있어요</p>' : p.on ? '<button class="btn sm ghost" type="button" data-promo="off">홍보 그만하기</button>' : '<button class="btn sm" type="button" data-promo="on">홍보해 주세요</button>'}
    </div>
    <h3 class="kicker" style="margin-top:16px">요금제 <span class="mn-k-sub">지금: 기본</span></h3>
    <dl class="mn-plans">${Object.entries(d.plans || {}).map(([k, x]) => `<div class="${k === 'basic' ? 'cur' : ''}"><dt><b>${esc(x.ko)}</b><span class="num">${esc(price(x))}</span></dt><dd>${x.has.map(esc).join('<br>')}</dd></div>`).join('')}</dl>
    <p class="foot" style="margin-top:6px">서울시 공식 앱에 실리는 가게예요. 결제는 담당자 확인 뒤 따로 안내해요</p>`;
}
function render() {
  if (st.shop && !st.d && (st.demo || st.key)) { $('#main').innerHTML = '<p class="kicker"><b>밤테이블</b> 가게</p><p role="status">가게 관리 화면을 여는 중</p>'; return; }
  if (!st.shop || !st.d) {
    $('#main').innerHTML = `<p class="kicker"><b>밤테이블</b> 가게</p><h1>가게 확인</h1>
      <p>테이블 QR을 거쳐 온 손님의 번호를 확인하고, 약속과 메뉴를 관리해요.</p>
      <h2 class="kicker">시연 가게는 누르면 바로 열려요</h2>
      ${(st.pick || []).map((g) => `<p class="foot" style="margin:10px 0 6px">${esc(g.name)}</p><p style="display:flex;flex-wrap:wrap;gap:8px;margin:0">${g.shops.map((s) => `<a class="btn sm ghost" style="display:inline-flex;align-items:center;text-decoration:none" href="/s/?demo=${esc(s.id)}">${esc(s.name)}</a>`).join('')}</p>`).join('') || '<p><a class="btn" href="/s/?demo=1">밤숭이네</a></p>'}
      <p style="margin-top:22px">실제 참여 가게는 팀에게 받은 가게 번호와 비밀번호로 들어와요.</p>
      <form class="field" id="login"><input name="shopid" placeholder="가게 번호 (S와 숫자 5개)" autocomplete="off" aria-label="가게 번호, S와 숫자 5개"><input name="pin" type="password" inputmode="numeric" placeholder="비밀번호 (숫자)" autocomplete="off" aria-label="비밀번호, 숫자"><button class="btn ghost">들어가기</button></form>
      ${st.msg ? `<p class="msg no">${esc(st.msg)}</p>` : ''}
      <p class="foot">아직 참여 가게가 아니라면 <a class="backlink" href="/s/apply/">참여 신청</a></p>
      <p class="foot"><a class="backlink" href="/">손님 지도로 돌아가기</a> <button type="button" class="xhelp" data-help>이 화면 안내</button></p>`;
    return;
  }
  const d = st.d, b = d.badge;
  const state = !b || b.state === 'left' ? ['약속 전', ''] : b.state === 'paused' ? ['배지 정지', 'paused'] : ['약속 가게', 'on'];
  const P = (side) => d.promises.filter((p) => p.side === side).map((p) => `<li><span>${esc(p.ko)}</span><span class="tg" role="group" aria-label="${esc(p.ko)}"><button type="button" data-p="${p.k}" data-v="yes" aria-pressed="${st.draft[p.k] === 'yes'}">지켜요</button><button type="button" data-p="${p.k}" data-v="no" aria-pressed="${st.draft[p.k] !== 'yes'}">아직</button></span></li>`).join('');
  const reps = d.reports.length ? d.reports.map((r) => `${esc(d.promises.find((p) => p.k === r.k)?.ko || r.k)} ${r.n}건`).join(', ') : '없음';
  const L = d.loop, T = L?.trend, tw = st.tower, ta = tw && d.alley ? tw.alleys.find((x) => x.id === d.alley.id) : null, tr = ta ? tw.rank.find((x) => x.id === ta.id) : null;
  const kept = d.promises.filter((p) => p.v === 'yes').length, dn = T ? T.tables - L.tables : 0;
  const msg = (w) => (st.msg && (st.where || 'top') === w ? `<p class="msg ${st.ok ? 'ok' : 'no'}">${esc(st.msg)}</p>` : '');
  // 현황은 한 줄로 작게. 자세한 숫자는 맨 아래 '자세히'에 접어 둔다
  const mini = `<dl class="mn-mini num">
      <div><dt>지금 활기</dt><dd><b>${ta ? Math.round((ta.act || 0) * 100) : '–'}</b></dd></div>
      <div><dt>남은 테이블</dt><dd><b>${ta ? ta.free : '–'}</b><small>/${ta ? ta.tables : '–'}</small></dd></div>
      <div><dt>다음 주</dt><dd>${T ? `${L.tables}→<b>${T.tables}</b>${dn ? `<span class="${dn > 0 ? 'mn-up' : 'mn-dn'}">${dn > 0 ? '▲' : '▼'}</span>` : ''}` : '–'}</dd></div>
      <div><dt>소음 신고</dt><dd>${L ? `<b>${L.noisy}</b><small>건</small>` : '–'}</dd></div>
    </dl>`;
  const TABS = [['menu', `메뉴 ${d.menu.length}`], ['pledge', `약속 ${kept}/${d.promises.length}`], ['full', '자리 없을 때'], ['kind', '좌석 설비'], ['promo', d.promo?.on ? '홍보 중' : '홍보와 요금']];
  const tab = st.tab || 'menu';
  const body = {
    menu: `<ul class="menu-ed">${d.menu.map((m) => `<li><span>${esc(m.name_ko)}<small>${esc(m.name_en || '영어 이름 없음')}${m.solo ? ', 1인분' : ''}${m.src ? ', ' + esc(m.src) : ''}</small></span><span class="num">${esc(won(m.price))} ${st.rm === m.id ? `<button class="x no" type="button" data-rmok="${m.id}">지울게요</button><button class="x" type="button" data-rmx>취소</button>` : `<button class="x" type="button" data-rm="${m.id}">지우기</button>`}</span></li>`).join('') || '<li><span class="foot" style="margin:0">아직 메뉴가 없어요</span></li>'}</ul>
      <form class="addm" id="addm"><input type="text" name="ko" placeholder="메뉴 이름" aria-label="메뉴 이름"><input type="text" name="en" placeholder="영어 이름" aria-label="영어 이름"><input name="price" inputmode="numeric" placeholder="가격 (원)" aria-label="가격"><label><input type="checkbox" name="solo"> 1인분</label><button class="btn">메뉴 올리기</button></form>
      <p class="foot" style="margin-top:6px">손님 테이블 화면에 영어 이름과 함께 나가요</p>`,
    pledge: `<p class="mn-pst"><span class="state ${state[1]}">${state[0]}</span><span>이번 주 손님 신고 ${reps}</span></p>
      <h3 class="kicker" style="margin-top:8px">손님과의 약속</h3><ul class="plist">${P('guest')}</ul>
      <h3 class="kicker" style="margin-top:10px">이웃과의 약속</h3><ul class="plist">${P('neighbor')}</ul>
      <p style="margin-top:10px"><button class="btn sm" type="button" id="save">약속 저장</button>${d.promises.some((p) => (p.v || 'no') !== st.draft[p.k]) ? ' <button class="btn sm ghost" type="button" id="revert">되돌리기</button>' : ''}</p>
      <p class="foot" style="margin-top:6px">일곱 가지 모두 지키면 약속 가게, 3주 연속 미달이면 배지 정지</p>`,
    full: `<p class="foot" style="margin-top:0">이 QR이나 주소를 보여 주면 가까운 골목 테이블이 먼저 나와요</p>
      ${QR_SHOP.test(d.shop.id) ? `<img class="fromqr" src="/qr/from-${esc(d.shop.id)}.svg" alt="골목 테이블로 안내하는 QR" width="144" height="144">` : ''}
      <p class="fromurl num">${esc(fromUrl(d.shop.id))}</p>
      <p><button class="btn sm ghost" type="button" id="copyfrom">${st.copied ? '복사했어요' : '주소 복사'}</button></p>`,
    kind: kinds(d.seats),
    promo: promoTab(d)
  }[tab];
  $('#main').innerHTML = `
    <header class="mn-hd"><p class="kicker"><b>밤테이블</b> 사장님${d.alley ? ', ' + esc(d.alley.name) : ''}</p><h1>${esc(d.shop.name)}</h1></header>
    ${st.key ? '<p class="foot" style="margin:0 0 6px">참여가 승인돼서 바로 들어왔어요. 메뉴와 약속을 여기서 정하면 돼요.</p>' : st.demo ? '<p class="foot" style="margin:0 0 6px">시연용 가상 가게라 비밀번호 없이 열려요. 메뉴와 약속은 바꿀 수 없어요. <a class="backlink" href="/demo/">시연 안내</a></p>' : ''}
    ${mini}
    <section class="sec mn-now">
      ${seats(d.seats)}
      <h3 class="kicker mn-k" style="margin-top:14px">손님 번호 확인 <span>테이블 QR 화면의 4자리</span></h3>
      <form class="codein" id="code"><input name="code" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="손님 번호"><button class="btn">확인</button></form>
      ${msg('top')}
      ${d.orders?.length ? `<h3 class="kicker mn-k" style="margin-top:14px">들어온 주문 ${d.orders.length}건 <span>번호를 확인하고, 계산은 자리에서</span></h3>
      <ul class="menu-ed">${d.orders.slice(0, 8).map((o) => `<li><span><b class="num">${esc(o.code)}</b>, ${esc(o.table_no)}번 테이블<small>${esc(o.items.map((x) => `${x.ko} ${x.n}`).join(', '))}</small></span><span class="num">${o.total != null ? esc(won(o.total)) : ''}<small>${esc(new Date(o.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' }))}</small></span></li>`).join('')}</ul>` : ''}
      ${d.neighbor && d.neighbor.noisy >= 3 ? `<p class="msg no">오늘 주민 소음 신고 ${d.neighbor.noisy}건. 22시 뒤 소리를 줄여 주세요.</p>` : ''}
    </section>
    <section class="sec mn-mg"><div class="mn-tabs" role="tablist" aria-label="가게 관리">${TABS.map(([k, t]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === tab}">${esc(t)}</button>`).join('')}</div>
      ${msg('manage')}
      <div class="mn-tb" role="tabpanel">${body}</div>
    </section>
    <details class="sec mn-more" data-keep="more"${st.open.more ? ' open' : ''}><summary>자세히 <span>오늘 밤 흐름, 평가, 다음 주 점수, 우리 가게 숫자</span></summary>
      ${nightHtml(ta, tr, tw?.alleys.length || 0)}
      ${L ? rateHtml({ char: ta?.char || L.rating, charMin: tw?.char_min ?? 3, mine: st.data?.mine && !st.data.mine.not_member ? st.data.mine : null, quiet: L.quiet, noisy: L.noisy, again: L.rating?.n ? L.rating.again : null }) : ''}
      ${T ? nextHtml({ tables: L.tables, next: T.tables, close: L.close_at, nextClose: T.close_at, parts: T, score: T.score, hold: T.provisional, need: T.need, rules: L.rules }) : ''}
      ${shopNumsHtml(st.data?.mine, d.today)}
    </details>
    <p class="foot"><button class="btn sm ghost" type="button" id="out">나가기</button> <a class="backlink" href="/">손님 지도 보기</a> <button type="button" class="xhelp" data-help>이 화면 안내</button></p>`;
}
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, fd = new FormData(f);
  if (f.getAttribute('id') === 'login') { st.shop = String(fd.get('shopid') || '').trim().toUpperCase(); st.pin = String(fd.get('pin') || '').trim(); ss.set('shop', st.shop); ss.set('pin', st.pin); st.msg = ''; return load(); }
  if (f.getAttribute('id') === 'code') {
    st.where = 'top';
    try { const r = await api('/api/confirm', { shop: st.shop, code: fd.get('code') }); st.ok = true; st.msg = r.again ? `${r.table}번 테이블 손님은 이미 확인했어요.` : `${r.table}번 테이블 손님 확인. 이 손님은 오늘 이 골목에서 ${r.shops_this_sitting}번째 가게를 이용했어요.`; }
    catch (err) { st.ok = false; st.msg = why(err); }
    return load();
  }
  if (f.getAttribute('id') === 'addm') { st.where = 'manage'; try { await api(`/api/bshop/${st.shop}/menu`, { ko: fd.get('ko'), en: fd.get('en'), price: fd.get('price'), solo: !!fd.get('solo') }); st.msg = ''; } catch (err) { st.ok = false; st.msg = why(err); } return load(); }
});
document.addEventListener('click', async (e) => {
  if (e.target.closest('[data-help]')) return openIntro('shop', INTRO.shop);
  const tb = e.target.closest('[data-tab]');
  if (tb) { st.tab = tb.dataset.tab; st.msg = ''; return render(); }
  const t = e.target.closest('[data-p]');
  if (t) { st.draft[t.dataset.p] = t.dataset.v; return render(); }
  const sb = e.target.closest('[data-seat],[data-kind]');
  if (sb) { st.where = sb.dataset.kind ? 'manage' : 'top'; try { await api(`/api/bshop/${st.shop}/seats`, sb.dataset.seat ? { state: sb.dataset.seat } : { kind: sb.dataset.kind }); st.ok = true; st.msg = ''; } catch (err) { st.ok = false; st.msg = why(err); } return load(); }
  if (e.target.id === 'save') { st.where = 'manage'; try { const r = await api(`/api/bshop/${st.shop}/pledge`, st.draft); st.ok = true; st.msg = r.member ? '일곱 가지 약속을 모두 지키는 약속 가게가 됐어요.' : '저장했어요. 일곱 가지를 모두 지켜야 손님 화면에 올라가요.'; } catch (err) { st.ok = false; st.msg = why(err); } return load(); }
  if (e.target.id === 'copyfrom') { try { await navigator.clipboard.writeText(fromUrl(st.d.shop.id)); st.copied = true; render(); setTimeout(() => { st.copied = false; if (st.d) render(); }, 2000); } catch { getSelection().selectAllChildren($('.fromurl')); } return; }
  if (e.target.id === 'revert') { st.draft = Object.fromEntries(st.d.promises.map((p) => [p.k, p.v || 'no'])); return render(); }
  const pb = e.target.closest('[data-promo]');
  if (pb) { st.where = 'manage'; try { await api(`/api/bshop/${st.shop}/promo`, { on: pb.dataset.promo === 'on' }); st.ok = true; st.msg = pb.dataset.promo === 'on' ? '홍보를 시작했어요. 손님 앱 목록과 지도에 "홍보"로 보여요.' : '홍보를 껐어요.'; } catch (err) { st.ok = false; st.msg = why(err); } return load(); }
  const rm = e.target.closest('[data-rm]');
  if (rm) { st.rm = rm.dataset.rm; return render(); }
  if (e.target.closest('[data-rmx]')) { st.rm = null; return render(); }
  const rmok = e.target.closest('[data-rmok]');
  if (rmok) { st.rm = null; st.where = 'manage'; try { await api(`/api/bshop/${st.shop}/menu`, { remove: rmok.dataset.rmok }); st.msg = ''; } catch (err) { st.ok = false; st.msg = why(err); } return load(); }
  if (e.target.id === 'out') { st.shop = st.pin = st.key = st.d = null; st.demo = false; ss.set('out', '1'); ss.set('shop', null); ss.set('pin', null); ss.set('demo', null); render(); loadPick(); }
});
document.addEventListener('toggle', (e) => { const k = e.target.dataset?.keep; if (k) st.open[k] = e.target.open; }, true);
// 첫 화면의 시연 가게 단추 (세 구역)
async function loadPick() {
  st.pick = (await Promise.all(['DEMO', 'A3110131', 'A3130070'].map((a) => api('/api/menu?alley=' + a).catch(() => null)))).filter(Boolean)
    .map((m) => ({ name: m.alley.name, shops: m.shops.filter((s) => /^S99\d{3}$/.test(s.id)).map((s) => ({ id: s.id, name: s.name })) })).filter((g) => g.shops.length);
  if (!st.d && !document.activeElement?.matches('input')) render();
}
// 참여 신청을 낸 기기: 승인됐으면 그 가게로 바로 들어간다 (/s/apply/가 남긴 신청 번호와 열쇠)
async function fromJoin() {
  const g = (k) => { try { return localStorage.getItem('bt_' + k); } catch { return null; } }, id = g('join');
  const mine = new URLSearchParams(location.search).has('mine');
  if (mine) { ss.set('out', null); history.replaceState(null, '', location.pathname); }
  if (!id || demoQ || (!mine && (st.shop || ss.get('out')))) return false;
  const m = await api('/api/join/' + encodeURIComponent(id)).catch(() => null);
  if (!m || !['approved', 'checked'].includes(m.status)) return false;
  st.shop = m.shop_id; st.pin = null; st.key = g('joinkey') ? `${id}.${g('joinkey')}` : null; st.demo = /^S99\d{3}$/.test(m.shop_id);
  return true;
}
fromJoin().then((ok) => { if (ok || (st.shop && (st.pin || st.demo))) { render(); load(); } else { render(); loadPick(); } });
introOnce('shop', INTRO.shop);
// 들어온 주문이 보이게 20초마다 가게 정보만 다시 받는다 (입력 중이면 쉬고, 화면이 꺼져 있으면 쉰다)
setInterval(async () => {
  if (!st.shop || !st.d || document.hidden || document.activeElement?.matches('input, textarea, select')) return;
  try { const d = await api(`/api/bshop/${st.shop}/home`); if (JSON.stringify(d.orders) !== JSON.stringify(st.d.orders)) { st.d = { ...st.d, orders: d.orders }; render(); } } catch { /* 다음에 */ }
}, 20000);
