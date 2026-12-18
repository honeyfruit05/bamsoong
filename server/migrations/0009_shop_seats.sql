-- 이미 배포된 DB에 한 번만 실행: npx wrangler d1 execute nightlight --remote --file=./migrations/0009_shop_seats.sql
-- 좌석 상태와 설비 (2026-12-18). 빈 표만 만든다. 표가 없어도 가게 화면과 테이블 메뉴는 열린다 (좌석 값만 비어 보인다)
CREATE TABLE IF NOT EXISTS shop_seats (shop_id TEXT PRIMARY KEY, state TEXT, state_at TEXT, kind TEXT, kind_at TEXT);
