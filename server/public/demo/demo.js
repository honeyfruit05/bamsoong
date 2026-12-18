// 시연 안내: 대회장 골목의 이번 주 기록, 점수, 다음 주 배정을 실제 값으로 보여 준다 (가게, 주민 화면과 같은 모양)
import { loopHtml } from '/loop.js';
try {
  const r = await fetch('/api/menu?alley=DEMO');
  const m = r.ok ? await r.json() : null;
  const html = m && loopHtml(m.loop);
  if (html) { document.getElementById('liveLoop').innerHTML = html; document.getElementById('live').hidden = false; }
} catch { /* 못 불러오면 칸을 숨긴 채 둔다 */ }
