@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem Remove the 40 fake shops S98001-S98040. Example shops S99901-S99905 and demo records stay.
echo Before:
call npx wrangler d1 execute nightlight --remote --file=./seed/fake40_check.sql || (pause & exit /b 1)
echo.
echo Check two things above: every RECORD row is 0, and "real hours" is 40 or more.
echo If a RECORD row is not 0 or real hours is small, type NO and ask first.
echo This DELETES the fake shops on the LIVE database. It cannot be undone.
set /p OK=Type YES to continue: 
if /i not "%OK%"=="YES" (echo Cancelled. & pause & exit /b 1)
call npx wrangler d1 execute nightlight --remote --file=./seed/fake40_remove_all.sql || (pause & exit /b 1)
echo.
echo After (every row except real hours must be 0):
call npx wrangler d1 execute nightlight --remote --file=./seed/fake40_check.sql
pause
