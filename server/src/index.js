// 밤테이블 API (Cloudflare Worker + D1)
// 바인딩: DB (D1), AI (Workers AI 번역). 비밀값: OPS_TOKEN(담당자 화면), 선택: SEOUL_KEY(열린데이터광장), DATA_GO_KR_KEY(공공데이터포털)
// 모든 경로는 bamtable.js 가 맡는다. 예전 밤빛지도 경로(/api/guest, /api/shop, /api/ops/summary 등)는 12/18 밤에 정리했다.

import { handle as bamtable, collectLive } from './bamtable.js';

const J = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' } });

// 가게 PIN은 4자리라 막지 않으면 몇 분 만에 다 넣어 볼 수 있다 (12/19 보안 점검에서 재현).
// 가게마다 15분에 10번 틀리면 15분 동안 맞는 PIN도 받지 않는다. 누가 틀렸는지(IP 등)는 남기지 않는다
export const PIN_LOCK = { fails: 10, min: 15 };
async function shopAuth(env, shopId, pin) {
  const k = 'pinfail:' + shopId, t = Date.now();
  const f = JSON.parse((await env.DB.prepare('SELECT v FROM kv WHERE k=?').bind(k).first())?.v || 'null');
  const live = f && t - f.t < PIN_LOCK.min * 60000 ? f : null;
  if (live && live.n >= PIN_LOCK.fails) return 'locked';
  const s = await env.DB.prepare('SELECT id, shop_pin FROM shops WHERE id=?').bind(shopId).first();
  if (s && s.shop_pin && s.shop_pin === pin) return true;
  if (s) await env.DB.prepare('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)').bind(k, JSON.stringify({ n: (live?.n || 0) + 1, t: live?.t || t })).run();
  return false;
}

export default {
  // 5분마다 성수카페거리와 인사동의 실시간 도시데이터를 남긴다 (어젯밤 재생, 비교 장소)
  async scheduled(event, env, ctx) { ctx.waitUntil(collectLive(env)); },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, x-shop-pin, x-ops-token', 'access-control-allow-methods': 'GET, POST' } });
    const body = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
    try {
      // 밤테이블 (예선 기획안): 테이블 QR, 가게 확인, 주민 평가, 골목 성적표, 가게 참여, 골목 데이터
      const bt = await bamtable(env, request, url, body, { shopAuth });
      if (bt) return bt;
      return J({ error: 'not found' }, 404);
    } catch (e) {
      return J({ error: String(e.message || e) }, 500);
    }
  }
};
