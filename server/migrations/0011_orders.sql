-- 테이블에서 보낸 주문 (12/19). 결제와 개인 정보는 받지 않는다: 앉은 기록(sitting), 가게, 메뉴와 수량만
CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, sitting_id TEXT NOT NULL, shop_id TEXT NOT NULL, alley_id TEXT NOT NULL, items TEXT NOT NULL, total INTEGER, at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS orders_shop ON orders (shop_id, at);
CREATE INDEX IF NOT EXISTS orders_sitting ON orders (sitting_id);
