// 로컬 확인용: public/ 정적 파일 + Worker(가짜 D1, 시드)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const S = fileURLToPath(new URL('../server', import.meta.url));
const { makeD1 } = await import('../server/test/d1shim.mjs');
const worker = (await import('../server/src/index.js')).default;
const DB = makeD1();
DB.exec(fs.readFileSync(S + '/schema.sql', 'utf8'));
DB.exec(fs.readFileSync(S + '/seed/seed.sql', 'utf8'));
DB.exec(fs.readFileSync(S + '/seed/facts.sql', 'utf8'));
DB.exec(fs.readFileSync(S + '/seed/bamtable.sql', 'utf8'));
DB.exec(fs.readFileSync(S + '/seed/seoul.sql', 'utf8'));
DB.exec(fs.readFileSync(S + '/seed/demo_shop_PRIVATE.sql', 'utf8'));
if (fs.existsSync(S + '/seed/example_shops_PRIVATE.sql')) DB.exec(fs.readFileSync(S + '/seed/example_shops_PRIVATE.sql', 'utf8'));
globalThis.__DB = DB;
const env = { DB, OPS_TOKEN: 'dev', AI: { async run(m, x) { return { translated_text: x.text }; } } };
// FAKE_AI=1: Claude 호출을 흉내 낸다 (화면 확인용). 목록의 앞 두 곳을 고르고, 없는 가게 하나를 섞어 걸러지는지 본다
if (process.env.FAKE_AI) {
  env.ANTHROPIC_API_KEY = 'dev';
  const real = globalThis.fetch;
  globalThis.fetch = async (u, o) => {
    if (!String(u).includes('api.anthropic.com')) return real(u, o);
    const b = JSON.parse(o.body), list = JSON.parse(b.system.match(/(?:Open now|Opens later today): (\[.*\])$/s)[1]);
    const ko = b.system.includes('Write in Korean');
    const text = JSON.stringify({ say: ko ? '조용히 한잔하기 좋은 곳으로 골랐어요. 둘 다 지금 영업 중이에요.' : 'Here are two that fit, both open right now.', picks: [...list.slice(0, 2).map((x) => ({ id: x.id, why: ko ? `${x.vibes[0] || x.kind} 분위기예요. ${x.closes}까지 열어요.` : `${x.vibes[0] || x.kind}, open until ${x.closes}.` })), { id: 'S99999', why: 'not real' }] });
    return new Response(JSON.stringify({ content: [{ type: 'text', text }] }), { status: 200 });
  };
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff': 'font/woff', '.woff2': 'font/woff2', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
http.createServer(async (req, res) => {
  // 로컬 확인 전용: 가게 PIN 화면 대신 쿠폰을 바로 확인 처리 (배포 코드에는 없다)
  if (req.url.startsWith('/__dev/redeem/')) { const id = req.url.split('/').pop(); const c = await DB.prepare('SELECT c.shop_id, c.code, s.shop_pin FROM coupons c JOIN shops s ON s.id=c.shop_id WHERE c.id=?').bind(id).first(); const r = await worker.fetch(new Request('http://x/api/shop/' + c.shop_id + '/redeem', { method: 'POST', headers: { 'content-type': 'application/json', 'x-shop-pin': c.shop_pin }, body: JSON.stringify({ code: c.code }) }), env); res.writeHead(r.status); return res.end(await r.text()); }
  if (req.url.startsWith('/__dev/pin/')) { const c = await DB.prepare('SELECT shop_pin FROM shops WHERE id=?').bind(req.url.split('/').pop()).first(); res.writeHead(200); return res.end(c.shop_pin); }
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await worker.fetch(new Request('http://x' + req.url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }), env);
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); return;
  }
  let f = path.join(S, 'public', u.pathname === '/' ? 'index.html' : u.pathname);
  if (!f.startsWith(path.join(S, 'public'))) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(8787, () => console.log('dev on 8787'));
