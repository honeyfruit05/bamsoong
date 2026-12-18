-- 이미 배포된 DB에 한 번만 실행: npx wrangler d1 execute nightlight --remote --file=./migrations/0008_join_requests.sql
-- 가게 참여 신청 (2026-12-18). 빈 표만 만든다. 있던 기록은 건드리지 않는다
CREATE TABLE IF NOT EXISTS join_requests (id TEXT PRIMARY KEY, shop_id TEXT NOT NULL, alley_id TEXT, promises TEXT NOT NULL, menu TEXT NOT NULL, hours TEXT, line TEXT, wants TEXT NOT NULL, status TEXT NOT NULL, at TEXT NOT NULL, decided_at TEXT);
CREATE INDEX IF NOT EXISTS join_requests_shop ON join_requests (shop_id, status);
