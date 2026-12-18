@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem Shop check sheet (xlsx) -> hours and vibes on the live DB. Drag the xlsx onto this file or pass its path.
if "%~1"=="" (echo Usage: load_real_shops.cmd ^<sheet.xlsx^> & pause & exit /b 1)
node tools\sheet_to_sql.mjs "%~1" seed\real_shops.sql || (pause & exit /b 1)
echo.
echo Read the lines above. Rows marked as problems are NOT loaded.
echo This writes hours and vibes for the rows above to the LIVE database (same shop is overwritten).
set /p OK=Type YES to continue: 
if /i not "%OK%"=="YES" (echo Cancelled. & pause & exit /b 1)
call npx wrangler d1 execute nightlight --remote --file=./seed/real_shops.sql || (pause & exit /b 1)
echo.
echo Check: missing must be empty (null). A missing id is not in the live shops list and will not show.
call npx wrangler d1 execute nightlight --remote --file=./seed/real_shops_check.sql
pause
