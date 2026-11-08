// __tests__/integration/quiz.test.ts
import { NextRequest } from 'next/server';
import jwt from 'jsonwebtoken';

// 1. Claude API mock (실제 API 호출 금지)
jest.mock('@/lib/claude', () => {
  const actual = jest.requireActual('@/lib/claude');
  return {
    ...actual,
    generateQuizQuestions: jest.fn().mockImplementation(async (conceptName: string) => [
      {
        question: `${conceptName} 관련 문제 1`,
        options: ['선택지 0', '선택지 1', '선택지 2', '선택지 3'],
        answer_index: 0,
        explanation: `${conceptName} 해설 1`,
      },
      {
        question: `${conceptName} 관련 문제 2`,
        options: ['선택지 0', '선택지 1', '선택지 2', '선택지 3'],
        answer_index: 1,
        explanation: `${conceptName} 해설 2`,
      },
      {
        question: `${conceptName} 관련 문제 3`,
        options: ['선택지 0', '선택지 1', '선택지 2', '선택지 3'],
        answer_index: 2,
        explanation: `${conceptName} 해설 3`,
      },
    ]),
  };
});

// 2. In-memory DB Mock
interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  nickname: string;
}
interface ConceptRow {
  id: number;
  document_id: number;
  name: string;
  description: string;
}
interface DocRow {
  id: number;
  user_id: number;
  title: string;
}
interface QuizRow {
  id: number;
  user_id: number;
  concept_id: number;
  questions: unknown;
}
interface AttemptRow {
  id: number;
  quiz_id: number;
  user_id: number;
  answers: number[];
  score: number;
}
interface MasteryRow {
  id: number;
  user_id: number;
  concept_id: number;
  mastered: boolean;
  total_attempts: number;
  best_score: number;
  daily_mastery_count: number;
  last_attempt_date: Date | null;
}

const dbState = {
  users: [] as UserRow[],
  documents: [] as DocRow[],
  concepts: [] as ConceptRow[],
  quizzes: [] as QuizRow[],
  attempts: [] as AttemptRow[],
  mastery: [] as MasteryRow[],
};

jest.mock('@/lib/db', () => ({
  __esModule: true,
  default: {
    query: jest.fn().mockImplementation(async (sql: string, params: unknown[] = []) => {
      const s = sql.trim().toUpperCase();

      // users SELECT
      if (s.startsWith('SELECT') && s.includes('FROM USERS')) {
        const email = params[0];
        const rows = dbState.users.filter((u) => u.email === email);
        return { rows };
      }

      // users INSERT
      if (s.startsWith('INSERT INTO USERS')) {
        const [email, password_hash, nickname] = params as [string, string, string];
        const newUser: UserRow = {
          id: dbState.users.length + 1,
          email,
          password_hash,
          nickname,
        };
        dbState.users.push(newUser);
        return { rows: [{ id: newUser.id, email: newUser.email, nickname: newUser.nickname }] };
      }

      // math_concepts + documents 조인 (quizzes 생성 시 검증)
      if (s.includes('FROM MATH_CONCEPTS MC') && s.includes('JOIN DOCUMENTS D')) {
        const [conceptId, userId] = params;
        const concept = dbState.concepts.find((c) => c.id === Number(conceptId));
        if (!concept) return { rows: [] };
        const doc = dbState.documents.find((d) => d.id === concept.document_id && d.user_id === Number(userId));
        if (!doc) return { rows: [] };
        return { rows: [concept] };
      }

      // math_concepts 단순 조회
      if (s.startsWith('SELECT') && s.includes('FROM MATH_CONCEPTS')) {
        const id = Number(params[0]);
        const rows = dbState.concepts.filter((c) => c.id === id);
        return { rows };
      }

      // quizzes INSERT
      if (s.startsWith('INSERT INTO QUIZZES')) {
        const [userId, conceptId, questionsJson] = params;
        const newQuiz: QuizRow = {
          id: dbState.quizzes.length + 1,
          user_id: Number(userId),
          concept_id: Number(conceptId),
          questions: typeof questionsJson === 'string' ? JSON.parse(questionsJson) : questionsJson,
        };
        dbState.quizzes.push(newQuiz);
        return { rows: [{ id: newQuiz.id }] };
      }

      // quizzes SELECT
      if (s.startsWith('SELECT') && s.includes('FROM QUIZZES WHERE ID = $1')) {
        const id = Number(params[0]);
        const rows = dbState.quizzes.filter((q) => q.id === id);
        return { rows };
      }

      // quiz_attempts INSERT (재제출 unique 제약조건 검사)
      if (s.startsWith('INSERT INTO QUIZ_ATTEMPTS')) {
        const [quizId, userId, answers, score] = params;
        const exists = dbState.attempts.find((a) => a.quiz_id === Number(quizId) && a.user_id === Number(userId));
        if (exists) {
          const err: Error & { code?: string } = new Error('duplicate key value violates unique constraint');
          err.code = '23505';
          throw err;
        }
        const newAttempt: AttemptRow = {
          id: dbState.attempts.length + 1,
          quiz_id: Number(quizId),
          user_id: Number(userId),
          answers: answers as number[],
          score: Number(score),
        };
        dbState.attempts.push(newAttempt);
        return { rows: [{ id: newAttempt.id }] };
      }

      // concept_mastery SELECT
      if (s.startsWith('SELECT') && s.includes('FROM CONCEPT_MASTERY')) {
        const [userId, conceptId] = params.map(Number);
        const rows = dbState.mastery.filter((m) => m.user_id === userId && m.concept_id === conceptId);
        return { rows };
      }

      // concept_mastery INSERT
      if (s.startsWith('INSERT INTO CONCEPT_MASTERY')) {
        const [user_id, concept_id, mastered, total_attempts, best_score, daily_mastery_count, last_attempt_date] = params;
        const newM: MasteryRow = {
          id: dbState.mastery.length + 1,
          user_id: Number(user_id),
          concept_id: Number(concept_id),
          mastered: Boolean(mastered),
          total_attempts: Number(total_attempts),
          best_score: Number(best_score),
          daily_mastery_count: Number(daily_mastery_count),
          last_attempt_date: last_attempt_date ? new Date(String(last_attempt_date)) : null,
        };
        dbState.mastery.push(newM);
        return { rows: [newM] };
      }

      // concept_mastery UPDATE
      if (s.startsWith('UPDATE CONCEPT_MASTERY')) {
        const [mastered, total_attempts, best_score, daily_mastery_count, last_attempt_date, user_id, concept_id] = params;
        const target = dbState.mastery.find((m) => m.user_id === Number(user_id) && m.concept_id === Number(concept_id));
        if (target) {
          target.mastered = Boolean(mastered);
          target.total_attempts = Number(total_attempts);
          target.best_score = Number(best_score);
          target.daily_mastery_count = Number(daily_mastery_count);
          target.last_attempt_date = last_attempt_date ? new Date(String(last_attempt_date)) : null;
        }
        return { rows: target ? [target] : [] };
      }

      return { rows: [] };
    }),
  },
}));

// Route handlers import
import { POST as registerHandler } from '@/app/api/auth/register/route';
import { POST as loginHandler } from '@/app/api/auth/login/route';
import { POST as createQuizHandler } from '@/app/api/quizzes/route';
import { POST as submitQuizHandler } from '@/app/api/quizzes/[quizId]/submit/route';
import { GET as getMasteryHandler } from '@/app/api/concepts/[conceptId]/mastery/route';

describe('Quiz & Mastery API - 통합 테스트', () => {
  let user1Token: string;
  let user2Token: string;
  const user1Id = 1;
  const user2Id = 2;
  const concept1Id = 10; // user1 소유 문서의 개념
  const conceptOtherId = 999; // 존재하지 않는 개념

  beforeAll(async () => {
    // 환경변수 보장
    process.env.JWT_SECRET = 'test_jwt_secret_key_2026';

    // 토큰 생성
    user1Token = jwt.sign({ userId: user1Id, email: 'user1@mathlens.dev' }, process.env.JWT_SECRET, { expiresIn: '1h' });
    user2Token = jwt.sign({ userId: user2Id, email: 'user2@mathlens.dev' }, process.env.JWT_SECRET, { expiresIn: '1h' });

    // 초기 시딩 (문서 및 개념)
    dbState.documents.push({ id: 1, user_id: user1Id, title: '선형대수학' });
    dbState.concepts.push({ id: concept1Id, document_id: 1, name: '고유값', description: '행렬의 고유값과 고유벡터' });
  });

  describe('퀴즈 생성 API (POST /api/quizzes)', () => {
    it('인증 토큰 없이 요청 시 401 Unauthorized 반환', async () => {
      const req = new NextRequest('http://localhost:3000/api/quizzes', {
        method: 'POST',
        body: JSON.stringify({ concept_id: concept1Id }),
      });
      const res = await createQuizHandler(req);
      expect(res.status).toBe(401);
    });

    it('concept_id 누락 시 400 Bad Request 반환', async () => {
      const req = new NextRequest('http://localhost:3000/api/quizzes', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user1Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });
      const res = await createQuizHandler(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.message).toContain('concept_id는 필수입니다');
    });

    it('존재하지 않거나 남의 문서 개념 요청 시 404 Not Found 반환', async () => {
      const req = new NextRequest('http://localhost:3000/api/quizzes', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user1Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ concept_id: conceptOtherId }),
      });
      const res = await createQuizHandler(req);
      expect(res.status).toBe(404);
      const data = await res.json();
      expect(data.message).toContain('개념을 찾을 수 없습니다');
    });

    it('정상 생성 시 200 반환 및 응답에 answer_index, explanation이 절대 포함되지 않아야 함', async () => {
      const req = new NextRequest('http://localhost:3000/api/quizzes', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user1Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ concept_id: concept1Id }),
      });
      const res = await createQuizHandler(req);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.quiz_id).toBeDefined();
      expect(data.concept_name).toBe('고유값');
      expect(data.questions).toHaveLength(3);

      // 보안 요구사항: 클라이언트 응답에 정답과 해설 절대 미포함 검증
      data.questions.forEach((q: { answer_index?: number; explanation?: string; question?: string; options?: string[] }) => {
        expect(q.answer_index).toBeUndefined();
        expect(q.explanation).toBeUndefined();
        expect(q.question).toBeDefined();
        expect(q.options).toHaveLength(4);
      });
    });
  });

  describe('퀴즈 제출 API (POST /api/quizzes/[quizId]/submit)', () => {
    let testQuizId: number;

    beforeAll(async () => {
      // user1의 테스트 퀴즈 생성
      const req = new NextRequest('http://localhost:3000/api/quizzes', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user1Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ concept_id: concept1Id }),
      });
      const res = await createQuizHandler(req);
      const data = await res.json();
      testQuizId = data.quiz_id;
    });

    it('인증 토큰 없이 제출 시 401 Unauthorized 반환', async () => {
      const req = new NextRequest(`http://localhost:3000/api/quizzes/${testQuizId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers: [0, 1, 2] }),
      });
      const res = await submitQuizHandler(req, { params: Promise.resolve({ quizId: String(testQuizId) }) });
      expect(res.status).toBe(401);
    });

    it('answers 항목 개수가 3개가 아니면 400 Bad Request 반환', async () => {
      const req = new NextRequest(`http://localhost:3000/api/quizzes/${testQuizId}/submit`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user1Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ answers: [0, 1] }), // 2개만 제출
      });
      const res = await submitQuizHandler(req, { params: Promise.resolve({ quizId: String(testQuizId) }) });
      expect(res.status).toBe(400);
    });

    it('존재하지 않는 퀴즈 ID 제출 시 404 Not Found 반환', async () => {
      const req = new NextRequest('http://localhost:3000/api/quizzes/99999/submit', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user1Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ answers: [0, 1, 2] }),
      });
      const res = await submitQuizHandler(req, { params: Promise.resolve({ quizId: '99999' }) });
      expect(res.status).toBe(404);
    });

    it('남의 퀴즈를 제출하려고 시도하면 403 Forbidden 반환', async () => {
      const req = new NextRequest(`http://localhost:3000/api/quizzes/${testQuizId}/submit`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user2Token}`, // user2가 user1의 퀴즈 제출 시도
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ answers: [0, 1, 2] }),
      });
      const res = await submitQuizHandler(req, { params: Promise.resolve({ quizId: String(testQuizId) }) });
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.message).toContain('접근 권한이 없습니다');
    });

    it('정상 제출 시 채점 결과와 해설이 반환되며, 같은 퀴즈 재제출 시 409 Conflict 반환', async () => {
      // 1회차 정상 제출 (0번, 1번 맞추고 2번 틀림 -> score 2)
      const req1 = new NextRequest(`http://localhost:3000/api/quizzes/${testQuizId}/submit`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user1Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ answers: [0, 1, 3] }),
      });
      const res1 = await submitQuizHandler(req1, { params: Promise.resolve({ quizId: String(testQuizId) }) });
      expect(res1.status).toBe(200);

      const data1 = await res1.json();
      expect(data1.score).toBe(2);
      expect(data1.passed).toBe(true);
      expect(data1.mastered).toBe(true);
      expect(data1.explanations).toHaveLength(3);
      expect(data1.explanations[0].correct_answer).toBe(0);
      expect(data1.explanations[0].explanation).toBeDefined();

      // 같은 퀴즈 2회차 재제출 시도 -> 409 반환
      const req2 = new NextRequest(`http://localhost:3000/api/quizzes/${testQuizId}/submit`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user1Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ answers: [0, 1, 2] }),
      });
      const res2 = await submitQuizHandler(req2, { params: Promise.resolve({ quizId: String(testQuizId) }) });
      expect(res2.status).toBe(409);
      const data2 = await res2.json();
      expect(data2.message).toContain('이미 제출한 퀴즈입니다');
    });

    it('answers에 유효하지 않은 값(음수, 범위 초과) 포함 시 400 Bad Request 반환', async () => {
      const req = new NextRequest(`http://localhost:3000/api/quizzes/${testQuizId}/submit`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user1Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ answers: [0, 99, 2] }),
      });
      const res = await submitQuizHandler(req, { params: Promise.resolve({ quizId: String(testQuizId) }) });
      expect(res.status).toBe(400);
    });

    it('숫자가 아닌 quizId 제출 시 404 Not Found 반환', async () => {
      const req = new NextRequest('http://localhost:3000/api/quizzes/invalid_id/submit', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user1Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ answers: [0, 1, 2] }),
      });
      const res = await submitQuizHandler(req, { params: Promise.resolve({ quizId: 'invalid_id' }) });
      expect(res.status).toBe(404);
    });
  });

  describe('가입 → 로그인 → 퀴즈 생성 → 제출 → 정복 상태 확인 종합 시나리오', () => {
    it('신규 사용자가 전체 학습 및 정복 흐름을 정상 수행할 수 있어야 함', async () => {
      const email = 'student_scenario@mathlens.dev';
      const password = 'Password123!';
      const nickname = '수학열공생';

      // 1. 회원가입 (POST /api/auth/register)
      const regReq = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, nickname }),
      });
      const regRes = await registerHandler(regReq);
      expect(regRes.status).toBe(201);
      const regData = await regRes.json();
      const newUserId = regData.user.id;

      // 2. 로그인 (POST /api/auth/login)
      const loginReq = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      const loginRes = await loginHandler(loginReq);
      expect(loginRes.status).toBe(200);
      const loginData = await loginRes.json();
      const authToken = loginData.access_token;
      expect(authToken).toBeDefined();

      // 시나리오용 문서 및 개념 세팅
      const scenarioDocId = 200;
      const scenarioConceptId = 201;
      dbState.documents.push({ id: scenarioDocId, user_id: newUserId, title: '해석학 입문' });
      dbState.concepts.push({ id: scenarioConceptId, document_id: scenarioDocId, name: '입실론-델타 논법', description: '극한의 엄밀한 정의' });

      // 3. 퀴즈 생성 (POST /api/quizzes)
      const quizReq = new NextRequest('http://localhost:3000/api/quizzes', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ concept_id: scenarioConceptId }),
      });
      const quizRes = await createQuizHandler(quizReq);
      expect(quizRes.status).toBe(200);
      const quizData = await quizRes.json();
      expect(quizData.quiz_id).toBeDefined();

      // 4. 퀴즈 제출 (POST /api/quizzes/[id]/submit) — 3문제 중 2문제 이상 맞추기 (정답: 0, 1, 2)
      const submitReq = new NextRequest(`http://localhost:3000/api/quizzes/${quizData.quiz_id}/submit`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ answers: [0, 1, 2] }), // 만점 제출
      });
      const submitRes = await submitQuizHandler(submitReq, { params: Promise.resolve({ quizId: String(quizData.quiz_id) }) });
      expect(submitRes.status).toBe(200);
      const submitData = await submitRes.json();
      expect(submitData.score).toBe(3);
      expect(submitData.passed).toBe(true);
      expect(submitData.mastered).toBe(true);

      // 5. 정복 상태 확인 (GET /api/concepts/[conceptId]/mastery)
      const masteryReq = new NextRequest(`http://localhost:3000/api/concepts/${scenarioConceptId}/mastery`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const masteryRes = await getMasteryHandler(masteryReq, { params: Promise.resolve({ conceptId: String(scenarioConceptId) }) });
      expect(masteryRes.status).toBe(200);
      const masteryData = await masteryRes.json();
      expect(masteryData.mastered).toBe(true);
      expect(masteryData.best_score).toBe(3);
      expect(masteryData.total_attempts).toBe(1);
    });
  });
});
