-- 시연용 오늘 밤 기록(demo_night_seed.sql)만 지운다. 실제 기록은 건드리지 않는다 (id 가 'SEED-' 로 시작하는 줄만)
-- 실행: npx wrangler d1 execute nightlight --remote --file=./seed/demo_night_remove.sql
DELETE FROM orders WHERE id LIKE 'SEED-O-%';
DELETE FROM visits WHERE id LIKE 'SEED-V-%';
DELETE FROM alley_ratings WHERE sitting_id LIKE 'SEED-S-%';
DELETE FROM votes WHERE voter LIKE 'SEED-R-%';
DELETE FROM sittings WHERE id LIKE 'SEED-S-%';
