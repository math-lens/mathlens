-- 005_google_auth.sql
-- Google OAuth 2.0 지원을 위한 users 테이블 컬럼 확장 및 비밀번호 제약 완화

ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id TEXT UNIQUE;
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
