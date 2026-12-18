import { loopHtml } from '/loop.js';
import { introOnce, openIntro, INTRO } from '/intro.js';
import { dataHtml, mineHtml } from '/datapanel.js';
// 가게 확인 버튼 화면: /s/  (가게 번호와 PIN으로 들어온다)
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ss = { get: (k) => { try { return sessionStorage.getItem('bt_' + k); } catch { return null; } }, set: (k, v) => { try { v == null ? sessionStorage.removeItem('bt_' + k) : sessionStorage.setItem('bt_' + k, v); } catch { /* */ } } };
const st = { shop: ss.get('shop'), pin: ss.get('pin'), demo: ss.get('demo') === '1', d: null, msg: '', ok: true, draft: {}, rm: null };
// 시연 안내(/demo/)에서 오면 예시 가게(S99901)를 PIN 없이 연다. 서버도 이 가게의 첫 화면 보기와 손님 번호 확인만 PIN 없이 허락한다
const DEMO_SHOP = 'S99901';
if (new URLSearchParams(location.search).get('demo') === '1') { st.shop = DEMO_SHOP; st.pin = null; st.demo = true; ss.set('shop', DEMO_SHOP); ss.set('pin', null); ss.set('demo', '1'); history.replaceState(null, '', location.pathname); }
const why = (err) => (st.demo && err.status === 401 ? '예시 가게에서는 바꾼 것이 저장되지 않아요. 실제 가게는 가게 번호와 PIN으로 들어와요.' : err.message);
async function api(p, body) {
  const r = await fetch(p, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-shop-pin': st.pin || '' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || '오류 ' + r.status); e.status = r.status; throw e; }
  return j;
}
async function load() {
  try { st.d = await api(`/api/bshop/${st.shop}/home`); st.draft = Object.fromEntries(st.d.promises.map((p) => [p.k, p.v || 'no'])); }
  catch (e) { st.data = null; if (e.status === 401) { st.shop = st.pin = null; st.demo = false; ss.set('shop', null); ss.set('pin', null); ss.set('demo', null); st.msg = e.message; st.ok = false; } }
  render();
  if (st.d) { st.data = await api(`/api/bshop/${st.shop}/data`).catch(() => null); render(); }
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
  return `<section class="sec"><h2>지금 좌석 <small>${x.at ? `${ago(x.at)}에 바꿈` : '아직 안 정함'}</small></h2>
    <div class="seatbtns" role="group" aria-label="지금 좌석">${SEATS.map(([k, t]) => `<button type="button" data-seat="${k}" aria-pressed="${cur === k}">${t}</button>`).join('')}</div>
    ${x.state === 'stale' ? '<p class="msg no">손님 화면에 "변동 확인 필요"로 보이고 있어요. 지금 상태를 한 번 눌러 주세요.</p>' : '<p class="foot" style="margin-top:8px">만석은 60분, 나머지는 3시간 지나면 손님 화면에 "변동 확인 필요"로 바뀌어요.</p>'}
    <h3 class="kicker" style="margin-top:12px">좌석 설비</h3>
    <div class="seatbtns kinds" role="group" aria-label="좌석 설비">${KINDS.map(([k, t, sub]) => `<button type="button" data-kind="${k}" aria-pressed="${x.kind === k}">${t}<small>${sub}</small></button>`).join('')}</div>
  </section>`;
}
function render() {
  if (!st.shop || !st.d) {
    $('#main').innerHTML = `<p class="kicker"><b>밤테이블</b> 가게</p><h1>가게 확인</h1>
      <p>테이블 QR을 거쳐 온 손님의 번호를 확인하고, 약속과 메뉴를 관리해요.</p>
      <form class="field" id="login"><input name="shopid" placeholder="가게 번호 (예: S99901)" autocomplete="off" aria-label="가게 번호"><input name="pin" type="password" inputmode="numeric" placeholder="PIN" autocomplete="off" aria-label="PIN"><button class="btn">들어가기</button></form>
      ${st.msg ? `<p class="msg no">${esc(st.msg)}</p>` : ''}
      <p class="foot">아직 참여 가게가 아니라면 <a class="backlink" href="/s/apply/">참여 신청 (무료)</a></p>
      <p class="foot"><a class="backlink" href="/">손님 지도로 돌아가기</a> <button type="button" class="xhelp" data-help>이 화면 안내</button></p>`;
    return;
  }
  const d = st.d, b = d.badge;
  const state = !b || b.state === 'left' ? ['약속 전', ''] : b.state === 'paused' ? ['배지 정지', 'paused'] : ['약속 가게', 'on'];
  const P = (side) => d.promises.filter((p) => p.side === side).map((p) => `<li><span>${esc(p.ko)}</span><span class="tg" role="group" aria-label="${esc(p.ko)}"><button type="button" data-p="${p.k}" data-v="yes" aria-pressed="${st.draft[p.k] === 'yes'}">지켜요</button><button type="button" data-p="${p.k}" data-v="no" aria-pressed="${st.draft[p.k] !== 'yes'}">아직</button></span></li>`).join('');
  const reps = d.reports.length ? d.reports.map((r) => `${esc(d.promises.find((p) => p.k === r.k)?.ko || r.k)} ${r.n}건`).join(', ') : '없음';
  $('#main').innerHTML = `
    <p class="kicker"><b>밤테이블</b> 가게${d.alley ? ', ' + esc(d.alley.name) : ''}</p>
    <h1>${esc(d.shop.name)}</h1>
    ${st.demo ? '<p class="foot" style="margin-top:0">예시 가게로 둘러보는 중이에요. 손님 번호 확인만 해 볼 수 있고, 여기서 남는 기록은 시연 기록이에요. <a class="backlink" href="/demo/">시연 안내로</a></p>' : ''}
    <section class="sec"><h2>우리 가게 데이터 <small>가입 가게만 봐요</small></h2>
      ${st.data ? mineHtml(st.data.mine) : '<p class="foot">불러오는 중</p>'}
    </section>
    ${st.data ? `<section class="sec"><h2>우리 골목 데이터 <small>서울시 성적표와 같은 숫자</small></h2>${dataHtml(st.data)}</section>` : ''}
    <section class="sec"><h2>손님 번호 확인 <small>테이블 QR 화면의 4자리</small></h2>
      <form class="codein" id="code"><input name="code" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="손님 번호"><button class="btn">확인</button></form>
      ${st.msg ? `<p class="msg ${st.ok ? 'ok' : 'no'}">${esc(st.msg)}</p>` : ''}
    </section>
    ${seats(d.seats)}
    <section class="sec"><h2>자리가 없을 때 <small>손님에게 보여 주세요</small></h2>
      <p class="foot" style="margin-top:0">이 주소를 열면 우리 가게에서 가까운 골목 테이블이 먼저 나와요.${QR_SHOP.test(d.shop.id) ? ' QR을 찍어도 같은 곳이 열려요.' : ''}</p>
      ${QR_SHOP.test(d.shop.id) ? `<img class="fromqr" src="/qr/from-${esc(d.shop.id)}.svg" alt="골목 테이블로 안내하는 QR" width="164" height="164">` : ''}
      <p class="fromurl num">${esc(fromUrl(d.shop.id))}</p>
      <p><button class="btn sm ghost" type="button" id="copyfrom">${st.copied ? '복사했어요' : '주소 복사'}</button></p>
      <p class="foot">넘긴 실적은 다음 단계에서 배정 가점으로 쓸 계획이에요.</p>
    </section>
    <section class="sec"><h2>오늘 <small>전날 18시부터</small></h2>
      <dl class="stats num"><div><dt>QR 손님</dt><dd>${d.today.visits}명</dd></div><div><dt>그중 외국어 화면</dt><dd>${d.today.foreign}명</dd></div>
      ${d.neighbor ? `<div><dt>오늘 조용해요</dt><dd>${d.neighbor.quiet}</dd></div><div><dt>오늘 시끄러워요</dt><dd>${d.neighbor.noisy}</dd></div>` : ''}</dl>
      ${d.neighbor && d.neighbor.noisy >= 3 ? `<p class="msg no">오늘 시끄러워요가 ${d.neighbor.noisy}건 쌓였어요. 22시 이후 소리를 줄여 주세요.</p>` : ''}
    </section>
    ${d.loop ? `<section class="sec"><h2>우리 골목 이번 주 <small>${esc(d.loop.name)}</small></h2>
      ${loopHtml(d.loop, { mark: 'promise' })}
      <p class="foot" style="margin-top:6px">손님 번호를 확인할 때마다 손님 점수가, 약속을 지킬수록 약속 점수가 올라요. 테이블과 마감 30분이 곧 우리 골목 매출이에요.</p>
    </section>` : ''}
    <section class="sec"><h2>일곱 가지 약속 <span class="state ${state[1]}">${state[0]}</span></h2>
      <p class="foot" style="margin-top:0">일곱 가지를 모두 지키면 약속 가게가 되고, 손님 테이블 화면에 메뉴가 올라가요. 3주 연속 기준에 못 미치면 배지가 멈춰요. 이번 주 손님 신고: ${reps}</p>
      <h3 class="kicker" style="margin-top:12px">손님과의 약속</h3><ul class="plist">${P('guest')}</ul>
      <h3 class="kicker" style="margin-top:12px">이웃과의 약속</h3><ul class="plist">${P('neighbor')}</ul>
      <p style="margin-top:12px"><button class="btn sm" type="button" id="save">약속 저장</button>${d.promises.some((p) => (p.v || 'no') !== st.draft[p.k]) ? ' <button class="btn sm ghost" type="button" id="revert">바꾼 것 되돌리기</button>' : ''}</p>
    </section>
    <section class="sec"><h2>메뉴 <small>손님 화면에 영어로 나가요</small></h2>
      <ul class="menu-ed">${d.menu.map((m) => `<li><span>${esc(m.name_ko)}<small>${esc(m.name_en || '영어 이름 없음')}${m.solo ? ', 1인분' : ''}${m.src ? ', ' + esc(m.src) : ''}</small></span><span class="num">${esc(won(m.price))} ${st.rm === m.id ? `<button class="x no" type="button" data-rmok="${m.id}">지울게요</button><button class="x" type="button" data-rmx>취소</button>` : `<button class="x" type="button" data-rm="${m.id}">지우기</button>`}</span></li>`).join('') || '<li><span class="foot" style="margin:0">아직 메뉴가 없어요</span></li>'}</ul>
      <form class="addm" id="addm"><input type="text" name="ko" placeholder="메뉴 이름" aria-label="메뉴 이름"><input type="text" name="en" placeholder="영어 이름" aria-label="영어 이름"><input name="price" inputmode="numeric" placeholder="가격 (원)" aria-label="가격"><label><input type="checkbox" name="solo"> 1인분</label><button class="btn">메뉴 올리기</button></form>
    </section>
    <p class="foot"><button class="btn sm ghost" type="button" id="out">나가기</button> <a class="backlink" href="/">손님 지도 보기</a> <button type="button" class="xhelp" data-help>이 화면 안내</button></p>`;
}
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, fd = new FormData(f);
  if (f.getAttribute('id') === 'login') { st.shop = String(fd.get('shopid') || '').trim().toUpperCase(); st.pin = String(fd.get('pin') || '').trim(); ss.set('shop', st.shop); ss.set('pin', st.pin); st.msg = ''; return load(); }
  if (f.getAttribute('id') === 'code') {
    try { const r = await api('/api/confirm', { shop: st.shop, code: fd.get('code') }); st.ok = true; st.msg = r.again ? `${r.table}번 테이블 손님은 이미 확인했어요.` : `${r.table}번 테이블 손님 확인. 이 손님은 오늘 이 골목에서 ${r.shops_this_sitting}번째 가게를 이용했어요.`; }
    catch (err) { st.ok = false; st.msg = why(err); }
    return load();
  }
  if (f.getAttribute('id') === 'addm') { try { await api(`/api/bshop/${st.shop}/menu`, { ko: fd.get('ko'), en: fd.get('en'), price: fd.get('price'), solo: !!fd.get('solo') }); st.msg = ''; } catch (err) { st.ok = false; st.msg = why(err); } return load(); }
});
document.addEventListener('click', async (e) => {
  if (e.target.closest('[data-help]')) return openIntro('shop', INTRO.shop);
  const t = e.target.closest('[data-p]');
  if (t) { st.draft[t.dataset.p] = t.dataset.v; return render(); }
  const sb = e.target.closest('[data-seat],[data-kind]');
  if (sb) { try { await api(`/api/bshop/${st.shop}/seats`, sb.dataset.seat ? { state: sb.dataset.seat } : { kind: sb.dataset.kind }); st.ok = true; st.msg = ''; } catch (err) { st.ok = false; st.msg = why(err); } return load(); }
  if (e.target.id === 'save') { try { const r = await api(`/api/bshop/${st.shop}/pledge`, st.draft); st.ok = true; st.msg = r.member ? '일곱 가지 약속을 모두 지키는 약속 가게가 됐어요.' : '저장했어요. 일곱 가지를 모두 지켜야 손님 화면에 올라가요.'; } catch (err) { st.ok = false; st.msg = why(err); } return load(); }
  if (e.target.id === 'copyfrom') { try { await navigator.clipboard.writeText(fromUrl(st.d.shop.id)); st.copied = true; render(); setTimeout(() => { st.copied = false; if (st.d) render(); }, 2000); } catch { getSelection().selectAllChildren($('.fromurl')); } return; }
  if (e.target.id === 'revert') { st.draft = Object.fromEntries(st.d.promises.map((p) => [p.k, p.v || 'no'])); return render(); }
  const rm = e.target.closest('[data-rm]');
  if (rm) { st.rm = rm.dataset.rm; return render(); }
  if (e.target.closest('[data-rmx]')) { st.rm = null; return render(); }
  const rmok = e.target.closest('[data-rmok]');
  if (rmok) { st.rm = null; try { await api(`/api/bshop/${st.shop}/menu`, { remove: rmok.dataset.rmok }); st.msg = ''; } catch (err) { st.ok = false; st.msg = why(err); } return load(); }
  if (e.target.id === 'out') { st.shop = st.pin = st.d = null; st.demo = false; ss.set('shop', null); ss.set('pin', null); ss.set('demo', null); render(); }
});
if (st.shop && (st.pin || st.demo)) load(); else render();
introOnce('shop', INTRO.shop);
