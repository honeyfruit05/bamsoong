@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 대회장 골목에 예시 가게 4곳과 밤숭이네의 약속, 메뉴를 넣어요. 여러 번 실행해도 기록은 지워지지 않아요.
call npx wrangler d1 execute nightlight --remote --file=./seed/demo_shop_PRIVATE.sql
call npx wrangler d1 execute nightlight --remote --file=./seed/example_shops_PRIVATE.sql
call npx wrangler deploy
pause
