-- 시연용 오늘 밤 기록 (12/19 05시, 은수 "1명 단위 말고 팍팍"). 실제 손님 기록이 아니다
-- 모든 줄의 id 가 'SEED-' 로 시작한다. 지우기: seed/demo_night_remove.sql
-- 대상: 지도에 나오는 야장 19곳 (alleys.role 이 demo, pilot, dalbit, proposed)
--   1) 테이블 QR 앉기: 12/18 18:00~04:30(한국 시간) 사이, 23시 무렵에 많게. 시범·대회장 70팀, 나머지 30팀
--   2) 지금 앉은 테이블: 넣는 순간부터 거슬러 85분 안에 야장 테이블 수의 30~90%, 만석은 없음 (야장마다 다르게, 활기의 QR 몫이 여기서 나온다)
--   3) 가게 번호 확인: 앉은 팀의 약 75% (시범·대회장 야장만). 실제 가게에 가짜 기록을 붙이지 않게 "(예시)" 가게 S99901~S99905 로만 넣는다
--   4) 주문: 번호 확인한 팀의 약 45%
--   5) 손님 평가: 앉은 팀의 약 20% (세 축 없음, 골목 유형은 바꾸지 않는다)
--   6) 주민 소음 신고: 시범·대회장 야장마다 2건 (신고 1건마다 이웃 점수 −2)
-- 화면의 "시연 기록" 표시는 그대로 둔다. 다시 넣으면 앞서 넣은 SEED- 기록을 먼저 지운다 (안 지우면 확인과 평가가 쌓이고 시각이 어긋난다)
-- 실행: npx wrangler d1 execute nightlight --remote --file=./seed/demo_night_seed.sql

-- 0) 앞서 넣은 시연 기록 지우기 (demo_night_remove.sql 과 같은 줄)
DELETE FROM orders WHERE id LIKE 'SEED-O-%';
DELETE FROM visits WHERE id LIKE 'SEED-V-%';
DELETE FROM alley_ratings WHERE sitting_id LIKE 'SEED-S-%';
DELETE FROM votes WHERE voter LIKE 'SEED-R-%';
DELETE FROM sittings WHERE id LIKE 'SEED-S-%';

-- 1) 저녁 내내 앉은 팀
INSERT OR REPLACE INTO sittings (id, alley_id, table_no, guest, code, lang, at)
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 70),
a AS (SELECT id, COALESCE(tables, 8) t, CASE WHEN role IN ('demo', 'pilot') THEN 70 ELSE 30 END k FROM alleys WHERE role IN ('demo', 'pilot', 'dalbit', 'proposed'))
SELECT 'SEED-S-' || a.id || '-' || n.i, a.id, 1 + abs(random()) % a.t, 'SEED-G-' || a.id || '-' || n.i,
  printf('%04d', abs(random()) % 10000),
  CASE abs(random()) % 6 WHEN 0 THEN 'en' WHEN 1 THEN 'ja' WHEN 2 THEN 'zh-CN' ELSE 'ko' END,
  strftime('%Y-%m-%dT%H:%M:%fZ', '2026-12-18T09:00:00Z', '+' || (abs(random()) % 300 + abs(random()) % 330) || ' minutes')
FROM a JOIN n ON n.i <= a.k;

-- 2) 지금 앉아 있는 팀 (넣는 시각 기준 80분 안)
INSERT OR REPLACE INTO sittings (id, alley_id, table_no, guest, code, lang, at)
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 30),
a AS (SELECT id, COALESCE(tables, 8) t, 3 + (unicode(substr(id, -1)) + unicode(substr(id, -2, 1))) % 7 f FROM alleys WHERE role IN ('demo', 'pilot', 'dalbit', 'proposed'))
SELECT 'SEED-S-' || a.id || '-now-' || n.i, a.id, n.i, 'SEED-G-' || a.id || '-now-' || n.i,
  printf('%04d', abs(random()) % 10000),
  CASE abs(random()) % 5 WHEN 0 THEN 'en' WHEN 1 THEN 'ja' ELSE 'ko' END,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-' || (abs(random()) % 85) || ' minutes')
FROM a JOIN n ON n.i <= max(2, a.t * a.f / 10);

-- 3) 가게 번호 확인 (예시 가게 5곳 중 하나, 앉은 뒤 5~40분)
INSERT OR REPLACE INTO visits (id, sitting_id, shop_id, alley_id, at)
SELECT 'SEED-V-' || substr(s.id, 8), s.id,
  'S9990' || (1 + abs(random()) % 5),
  s.alley_id, min(strftime('%Y-%m-%dT%H:%M:%fZ', s.at, '+' || (5 + abs(random()) % 35) || ' minutes'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
FROM sittings s
WHERE s.id LIKE 'SEED-S-%' AND abs(random()) % 100 < 75
  AND EXISTS (SELECT 1 FROM alley_shops x WHERE x.alley_id = s.alley_id);

-- 4) 주문 (번호 확인한 팀의 약 45%)
INSERT OR REPLACE INTO orders (id, sitting_id, shop_id, alley_id, items, total, at)
SELECT 'SEED-O-' || substr(v.id, 8), v.sitting_id, v.shop_id, v.alley_id,
  CASE abs(random()) % 4
    WHEN 0 THEN '[{"ko":"모둠꼬치","n":2},{"ko":"생맥주","n":2}]'
    WHEN 1 THEN '[{"ko":"김치전","n":1},{"ko":"막걸리","n":1}]'
    WHEN 2 THEN '[{"ko":"닭꼬치","n":3}]'
    ELSE '[{"ko":"떡볶이","n":1},{"ko":"하이볼","n":2}]' END,
  (15 + abs(random()) % 40) * 1000, min(strftime('%Y-%m-%dT%H:%M:%fZ', v.at, '+3 minutes'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
FROM visits v WHERE v.id LIKE 'SEED-V-%' AND abs(random()) % 100 < 45;

-- 5) 손님 평가 (세 축 없이: 골목 유형은 demo_char_seed·demo_glow_seed 그대로)
INSERT OR REPLACE INTO alley_ratings (sitting_id, alley_id, again, vibes, shops, lang, at)
SELECT s.id, s.alley_id, CASE WHEN abs(random()) % 10 < 8 THEN 1 ELSE 0 END, '[]', '{}', s.lang,
  min(strftime('%Y-%m-%dT%H:%M:%fZ', s.at, '+50 minutes'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
FROM sittings s WHERE s.id LIKE 'SEED-S-%' AND s.id NOT LIKE '%-now-%' AND abs(random()) % 100 < 20;

-- 6) 주민 소음 신고 (오늘, 시범·대회장 야장마다 2건)
INSERT OR REPLACE INTO votes (alley_id, voter, day, v, at)
WITH n(i) AS (VALUES (1), (2))
SELECT a.id, 'SEED-R-' || a.id || '-' || n.i, strftime('%Y-%m-%d', 'now', '+9 hours'), 'noisy',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-' || (30 + n.i * 50) || ' minutes')
FROM alleys a, n WHERE a.role IN ('demo', 'pilot');
