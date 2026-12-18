-- demo_shops_seed.sql로 넣은 가상 가게 10곳을 지우고, 상상플래닛 예시 가게 이름을 되돌린다
-- 실행: npx wrangler d1 execute nightlight --remote --file=./seed/demo_shops_remove.sql
DELETE FROM menu_items WHERE shop_id IN ('S99906', 'S99907', 'S99908', 'S99909', 'S99910', 'S99911', 'S99912', 'S99913', 'S99914', 'S99915');
DELETE FROM promises WHERE shop_id IN ('S99906', 'S99907', 'S99908', 'S99909', 'S99910', 'S99911', 'S99912', 'S99913', 'S99914', 'S99915');
DELETE FROM badges WHERE shop_id IN ('S99906', 'S99907', 'S99908', 'S99909', 'S99910', 'S99911', 'S99912', 'S99913', 'S99914', 'S99915');
DELETE FROM alley_shops WHERE shop_id IN ('S99906', 'S99907', 'S99908', 'S99909', 'S99910', 'S99911', 'S99912', 'S99913', 'S99914', 'S99915');
DELETE FROM shops WHERE id IN ('S99906', 'S99907', 'S99908', 'S99909', 'S99910', 'S99911', 'S99912', 'S99913', 'S99914', 'S99915');
UPDATE shops SET name='밤숭이네 (Demo shop)' WHERE id='S99901';
UPDATE shops SET name='달빛포차 (예시)' WHERE id='S99902';
UPDATE shops SET name='골목치킨 (예시)' WHERE id='S99903';
UPDATE shops SET name='성수국수 (예시)' WHERE id='S99904';
UPDATE shops SET name='밤참분식 (예시)' WHERE id='S99905';
