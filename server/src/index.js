// 밤테이블 API (Cloudflare Worker + D1)
// 바인딩: DB (D1), AI (Workers AI 번역). 비밀값: OPS_TOKEN(담당자 화면), 선택: SEOUL_KEY(열린데이터광장), DATA_GO_KR_KEY(공공데이터포털)
// 모든 경로는 bamtable.js 가 맡는다. 예전 밤빛지도 경로(/api/guest, /api/shop, /api/ops/summary 등)는 12/18 밤에 정리했다.

import { handle as bamtable, collectLive } from './bamtable.js';

const J = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' } });

async function shopAuth(env, shopId, pin) {
  const s = await env.DB.prepare('SELECT id, shop_pin FROM shops WHERE id=?').bind(shopId).first();
  return s && s.shop_pin && s.shop_pin === pin;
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
