-- 시연용 골목 캐릭터 평가 지우기. demo_char_seed.sql 로 넣은 것만 지운다 (실제 손님 평가는 그대로)
-- 실행: npx wrangler d1 execute nightlight --remote --file=./seed/demo_char_remove.sql
DELETE FROM alley_ratings WHERE sitting_id LIKE 'SEED-CHAR-%';
