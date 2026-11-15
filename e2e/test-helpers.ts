import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import type { Page } from '@playwright/test';

const TEST_DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://mathlens:mathlens@localhost:5432/mathlens_e2e';

let poolInstance: Pool | null = null;

export function getTestPool(): Pool {
  if (!poolInstance) {
    poolInstance = new Pool({
      connectionString: TEST_DATABASE_URL,
    });
  }
  return poolInstance;
}

export interface TestUser {
  id: number;
  email: string;
  password: string;
  nickname: string;
}

export async function createTestUser(
  email?: string,
  password = 'Password123!',
  nickname?: string
): Promise<TestUser> {
  const pool = getTestPool();
  const uniqueEmail =
    email || `user_${Date.now()}_${Math.floor(Math.random() * 10000)}@test.com`;
  const uniqueNickname =
    nickname || `User_${Math.floor(Math.random() * 10000)}`;
  const passwordHash = await bcrypt.hash(password, 10);

  const result = await pool.query(
    'INSERT INTO users (email, password_hash, nickname) VALUES ($1, $2, $3) RETURNING id, email, nickname',
    [uniqueEmail, passwordHash, uniqueNickname]
  );

  return {
    id: result.rows[0].id,
    email: result.rows[0].email,
    password,
    nickname: result.rows[0].nickname,
  };
}

export interface SeededQuizQuestion {
  question: string;
  options: string[];
  answer_index: number;
  explanation: string;
}

export interface SeededData {
  documentId: number;
  documentTitle: string;
  concepts: { id: number; name: string; category: string }[];
  quizId: number;
  questions: SeededQuizQuestion[];
}

export async function seedDocumentWithConceptsAndQuiz(
  userId: number
): Promise<SeededData> {
  const pool = getTestPool();

  const title = `미적분학_심화_개념_${Date.now()}.pdf`;
  const docResult = await pool.query(
    `INSERT INTO documents (user_id, title, file_path, file_type, domain, status, file_size, summary)
     VALUES ($1, $2, 'uploads/calculus.pdf', 'pdf', 'math', 'done', 2457600, $3)
     RETURNING id, title`,
    [
      userId,
      title,
      '미적분학 기본정리는 미분과 적분의 관계를 규명하는 핵심 정리입니다.\n도함수와 정적분의 상호 연관성을 통해 넓이와 변화율을 계산합니다.',
    ]
  );
  const documentId: number = docResult.rows[0].id;

  // Insert concepts
  const c1 = await pool.query(
    `INSERT INTO math_concepts (document_id, name, category, description, page_number)
     VALUES ($1, '미적분학 기본정리', '미적분', '미분과 적분의 연결 정리', 1)
     RETURNING id, name, category`,
    [documentId]
  );
  const c2 = await pool.query(
    `INSERT INTO math_concepts (document_id, name, category, description, page_number)
     VALUES ($1, '도함수', '미적분', '순간 변화율과 접선의 기울기', 1)
     RETURNING id, name, category`,
    [documentId]
  );
  const c3 = await pool.query(
    `INSERT INTO math_concepts (document_id, name, category, description, page_number)
     VALUES ($1, '정적분', '미적분', '리만 합의 극한으로 구하는 면적', 2)
     RETURNING id, name, category`,
    [documentId]
  );

  const concepts = [c1.rows[0], c2.rows[0], c3.rows[0]];

  // Insert relations
  await pool.query(
    `INSERT INTO concept_relations (from_concept_id, to_concept_id, relation_type, weight)
     VALUES ($1, $2, '선수 개념', 1), ($3, $2, '선수 개념', 1)`,
    [concepts[1].id, concepts[0].id, concepts[2].id]
  );

  // Insert quiz for concept 1
  const questions: SeededQuizQuestion[] = [
    {
      question: '미적분학 제1기본정리의 핵심 내용은 무엇인가요?',
      options: [
        '정적분으로 정의된 함수의 도함수',
        '역함수의 미분법',
        '치환적분법',
        '부분적분법',
      ],
      answer_index: 0,
      explanation: '제1기본정리는 정적분으로 정의된 함수의 미분에 관한 정리입니다.',
    },
    {
      question: 'f(x)가 [a, b]에서 연속이고 F가 f의 부정적분일 때 ∫_a^b f(x)dx는?',
      options: ['F(a) - F(b)', 'F(b) - F(a)', 'F(b) + F(a)', 'F\'(b) - F\'(a)'],
      answer_index: 1,
      explanation: '제2기본정리에 의해 F(b) - F(a)입니다.',
    },
    {
      question: '곡선 아래의 넓이를 리만 합의 극한으로 구하는 연산은?',
      options: ['미분', '정적분', '수열의 극한', '행렬식'],
      answer_index: 1,
      explanation: '정적분은 리만 합의 극한으로 면적을 정의합니다.',
    },
  ];

  const quizResult = await pool.query(
    `INSERT INTO quizzes (user_id, concept_id, questions)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [userId, concepts[0].id, JSON.stringify(questions)]
  );

  return {
    documentId,
    documentTitle: title,
    concepts,
    quizId: quizResult.rows[0].id,
    questions,
  };
}

export async function loginViaUI(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('button', { hasText: '로그인' }).click();
  // Wait until navigated away from login page
  await page.waitForURL((url) => !url.pathname.includes('/login'));
}
