-- 12/18 팀이 직접 확인한 영업시간
CREATE TABLE IF NOT EXISTS hours (shop_id TEXT PRIMARY KEY, week TEXT NOT NULL, by_who TEXT, at TEXT NOT NULL);
