-- migrations/003_qa_tables.sql
-- 개념 기반 Q&A 게시판 테이블

-- 1. 질문 테이블
CREATE TABLE IF NOT EXISTS questions (
  id                  SERIAL       PRIMARY KEY,
  user_id             INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title               VARCHAR(100) NOT NULL,
  content             VARCHAR(3000) NOT NULL,
  accepted_answer_id  INTEGER,
  created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 2. 답변 테이블
CREATE TABLE IF NOT EXISTS answers (
  id                  SERIAL        PRIMARY KEY,
  question_id         INTEGER       NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  user_id             INTEGER       NOT NULL REFERENCES users(id)     ON DELETE CASCADE,
  content             VARCHAR(3000) NOT NULL,
  is_accepted         BOOLEAN       NOT NULL DEFAULT FALSE,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- 3. 질문의 accepted_answer_id 외래키 연결 (답변 삭제 시 SET NULL)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_questions_accepted_answer'
  ) THEN
    ALTER TABLE questions
      ADD CONSTRAINT fk_questions_accepted_answer
      FOREIGN KEY (accepted_answer_id) REFERENCES answers(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 4. 질문-개념 매핑 테이블 (개념 이름 기반, 1~3개 태그)
CREATE TABLE IF NOT EXISTS question_concepts (
  question_id         INTEGER     NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  concept_name        VARCHAR(30) NOT NULL,
  PRIMARY KEY (question_id, concept_name)
);

-- 5. 인덱스 및 고유 제약 조건
CREATE INDEX IF NOT EXISTS idx_questions_user_id ON questions(user_id);
CREATE INDEX IF NOT EXISTS idx_questions_created_at ON questions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_answers_question_id ON answers(question_id);
CREATE INDEX IF NOT EXISTS idx_answers_user_id ON answers(user_id);
CREATE INDEX IF NOT EXISTS idx_question_concepts_name ON question_concepts(concept_name);

-- 질문당 채택 답변 1건 제한 (PostgreSQL 조건부 유니크 인덱스)
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_accepted_answer_per_question
  ON answers(question_id)
  WHERE is_accepted = TRUE;
