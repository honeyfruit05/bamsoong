-- 홍보 신청 (12/19 은수): 사장님이 "홍보해 주세요"를 누르면 한 줄. 손님 목록에 '홍보' 표시로 보인다
CREATE TABLE IF NOT EXISTS promos (id TEXT PRIMARY KEY, shop_id TEXT NOT NULL, alley_id TEXT NOT NULL, state TEXT NOT NULL, start_at TEXT NOT NULL, end_at TEXT NOT NULL, at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS promos_alley ON promos (alley_id, state, end_at);
