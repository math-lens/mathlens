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

CREATE TABLE concept_mastery (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  concept_id          UUID NOT NULL REFERENCES math_concepts(id) ON DELETE CASCADE,
  mastered            BOOLEAN NOT NULL DEFAULT false,
  total_attempts      INT NOT NULL DEFAULT 0,
  best_score          NUMERIC NOT NULL DEFAULT 0,
  daily_mastery_count INT NOT NULL DEFAULT 0,
  last_attempt_date   DATE,
  UNIQUE (user_id, concept_id)
);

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