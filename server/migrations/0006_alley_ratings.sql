-- 이미 배포된 DB에 한 번만 실행: npx wrangler d1 execute nightlight --remote --file=./migrations/0006_alley_ratings.sql
-- 손님의 골목 평가 (2026-12-18): 앉은 자리 하나에 한 번. vibes는 꼬리표 목록, shops는 {가게 번호: 좋았어요 여부}
CREATE TABLE IF NOT EXISTS alley_ratings (sitting_id TEXT PRIMARY KEY, alley_id TEXT NOT NULL, again INTEGER NOT NULL, vibes TEXT NOT NULL, shops TEXT NOT NULL, lang TEXT, at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS alley_ratings_alley ON alley_ratings (alley_id, at);
