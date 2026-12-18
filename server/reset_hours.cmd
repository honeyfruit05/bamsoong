@echo off
chcp 65001 >nul
cd /d %~dp0
echo This DELETES all checked opening hours and vibes on the live site. It cannot be undone.
set /p OK=Type YES to continue: 
if /i not "%OK%"=="YES" (echo Cancelled. & pause & exit /b 1)
call npx wrangler d1 execute nightlight --remote --file=./migrations/0005_vibes.sql || (pause & exit /b 1)
call npx wrangler d1 execute nightlight --remote --command "DELETE FROM hours; DELETE FROM shop_vibes;" || (pause & exit /b 1)
echo.
echo Done. Hours and vibes are empty now.
pause
