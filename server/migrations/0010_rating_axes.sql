-- 이미 배포된 DB에 한 번만 실행: npx wrangler d1 execute nightlight --remote --file=./migrations/0010_rating_axes.sql
-- 손님 평가의 세 축(소리 loud/quiet, 어울림 group/solo, 손님 local/tourist). 비어 있으면 축 없이 낸 예전 평가
ALTER TABLE alley_ratings ADD COLUMN axes TEXT;
