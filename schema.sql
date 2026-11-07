CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  nickname      TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE documents (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  file_path   TEXT NOT NULL,
  file_type   TEXT NOT NULL,
  domain      TEXT NOT NULL DEFAULT 'math',
  status      TEXT NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending','processing','completed','failed')),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE math_concepts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  category    TEXT,
  description TEXT,
  page_number INT,
  embedding   vector(1024)          -- Voyage 임베딩 차원, 분석 단계에서 채움
);

-- 퀴즈 + 개념 정복 상태 테이블
-- 실행: psql $DATABASE_URL -f migrations/001_quiz_tables.sql

-- 퀴즈 세션
-- questions JSONB 구조:
--   [{
--     question: string,
--     options: [string, string, string, string],
--     answer_index: number,   <- 서버 전용, 클라이언트 응답에서 반드시 제거
--     explanation: string     <- 서버 전용, 제출 후에만 반환
--   }]
CREATE TABLE IF NOT EXISTS quizzes (
  id          SERIAL      PRIMARY KEY,
  user_id     INTEGER     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  concept_id  INTEGER     NOT NULL REFERENCES math_concepts(id) ON DELETE CASCADE,
  questions   JSONB       NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 제출 기록 (채점 결과 / 재제출 방지)
CREATE TABLE IF NOT EXISTS quiz_attempts (
  id           SERIAL      PRIMARY KEY,
  quiz_id      INTEGER     NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  user_id      INTEGER     NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  answers      INTEGER[]   NOT NULL,
  score        INTEGER     NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (quiz_id, user_id)   -- 같은 퀴즈 재제출 방지 → 409
);

-- 사용자별·개념별 숙련도
CREATE TABLE IF NOT EXISTS concept_mastery (
  id                  SERIAL      PRIMARY KEY,
  user_id             INTEGER     NOT NULL REFERENCES users(id)         ON DELETE CASCADE,
  concept_id          INTEGER     NOT NULL REFERENCES math_concepts(id) ON DELETE CASCADE,
  mastered            BOOLEAN     NOT NULL DEFAULT FALSE,
  total_attempts      INTEGER     NOT NULL DEFAULT 0,
  best_score          INTEGER     NOT NULL DEFAULT 0,
  daily_mastery_count INTEGER     NOT NULL DEFAULT 0,  -- 당일 정복 판정 횟수
  last_attempt_date   DATE,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, concept_id)
);

CREATE INDEX IF NOT EXISTS idx_quizzes_user_concept ON quizzes(user_id, concept_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz   ON quiz_attempts(quiz_id, user_id);
CREATE INDEX IF NOT EXISTS idx_concept_mastery_user ON concept_mastery(user_id);

CREATE TABLE concept_relations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_concept_id UUID NOT NULL REFERENCES math_concepts(id) ON DELETE CASCADE,
  to_concept_id   UUID NOT NULL REFERENCES math_concepts(id) ON DELETE CASCADE,
  relation_type   TEXT NOT NULL,
  weight          REAL NOT NULL DEFAULT 1
);

CREATE TABLE bookmarks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, document_id)
);

CREATE TABLE search_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  query       TEXT NOT NULL,
  search_type TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_documents_user      ON documents(user_id);
CREATE INDEX idx_concepts_document   ON math_concepts(document_id);
CREATE INDEX idx_relations_from      ON concept_relations(from_concept_id);
CREATE INDEX idx_concepts_embedding  ON math_concepts USING hnsw (embedding vector_cosine_ops);