-- 2026-12-16: 평점, 한 줄 설명, 도장(스탬프), 운영자가 검증한 동네 가게
-- 이미 배포된 DB에 한 번만 실행한다: npx wrangler d1 execute nightlight --remote --file=./migrations/0002_stamps_ratings.sql
ALTER TABLE coupons ADD COLUMN guest TEXT;
CREATE TABLE IF NOT EXISTS ratings (coupon_id TEXT PRIMARY KEY, shop_id TEXT NOT NULL, stars INTEGER NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS shop_lines (shop_id TEXT PRIMARY KEY, text_ko TEXT NOT NULL, at TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS picks (shop_id TEXT PRIMARY KEY, note_ko TEXT, by_who TEXT, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS facts (shop_id TEXT PRIMARY KEY, sub TEXT, menu_ko TEXT, menu_src TEXT, price INTEGER);
CREATE INDEX IF NOT EXISTS coupons_guest ON coupons (guest);
CREATE INDEX IF NOT EXISTS ratings_shop ON ratings (shop_id);
