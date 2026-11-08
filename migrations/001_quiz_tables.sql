-- migrations/001_quiz_tables.sql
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
