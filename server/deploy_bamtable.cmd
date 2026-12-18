@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 처음 배포할 때 한 번만 실행해요. 본선이 시작된 뒤(12/18 15:00 이후)에 다시 실행하면 대회장 골목의 테이블 수가 처음으로 돌아가요.
echo 본선 중에 화면만 고칠 때는 deploy_code_only.cmd 를 쓰세요.
echo.
echo [1/6] 12/16 표 추가 (이미 했으면 오류가 나도 괜찮아요)
call npx wrangler d1 execute nightlight --remote --file=./migrations/0002_stamps_ratings.sql
echo [2/6] 가게 한 줄 설명
call npx wrangler d1 execute nightlight --remote --file=./seed/facts.sql
echo [3/6] 밤테이블 표 추가
call npx wrangler d1 execute nightlight --remote --file=./migrations/0003_bamtable.sql
echo [3-2] 영업시간 표 추가
call npx wrangler d1 execute nightlight --remote --file=./migrations/0004_hours.sql
call npx wrangler d1 execute nightlight --remote --file=./migrations/0005_vibes.sql
call npx wrangler d1 execute nightlight --remote --file=./migrations/0006_alley_ratings.sql
call npx wrangler d1 execute nightlight --remote --file=./migrations/0007_sit_via.sql
echo [4/6] 골목(상상플래닛 야장 포함), 약속 후보 가게, 공식 메뉴, 기준값
call npx wrangler d1 execute nightlight --remote --file=./seed/bamtable.sql
echo [5/6] 서울 달빛야장 6곳, 밤테이블 제안 골목
call npx wrangler d1 execute nightlight --remote --file=./seed/seoul.sql
echo [5/6] 시연용 가상 가게
call npx wrangler d1 execute nightlight --remote --file=./seed/demo_shop_PRIVATE.sql
echo [6/6] 배포
call npx wrangler deploy
echo.
echo 손님 (3층 라운지 1번): https://nightlight-api.trueselves05.workers.dev/?t=DEMO.1
echo 주민 (3층 개발장 입구): https://nightlight-api.trueselves05.workers.dev/r/?a=DEMO
echo 가게: https://nightlight-api.trueselves05.workers.dev/s/
echo 성적표: https://nightlight-api.trueselves05.workers.dev/ops/
echo 큰 화면: https://nightlight-api.trueselves05.workers.dev/ops/?screen=1^&table=1
echo 인쇄용 카드: https://nightlight-api.trueselves05.workers.dev/ops/print.html
pause
