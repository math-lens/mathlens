-- e2e/seed.sql
-- E2E 테스트용 기본 시드 데이터

INSERT INTO users (id, email, password_hash, nickname)
VALUES (9999, 'seed_user@example.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '시드시드')
ON CONFLICT (id) DO UPDATE SET nickname = EXCLUDED.nickname;

INSERT INTO documents (id, user_id, title, file_path, file_type, domain, status, file_size, summary)
VALUES (
  9999,
  9999,
  '미적분학_시드_문서.pdf',
  'uploads/seed_calculus.pdf',
  'pdf',
  'math',
  'done',
  2457600,
  '미적분학 기본정리는 미분과 적분의 관계를 규명합니다.'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO math_concepts (id, document_id, name, category, description, page_number)
VALUES
  (9991, 9999, '미적분학 기본정리', '미적분', '미분과 적분의 관계를 규명하는 정리', 1),
  (9992, 9999, '도함수', '미적분', '순간 변화율과 접선의 기울기', 1),
  (9993, 9999, '정적분', '미적분', '리만 합의 극한으로 구하는 면적', 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO concept_relations (id, from_concept_id, to_concept_id, relation_type, weight)
VALUES
  (9991, 9992, 9991, '선수 개념', 1),
  (9992, 9993, 9991, '선수 개념', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO quizzes (id, user_id, concept_id, questions)
VALUES (
  9999,
  9999,
  9991,
  '[
    {"question": "미적분학 제1기본정리의 핵심은 무엇인가?", "options": ["정적분으로 정의된 함수의 미분", "역함수의 미분", "부분적분법", "치환적분법"], "answer_index": 0, "explanation": "정적분으로 정의된 함수의 도함수를 구하는 정리입니다."},
    {"question": "f(x)가 [a, b]에서 연속일 때, ∫_a^b f(x)dx는?", "options": ["F(a) - F(b)", "F(b) - F(a)", "F(b) + F(a)", "F(b) * F(a)"], "answer_index": 1, "explanation": "미적분학 제2기본정리에 의해 F(b) - F(a) 입니다."},
    {"question": "순간 변화율을 구하는 연산은?", "options": ["적분", "미분", "행렬곱", "합분"], "answer_index": 1, "explanation": "순간 변화율은 미분을 통해 구합니다."}
  ]'::jsonb
)
ON CONFLICT (id) DO NOTHING;
