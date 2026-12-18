@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 화면과 서버 코드만 다시 배포해요. DB(골목, 기록, 테이블 수)는 건드리지 않아요.
call npx wrangler deploy
echo.
echo 성적표: https://nightlight-api.trueselves05.workers.dev/ops/
echo 큰 화면: https://nightlight-api.trueselves05.workers.dev/ops/?screen=1^&table=1
pause
