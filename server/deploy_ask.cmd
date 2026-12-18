@echo off
chcp 65001 >nul
cd /d %~dp0
echo [1/2] shop_vibes table
call npx wrangler d1 execute nightlight --remote --file=./migrations/0005_vibes.sql || (pause & exit /b 1)
call npx wrangler d1 execute nightlight --remote --file=./migrations/0006_alley_ratings.sql || (pause & exit /b 1)
call npx wrangler d1 execute nightlight --remote --file=./migrations/0007_sit_via.sql || (pause & exit /b 1)
echo [2/2] deploy
call npx wrangler deploy || (pause & exit /b 1)
echo.
echo Done.
pause
