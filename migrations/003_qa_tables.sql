-- migrations/003_qa_tables.sql
-- Q&A tables for concept-based discussions

-- 1. Questions table
CREATE TABLE IF NOT EXISTS questions (
  id                  SERIAL        PRIMARY KEY,
  user_id             INTEGER       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title               VARCHAR(100)  NOT NULL,
  content             VARCHAR(3000) NOT NULL,
  accepted_answer_id  INTEGER,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- 2. Answers table
CREATE TABLE IF NOT EXISTS answers (
  id                  SERIAL        PRIMARY KEY,
  question_id         INTEGER       NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  user_id             INTEGER       NOT NULL REFERENCES users(id)     ON DELETE CASCADE,
  content             VARCHAR(3000) NOT NULL,
  is_accepted         BOOLEAN       NOT NULL DEFAULT FALSE,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- 3. Foreign key constraint for accepted_answer_id (SET NULL on answer deletion)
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

-- 4. Question to concept mapping table (concept name, 1 to 3 tags per question)
CREATE TABLE IF NOT EXISTS question_concepts (
  question_id         INTEGER     NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  concept_name        VARCHAR(30) NOT NULL,
  PRIMARY KEY (question_id, concept_name)
);

-- 5. Indexes
CREATE INDEX IF NOT EXISTS idx_questions_user_id ON questions(user_id);
CREATE INDEX IF NOT EXISTS idx_questions_created_at ON questions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_answers_question_id ON answers(question_id);
CREATE INDEX IF NOT EXISTS idx_answers_user_id ON answers(user_id);
CREATE INDEX IF NOT EXISTS idx_question_concepts_name ON question_concepts(concept_name);

-- 6. Unique index: at most one accepted answer per question
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_accepted_answer_per_question
  ON answers(question_id)
  WHERE is_accepted = TRUE;
