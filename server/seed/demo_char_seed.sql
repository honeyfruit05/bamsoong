-- 시연용 골목 캐릭터 평가 (12/19). 실제 손님 평가가 아니다: sitting_id 가 'SEED-CHAR-' 로 시작한다
-- 세 달빛야장마다 세 축 평가 5건씩 넣어 서로 다른 유형이 뜨게 한다
--   성수동카페거리 → 시끌·여럿·여행 (축제마당), 뚝섬역상점가 → 시끌·여럿·동네 (포장마차), 상상플래닛 → 조용·여럿·여행 (쉼터)
-- 먼저 migrations/0010_rating_axes.sql 이 적용돼 있어야 한다 (axes 칸)
-- 주의: 평가는 손님 점수(재방문 의향)에도 들어간다. 시연이 끝나면 demo_char_remove.sql 로 지운다
-- 시각은 넣는 순간으로 찍힌다. 담당자 화면에서 "대회장 지금부터 세기"를 다시 누르면 상상플래닛 평가는 그 전 기록이 되어 빠진다
-- 실행: npx wrangler d1 execute nightlight --remote --file=./seed/demo_char_seed.sql
INSERT OR REPLACE INTO alley_ratings (sitting_id, alley_id, again, vibes, shops, lang, at, axes) VALUES
('SEED-CHAR-A3110131-1', 'A3110131', 1, '[]', '{}', 'en', strftime('%Y-%m-%dT%H:%M:%fZ','now'), '{"s":"loud","c":"group","g":"tourist"}'),
('SEED-CHAR-A3110131-2', 'A3110131', 1, '[]', '{}', 'ja', strftime('%Y-%m-%dT%H:%M:%fZ','now'), '{"s":"loud","c":"group","g":"tourist"}'),
('SEED-CHAR-A3110131-3', 'A3110131', 1, '[]', '{}', 'zh-CN', strftime('%Y-%m-%dT%H:%M:%fZ','now'), '{"s":"loud","c":"group","g":"tourist"}'),
('SEED-CHAR-A3110131-4', 'A3110131', 1, '[]', '{}', 'ko', strftime('%Y-%m-%dT%H:%M:%fZ','now'), '{"s":"quiet","c":"group","g":"tourist"}'),
('SEED-CHAR-A3110131-5', 'A3110131', 0, '[]', '{}', 'en', strftime('%Y-%m-%dT%H:%M:%fZ','now'), '{"s":"loud","c":"solo","g":"local"}'),
('SEED-CHAR-A3130070-1', 'A3130070', 1, '[]', '{}', 'en', strftime('%Y-%m-%dT%H:%M:%fZ','now'), '{"s":"loud","c":"group","g":"local"}'),
('SEED-CHAR-A3130070-2', 'A3130070', 1, '[]', '{}', 'ja', strftime('%Y-%m-%dT%H:%M:%fZ','now'), '{"s":"loud","c":"group","g":"local"}'),
('SEED-CHAR-A3130070-3', 'A3130070', 1, '[]', '{}', 'zh-CN', strftime('%Y-%m-%dT%H:%M:%fZ','now'), '{"s":"loud","c":"group","g":"local"}'),
('SEED-CHAR-A3130070-4', 'A3130070', 1, '[]', '{}', 'ko', strftime('%Y-%m-%dT%H:%M:%fZ','now'), '{"s":"loud","c":"solo","g":"local"}'),
('SEED-CHAR-A3130070-5', 'A3130070', 0, '[]', '{}', 'en', strftime('%Y-%m-%dT%H:%M:%fZ','now'), '{"s":"quiet","c":"group","g":"tourist"}'),
('SEED-CHAR-DEMO-1', 'DEMO', 1, '[]', '{}', 'en', strftime('%Y-%m-%dT%H:%M:%fZ','now'), '{"s":"quiet","c":"group","g":"tourist"}'),
('SEED-CHAR-DEMO-2', 'DEMO', 1, '[]', '{}', 'ja', strftime('%Y-%m-%dT%H:%M:%fZ','now'), '{"s":"quiet","c":"group","g":"tourist"}'),
('SEED-CHAR-DEMO-3', 'DEMO', 1, '[]', '{}', 'zh-CN', strftime('%Y-%m-%dT%H:%M:%fZ','now'), '{"s":"quiet","c":"group","g":"tourist"}'),
('SEED-CHAR-DEMO-4', 'DEMO', 1, '[]', '{}', 'ko', strftime('%Y-%m-%dT%H:%M:%fZ','now'), '{"s":"quiet","c":"solo","g":"tourist"}'),
('SEED-CHAR-DEMO-5', 'DEMO', 0, '[]', '{}', 'en', strftime('%Y-%m-%dT%H:%M:%fZ','now'), '{"s":"loud","c":"group","g":"local"}');
