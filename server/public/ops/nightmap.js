// 운영 화면용 밤빛 지도. 손님 앱과 같은 그림 규칙 (색 = 가게 종류, 세기 = 밤에 열 가능성)
export const COLORS = ['#FF9A3C', '#FF4F9A', '#FFE2B8', '#6FD3FF', '#B6FFCF', '#8C93A8'];
const WMPP = 1.25;

export class NightMap {
  constructor(canvas, L, opt = {}) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.L = L;
    this.cam = { lng: 127.0545, lat: 37.5440, mpp: 3.2 };
    this.dim = 1; this.marks = []; this.onDraw = opt.onDraw || (() => {});
    this.sprites = COLORS.map((c) => sprite(c));
    this.world = buildWorld(L);
    this.resize();
    addEventListener('resize', () => this.resize());
    this.bindPointer();
  }
  resize() {
    const r = this.cv.getBoundingClientRect();
    this.dpr = Math.min(devicePixelRatio || 1, 2); this.W = r.width; this.H = r.height;
    this.cv.width = this.W * this.dpr; this.cv.height = this.H * this.dpr;
    this.draw();
  }
  proj(lng, lat) { return [this.W / 2 + (lng - this.cam.lng) * 88200 / this.cam.mpp, this.H / 2 - (lat - this.cam.lat) * 111000 / this.cam.mpp]; }
  fitAll(pad = 40) {
    const b = this.world.b;
    this.cam.mpp = Math.max(((b.e - b.w) * 88200) / (this.W - pad * 2), ((b.n - b.s) * 111000) / (this.H - pad * 2)) * 0.82;
    this.cam.lng = (b.e + b.w) / 2; this.cam.lat = (b.n + b.s) / 2;
    this.draw();
  }
  draw() {
    const { ctx, W, H, cam } = this;
    if (!W) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#060A14'; ctx.fillRect(0, 0, W, H);
    const [wx, wy] = this.proj(this.world.b.w, this.world.b.n), sc = WMPP / cam.mpp;
    ctx.globalAlpha = 0.6 + 0.4 * this.dim;
    ctx.drawImage(this.world.c, wx, wy, this.world.c.width * sc, this.world.c.height * sc);
    const z = Math.min(1.15, Math.max(0.5, 1.9 / cam.mpp));
    ctx.globalCompositeOperation = 'lighter';
    for (const [lng, lat, gi, a] of this.L.points) {
      const [x, y] = this.proj(lng, lat);
      if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
      const s = (6 + 13 * a) * z;
      ctx.globalAlpha = (0.14 + 0.56 * a * a) * this.dim;
      ctx.drawImage(this.sprites[gi], x - s / 2, y - s / 2, s, s);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    this.onDraw(this);
  }
  bindPointer() {
    const ptr = new Map(); let d0 = 0;
    this.cv.addEventListener('pointerdown', (e) => { this.cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); });
    this.cv.addEventListener('pointermove', (e) => {
      if (!ptr.has(e.pointerId)) return;
      const [px, py] = ptr.get(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptr.size === 1) { this.cam.lng -= (e.clientX - px) * this.cam.mpp / 88200; this.cam.lat += (e.clientY - py) * this.cam.mpp / 111000; }
      else { const [a, b] = [...ptr.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0) this.zoom(d0 / d); d0 = d; }
      this.draw();
    });
    const up = (e) => { ptr.delete(e.pointerId); if (ptr.size < 2) d0 = 0; };
    this.cv.addEventListener('pointerup', up); this.cv.addEventListener('pointercancel', up);
    this.cv.addEventListener('wheel', (e) => { e.preventDefault(); const r = this.cv.getBoundingClientRect(); this.zoom(Math.exp(e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); this.draw(); }, { passive: false });
  }
  zoom(f, x = this.W / 2, y = this.H / 2) {
    const lng = this.cam.lng + (x - this.W / 2) * this.cam.mpp / 88200, lat = this.cam.lat - (y - this.H / 2) * this.cam.mpp / 111000;
    this.cam.mpp = Math.max(0.6, Math.min(9, this.cam.mpp * f));
    this.cam.lng = lng - (x - this.W / 2) * this.cam.mpp / 88200; this.cam.lat = lat + (y - this.H / 2) * this.cam.mpp / 111000;
  }
}

function sprite(color) {
  const s = 64, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d'), gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.07, color); gr.addColorStop(0.22, color + 'AA'); gr.addColorStop(0.5, color + '22'); gr.addColorStop(1, color + '00');
  g.fillStyle = gr; g.fillRect(0, 0, s, s); return c;
}

function buildWorld(L) {
  const lngs = L.points.map((p) => p[0]), lats = L.points.map((p) => p[1]), pad = 0.004;
  const b = { w: Math.min(...lngs) - pad, e: Math.max(...lngs) + pad, s: Math.min(...lats) - pad, n: Math.max(...lats) + pad };
  const c = document.createElement('canvas');
  c.width = Math.ceil(((b.e - b.w) * 88200) / WMPP); c.height = Math.ceil(((b.n - b.s) * 111000) / WMPP);
  const g = c.getContext('2d'), P = (lng, lat) => [((lng - b.w) * 88200) / WMPP, ((b.n - lat) * 111000) / WMPP];
  g.lineCap = 'round'; g.lineJoin = 'round';
  const path = (r) => { g.beginPath(); r.p.forEach(([x, y], i) => { const [a, bb] = P(x, y); i ? g.lineTo(a, bb) : g.moveTo(a, bb); }); };
  for (const r of L.roads) { path(r); g.strokeStyle = r.m ? '#1A2540' : '#141D33'; g.lineWidth = (r.m ? 16 : 9) / WMPP; g.stroke(); }
  for (const r of L.roads) { path(r); g.strokeStyle = r.m ? 'rgba(120,144,196,0.16)' : 'rgba(110,130,180,0.08)'; g.lineWidth = 1; g.stroke(); }
  g.globalCompositeOperation = 'lighter';
  const haze = COLORS.map((col) => { const h = document.createElement('canvas'); h.width = h.height = 128; const x = h.getContext('2d'); const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, col + '26'); gr.addColorStop(0.45, col + '0C'); gr.addColorStop(1, col + '00'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return h; });
  for (const [lng, lat, gi, a] of L.points) { const [x, y] = P(lng, lat); const r = (30 + 40 * a) / WMPP; g.globalAlpha = 0.05 + 0.22 * a; g.drawImage(haze[gi], x - r, y - r, r * 2, r * 2); }
  return { c, b };
}
