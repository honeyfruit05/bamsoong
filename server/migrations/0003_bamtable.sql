-- 이미 배포된 DB에 한 번만 실행: npx wrangler d1 execute nightlight --remote --file=./migrations/0003_bamtable.sql
-- 밤테이블 (2026-12-17): 골목, 일곱 가지 약속, 테이블 QR 이용, 가게 확인, 주민 평가, 주간 성적표
CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS alleys (id TEXT PRIMARY KEY, trdar TEXT, role TEXT NOT NULL, name TEXT NOT NULL, dong TEXT, lng REAL, lat REAL,
  night_share REAL, eve_share REAL, tables INTEGER, open_at TEXT DEFAULT '19:00', close_at TEXT DEFAULT '23:00');
CREATE TABLE IF NOT EXISTS alley_shops (alley_id TEXT NOT NULL, shop_id TEXT NOT NULL, PRIMARY KEY (alley_id, shop_id));
CREATE INDEX IF NOT EXISTS alley_shops_shop ON alley_shops (shop_id);
CREATE TABLE IF NOT EXISTS promises (shop_id TEXT NOT NULL, k TEXT NOT NULL, v TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (shop_id, k));
CREATE TABLE IF NOT EXISTS badges (shop_id TEXT PRIMARY KEY, state TEXT NOT NULL, since TEXT, miss_weeks INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS menu_items (id TEXT PRIMARY KEY, shop_id TEXT NOT NULL, name_ko TEXT NOT NULL, name_en TEXT, price INTEGER, solo INTEGER NOT NULL DEFAULT 0, src TEXT, at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS menu_items_shop ON menu_items (shop_id);
CREATE TABLE IF NOT EXISTS sittings (id TEXT PRIMARY KEY, alley_id TEXT NOT NULL, table_no INTEGER, guest TEXT, code TEXT NOT NULL, lang TEXT, at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS sittings_alley ON sittings (alley_id, at);
CREATE TABLE IF NOT EXISTS visits (id TEXT PRIMARY KEY, sitting_id TEXT NOT NULL, shop_id TEXT NOT NULL, alley_id TEXT NOT NULL, at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS visits_alley ON visits (alley_id, at);
CREATE TABLE IF NOT EXISTS votes (alley_id TEXT NOT NULL, voter TEXT NOT NULL, day TEXT NOT NULL, v TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (alley_id, voter, day));
CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, alley_id TEXT NOT NULL, shop_id TEXT NOT NULL, k TEXT NOT NULL, guest TEXT, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS weeks (alley_id TEXT NOT NULL, week TEXT NOT NULL, score REAL, guest REAL, neighbor REAL, promise REAL, tables INTEGER, close_at TEXT, detail TEXT, PRIMARY KEY (alley_id, week));
CREATE TABLE IF NOT EXISTS live (place TEXT NOT NULL, at TEXT NOT NULL, congest TEXT, ppl_min INTEGER, ppl_max INTEGER, non_resident REAL, PRIMARY KEY (place, at));
