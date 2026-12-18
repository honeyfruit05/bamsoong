-- 시연용 지도 빛 지우기. demo_glow_seed.sql 로 넣은 것만 지운다 (실제 손님 평가와 기록은 그대로)
-- 실행: npx wrangler d1 execute nightlight --remote --file=./seed/demo_glow_remove.sql
DELETE FROM alley_ratings WHERE sitting_id LIKE 'SEED-GLOW-%';
DELETE FROM kv WHERE k='demo_glow';
