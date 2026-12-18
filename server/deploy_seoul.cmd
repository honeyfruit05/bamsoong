@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 서울 달빛야장 6곳과 밤테이블 제안 골목을 넣고, 화면을 배포해요. 몇 번 실행해도 괜찮아요 (골목 정보만 덮어써요).
echo.
echo [1/2] 서울 골목 넣기
call npx wrangler d1 execute nightlight --remote --file=./seed/seoul.sql
echo [2/2] 배포
call npx wrangler deploy
echo.
echo 손님 화면: https://nightlight-api.trueselves05.workers.dev/
pause
