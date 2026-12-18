-- 이미 배포된 DB에 한 번만 실행: npx wrangler d1 execute nightlight --remote --file=./migrations/0007_sit_via.sql
-- 손님이 들어온 길 (2026-12-18). via: from(다른 가게가 넘김, shop_id가 그 가게), ask(AI 안내를 쓴 뒤), tour(3분 체험). 줄이 없으면 직접
CREATE TABLE IF NOT EXISTS sit_via (sitting_id TEXT PRIMARY KEY, via TEXT NOT NULL, shop_id TEXT);
