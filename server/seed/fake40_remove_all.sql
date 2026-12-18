-- 가짜 가게 40곳(S98001~S98040)과 그 가게의 영업시간, 분위기, 속성, 골목 소속, 약속, 메뉴를 지운다.
-- 예시 가게(S99901~S99905)와 실제 가게는 건드리지 않는다. 시연 기록(visits, reports, sit_via, coupons, ratings, group_inquiries)도 지우지 않는다.
-- 지우기 전에 fake40_check.sql 로 RECORD 줄이 모두 0인지 본다.
DELETE FROM hours WHERE shop_id BETWEEN 'S98001' AND 'S98040';
DELETE FROM shop_vibes WHERE shop_id BETWEEN 'S98001' AND 'S98040';
DELETE FROM attrs WHERE shop_id BETWEEN 'S98001' AND 'S98040';
DELETE FROM alley_shops WHERE shop_id BETWEEN 'S98001' AND 'S98040';
DELETE FROM promises WHERE shop_id BETWEEN 'S98001' AND 'S98040';
DELETE FROM badges WHERE shop_id BETWEEN 'S98001' AND 'S98040';
DELETE FROM menu_items WHERE shop_id BETWEEN 'S98001' AND 'S98040';
DELETE FROM shop_lines WHERE shop_id BETWEEN 'S98001' AND 'S98040';
DELETE FROM picks WHERE shop_id BETWEEN 'S98001' AND 'S98040';
DELETE FROM facts WHERE shop_id BETWEEN 'S98001' AND 'S98040';
DELETE FROM shops WHERE id BETWEEN 'S98001' AND 'S98040';
