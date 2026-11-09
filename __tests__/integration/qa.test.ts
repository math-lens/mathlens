// __tests__/integration/qa.test.ts
import { NextRequest } from 'next/server';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';

// 라우트 핸들러 import
import { POST as createQuestion, GET as listQuestions } from '@/app/api/questions/route';
import { GET as getQuestionDetail, DELETE as deleteQuestion } from '@/app/api/questions/[id]/route';
import { POST as createAnswer } from '@/app/api/questions/[id]/answers/route';
import { POST as acceptAnswer } from '@/app/api/questions/[id]/accept/route';
import { DELETE as deleteAnswer } from '@/app/api/answers/[id]/route';

// In-Memory DB Mock
interface UserRow {
  id: number;
  email: string;
  nickname: string;
}

interface QuestionRow {
  id: number;
  user_id: number;
  title: string;
  content: string;
  accepted_answer_id: number | null;
  created_at: string;
}

interface AnswerRow {
  id: number;
  question_id: number;
  user_id: number;
  content: string;
  is_accepted: boolean;
  created_at: string;
}

interface QuestionConceptRow {
  question_id: number;
  concept_name: string;
}

const dbState = {
  users: [] as UserRow[],
  questions: [] as QuestionRow[],
  answers: [] as AnswerRow[],
  questionConcepts: [] as QuestionConceptRow[],
};

// Mock Pool & Client
const mockQuery = jest.fn().mockImplementation(async (sql: string, params: unknown[] = []) => {
  const s = sql.trim().toUpperCase();

  // 1. USERS
  if (s.startsWith('SELECT') && s.includes('FROM USERS')) {
    const idParam = Number(params[0]);
    const user = dbState.users.find((u) => u.id === idParam);
    return { rows: user ? [user] : [] };
  }

  // 2. QUESTIONS INSERT
  if (s.startsWith('INSERT INTO QUESTIONS')) {
    const [userId, title, content] = params as [number, string, string];
    const newQ: QuestionRow = {
      id: dbState.questions.length + 1,
      user_id: userId,
      title,
      content,
      accepted_answer_id: null,
      created_at: new Date().toISOString(),
    };
    dbState.questions.push(newQ);
    return { rows: [{ id: newQ.id, created_at: newQ.created_at }] };
  }

  // 3. QUESTION_CONCEPTS INSERT
  if (s.startsWith('INSERT INTO QUESTION_CONCEPTS')) {
    const [qId, cName] = params as [number, string];
    if (!dbState.questionConcepts.some((qc) => qc.question_id === qId && qc.concept_name === cName)) {
      dbState.questionConcepts.push({ question_id: qId, concept_name: cName });
    }
    return { rows: [] };
  }

  // 4. QUESTIONS 목록 조회 (GET /api/questions)
  if (s.startsWith('SELECT') && s.includes('FROM QUESTIONS Q') && s.includes('GROUP BY Q.ID')) {
    let list = [...dbState.questions];

    // concept filter 확인
    if (params.length > 0 && typeof params[0] === 'string') {
      const filterConcept = params[0];
      const validQIds = new Set(
        dbState.questionConcepts
          .filter((qc) => qc.concept_name === filterConcept)
          .map((qc) => qc.question_id)
      );
      list = list.filter((q) => validQIds.has(q.id));
    }

    list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    list = list.slice(0, 50);

    const rows = list.map((q) => {
      const user = dbState.users.find((u) => u.id === q.user_id);
      const answerCount = dbState.answers.filter((a) => a.question_id === q.id).length;
      const concepts = dbState.questionConcepts
        .filter((qc) => qc.question_id === q.id)
        .map((qc) => qc.concept_name);

      return {
        id: q.id,
        title: q.title,
        content: q.content,
        user_id: q.user_id,
        user_nickname: user?.nickname || '익명',
        accepted_answer_id: q.accepted_answer_id,
        created_at: q.created_at,
        answer_count: answerCount,
        concepts,
      };
    });

    return { rows };
  }

  // 5. QUESTION 단건 조회
  if (s.startsWith('SELECT') && s.includes('FROM QUESTIONS') && (s.includes('WHERE Q.ID = $1') || s.includes('WHERE ID = $1'))) {
    const qId = Number(params[0]);
    const q = dbState.questions.find((item) => item.id === qId);
    if (!q) return { rows: [] };

    const user = dbState.users.find((u) => u.id === q.user_id);
    return {
      rows: [
        {
          id: q.id,
          title: q.title,
          content: q.content,
          user_id: q.user_id,
          user_nickname: user?.nickname || '익명',
          accepted_answer_id: q.accepted_answer_id,
          created_at: q.created_at,
        },
      ],
    };
  }

  // 6. QUESTION_CONCEPTS 조회 (단건)
  if (s.startsWith('SELECT CONCEPT_NAME') && s.includes('FROM QUESTION_CONCEPTS')) {
    const qId = Number(params[0]);
    const concepts = dbState.questionConcepts
      .filter((qc) => qc.question_id === qId)
      .map((qc) => ({ concept_name: qc.concept_name }));
    return { rows: concepts };
  }

  // 7. ANSWERS 목록 조회 (질문별)
  if (s.startsWith('SELECT') && s.includes('FROM ANSWERS A') && s.includes('WHERE A.QUESTION_ID = $1')) {
    const qId = Number(params[0]);
    const answers = dbState.answers
      .filter((a) => a.question_id === qId)
      .sort((a, b) => {
        if (a.is_accepted !== b.is_accepted) return a.is_accepted ? -1 : 1;
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      })
      .map((a) => {
        const user = dbState.users.find((u) => u.id === a.user_id);
        return {
          id: a.id,
          question_id: a.question_id,
          user_id: a.user_id,
          user_nickname: user?.nickname || '익명',
          content: a.content,
          is_accepted: a.is_accepted,
          created_at: a.created_at,
        };
      });
    return { rows: answers };
  }

  // 8. ANSWERS 단건 조회
  if (s.startsWith('SELECT') && s.includes('FROM ANSWERS') && (s.includes('WHERE ID = $1') || s.includes('WHERE A.ID = $1'))) {
    const aId = Number(params[0]);
    const a = dbState.answers.find((item) => item.id === aId);
    return { rows: a ? [a] : [] };
  }

  // 9. ANSWERS INSERT
  if (s.startsWith('INSERT INTO ANSWERS')) {
    const [qId, userId, content] = params as [number, number, string];
    const newA: AnswerRow = {
      id: dbState.answers.length + 1,
      question_id: qId,
      user_id: userId,
      content,
      is_accepted: false,
      created_at: new Date().toISOString(),
    };
    dbState.answers.push(newA);
    return { rows: [{ id: newA.id, created_at: newA.created_at }] };
  }

  // 10. ANSWERS 채택 UPDATE
  if (s.startsWith('UPDATE ANSWERS SET IS_ACCEPTED = TRUE')) {
    const aId = Number(params[0]);
    const answer = dbState.answers.find((a) => a.id === aId);
    if (answer) {
      // 이미 같은 질문에 채택된 답변이 있다면 유니크 인덱스 위반(23505) 재현
      const alreadyAccepted = dbState.answers.some(
        (a) => a.question_id === answer.question_id && a.is_accepted && a.id !== aId
      );
      if (alreadyAccepted) {
        const err: { code?: string; message?: string } = new Error('duplicate key value violates unique constraint');
        err.code = '23505';
        throw err;
      }
      answer.is_accepted = true;
    }
    return { rows: [] };
  }

  // 11. QUESTIONS 채택 UPDATE
  if (s.startsWith('UPDATE QUESTIONS SET ACCEPTED_ANSWER_ID = $1')) {
    const [aId, qId] = params as [number, number];
    const q = dbState.questions.find((item) => item.id === qId);
    if (q) {
      q.accepted_answer_id = aId;
    }
    return { rows: [] };
  }

  // 12. QUESTIONS DELETE (CASCADE 검증)
  if (s.startsWith('DELETE FROM QUESTIONS WHERE ID = $1')) {
    const qId = Number(params[0]);
    dbState.questions = dbState.questions.filter((q) => q.id !== qId);
    // CASCADE: 연관 답변 및 태그 삭제
    dbState.answers = dbState.answers.filter((a) => a.question_id !== qId);
    dbState.questionConcepts = dbState.questionConcepts.filter((qc) => qc.question_id !== qId);
    return { rows: [] };
  }

  // 13. ANSWERS DELETE (ON DELETE SET NULL 검증)
  if (s.startsWith('DELETE FROM ANSWERS WHERE ID = $1')) {
    const aId = Number(params[0]);
    dbState.answers = dbState.answers.filter((a) => a.id !== aId);
    // ON DELETE SET NULL: 질문의 accepted_answer_id 초기화
    for (const q of dbState.questions) {
      if (q.accepted_answer_id === aId) {
        q.accepted_answer_id = null;
      }
    }
    return { rows: [] };
  }

  // 트랜잭션 쿼리 (BEGIN, COMMIT, ROLLBACK)
  if (s === 'BEGIN' || s === 'COMMIT' || s === 'ROLLBACK') {
    return { rows: [] };
  }

  return { rows: [] };
});

jest.mock('@/lib/db', () => ({
  __esModule: true,
  default: {
    query: (...args: unknown[]) => mockQuery(...(args as [string, unknown[]])),
    connect: jest.fn().mockImplementation(async () => ({
      query: (...args: unknown[]) => mockQuery(...(args as [string, unknown[]])),
      release: jest.fn(),
    })),
  },
}));

// JWT 및 Request 헬퍼
const JWT_SECRET = process.env.JWT_SECRET || 'mathlens-test-secret';
process.env.JWT_SECRET = JWT_SECRET;

function createToken(userId: number, email = 'user@test.com'): string {
  return jwt.sign({ userId, email }, JWT_SECRET, { expiresIn: '1h' });
}

function makeRequest(
  url: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
  } = {}
): NextRequest {
  const { method = 'GET', token, body } = options;
  const headers: Record<string, string> = {};
  if (token) headers['authorization'] = `Bearer ${token}`;
  if (body) headers['content-type'] = 'application/json';

  const reqInit: RequestInit = {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  };

  return new NextRequest(new URL(url, 'http://localhost:3000'), reqInit);
}

describe('Q&A System - 통합 테스트', () => {
  const user1 = { id: 1, email: 'student1@test.com', nickname: '학생A' };
  const user2 = { id: 2, email: 'student2@test.com', nickname: '학생B' };

  let token1: string;
  let token2: string;

  beforeEach(() => {
    dbState.users = [user1, user2];
    dbState.questions = [];
    dbState.answers = [];
    dbState.questionConcepts = [];

    token1 = createToken(user1.id, user1.email);
    token2 = createToken(user2.id, user2.email);
  });

  describe('인증 검사 (401 Unauthorized)', () => {
    it('인증 토큰 없이 질문 작성 시 401 반환', async () => {
      const req = makeRequest('/api/questions', {
        method: 'POST',
        body: { title: '제목', content: '본문', concepts: ['명제'] },
      });
      const res = await createQuestion(req);
      expect(res.status).toBe(401);
    });

    it('인증 토큰 없이 질문 목록 조회 시 401 반환', async () => {
      const req = makeRequest('/api/questions');
      const res = await listQuestions(req);
      expect(res.status).toBe(401);
    });

    it('인증 토큰 없이 질문 상세 조회 시 401 반환', async () => {
      const req = makeRequest('/api/questions/1');
      const res = await getQuestionDetail(req, { params: Promise.resolve({ id: '1' }) });
      expect(res.status).toBe(401);
    });

    it('인증 토큰 없이 질문 삭제 시 401 반환', async () => {
      const req = makeRequest('/api/questions/1', { method: 'DELETE' });
      const res = await deleteQuestion(req, { params: Promise.resolve({ id: '1' }) });
      expect(res.status).toBe(401);
    });

    it('인증 토큰 없이 답변 작성 시 401 반환', async () => {
      const req = makeRequest('/api/questions/1/answers', {
        method: 'POST',
        body: { content: '답변 내용' },
      });
      const res = await createAnswer(req, { params: Promise.resolve({ id: '1' }) });
      expect(res.status).toBe(401);
    });

    it('인증 토큰 없이 답변 채택 시 401 반환', async () => {
      const req = makeRequest('/api/questions/1/accept', {
        method: 'POST',
        body: { answer_id: 1 },
      });
      const res = await acceptAnswer(req, { params: Promise.resolve({ id: '1' }) });
      expect(res.status).toBe(401);
    });

    it('인증 토큰 없이 답변 삭제 시 401 반환', async () => {
      const req = makeRequest('/api/answers/1', { method: 'DELETE' });
      const res = await deleteAnswer(req, { params: Promise.resolve({ id: '1' }) });
      expect(res.status).toBe(401);
    });
  });

  describe('입력 유효성 검사 (400 Bad Request)', () => {
    it('빈 제목이나 빈 본문으로 질문 작성 시 400 반환', async () => {
      const req1 = makeRequest('/api/questions', {
        method: 'POST',
        token: token1,
        body: { title: '   ', content: '본문', concepts: ['명제'] },
      });
      const res1 = await createQuestion(req1);
      expect(res1.status).toBe(400);

      const req2 = makeRequest('/api/questions', {
        method: 'POST',
        token: token1,
        body: { title: '제목', content: '', concepts: ['명제'] },
      });
      const res2 = await createQuestion(req2);
      expect(res2.status).toBe(400);
    });

    it('개념 태그가 0개이거나 3개를 초과하면 400 반환', async () => {
      const req0 = makeRequest('/api/questions', {
        method: 'POST',
        token: token1,
        body: { title: '제목', content: '본문', concepts: [] },
      });
      const res0 = await createQuestion(req0);
      expect(res0.status).toBe(400);

      const req4 = makeRequest('/api/questions', {
        method: 'POST',
        token: token1,
        body: { title: '제목', content: '본문', concepts: ['태그1', '태그2', '태그3', '태그4'] },
      });
      const res4 = await createQuestion(req4);
      expect(res4.status).toBe(400);
    });

    it('제목이 100자를 초과하거나 본문이 3000자를 초과하면 400 반환', async () => {
      const reqTitle = makeRequest('/api/questions', {
        method: 'POST',
        token: token1,
        body: { title: 'a'.repeat(101), content: '본문', concepts: ['명제'] },
      });
      const resTitle = await createQuestion(reqTitle);
      expect(resTitle.status).toBe(400);

      const reqContent = makeRequest('/api/questions', {
        method: 'POST',
        token: token1,
        body: { title: '제목', content: 'a'.repeat(3001), concepts: ['명제'] },
      });
      const resContent = await createQuestion(reqContent);
      expect(resContent.status).toBe(400);
    });

    it('답변 작성 시 빈 본문이거나 3000자 초과 시 400 반환', async () => {
      // 먼저 질문 하나 생성
      dbState.questions.push({
        id: 1,
        user_id: user1.id,
        title: '질문',
        content: '내용',
        accepted_answer_id: null,
        created_at: new Date().toISOString(),
      });

      const reqBlank = makeRequest('/api/questions/1/answers', {
        method: 'POST',
        token: token2,
        body: { content: '   ' },
      });
      const resBlank = await createAnswer(reqBlank, { params: Promise.resolve({ id: '1' }) });
      expect(resBlank.status).toBe(400);

      const reqLong = makeRequest('/api/questions/1/answers', {
        method: 'POST',
        token: token2,
        body: { content: 'b'.repeat(3001) },
      });
      const resLong = await createAnswer(reqLong, { params: Promise.resolve({ id: '1' }) });
      expect(resLong.status).toBe(400);
    });

    it('정수가 아닌 ID 요청 시 400 반환', async () => {
      const req = makeRequest('/api/questions/abc', { token: token1 });
      const res = await getQuestionDetail(req, { params: Promise.resolve({ id: 'abc' }) });
      expect(res.status).toBe(400);
    });
  });

  describe('권한 및 리소스 검사 (403 Forbidden & 404 Not Found)', () => {
    beforeEach(() => {
      dbState.questions.push({
        id: 1,
        user_id: user1.id,
        title: '사용자1의 질문',
        content: '내용',
        accepted_answer_id: null,
        created_at: new Date().toISOString(),
      });
      dbState.answers.push({
        id: 1,
        question_id: 1,
        user_id: user2.id,
        content: '사용자2의 답변',
        is_accepted: false,
        created_at: new Date().toISOString(),
      });
    });

    it('존재하지 않는 질문/답변 요청 시 404 반환', async () => {
      const reqQ = makeRequest('/api/questions/999', { token: token1 });
      const resQ = await getQuestionDetail(reqQ, { params: Promise.resolve({ id: '999' }) });
      expect(resQ.status).toBe(404);

      const reqA = makeRequest('/api/answers/999', { method: 'DELETE', token: token1 });
      const resA = await deleteAnswer(reqA, { params: Promise.resolve({ id: '999' }) });
      expect(resA.status).toBe(404);
    });

    it('남의 질문을 삭제하려고 시도하면 403 반환', async () => {
      const req = makeRequest('/api/questions/1', { method: 'DELETE', token: token2 });
      const res = await deleteQuestion(req, { params: Promise.resolve({ id: '1' }) });
      expect(res.status).toBe(403);
    });

    it('남의 답변을 삭제하려고 시도하면 403 반환', async () => {
      const req = makeRequest('/api/answers/1', { method: 'DELETE', token: token1 });
      const res = await deleteAnswer(req, { params: Promise.resolve({ id: '1' }) });
      expect(res.status).toBe(403);
    });

    it('질문 작성자가 아닌 사용자가 답변을 채택하려고 하면 403 반환', async () => {
      const req = makeRequest('/api/questions/1/accept', {
        method: 'POST',
        token: token2, // 작성자가 아님
        body: { answer_id: 1 },
      });
      const res = await acceptAnswer(req, { params: Promise.resolve({ id: '1' }) });
      expect(res.status).toBe(403);
    });
  });

  describe('채택 비즈니스 규칙 및 유니크 제약 (400, 409, 200)', () => {
    beforeEach(() => {
      // q1 (user1), a1 (user2, q1 소속), a2 (user2, q1 소속)
      dbState.questions.push({
        id: 1,
        user_id: user1.id,
        title: '질문 1',
        content: '내용 1',
        accepted_answer_id: null,
        created_at: new Date().toISOString(),
      });
      dbState.questions.push({
        id: 2,
        user_id: user1.id,
        title: '질문 2',
        content: '내용 2',
        accepted_answer_id: null,
        created_at: new Date().toISOString(),
      });
      dbState.answers.push({
        id: 10,
        question_id: 1,
        user_id: user2.id,
        content: '질문 1의 답변 1',
        is_accepted: false,
        created_at: new Date().toISOString(),
      });
      dbState.answers.push({
        id: 11,
        question_id: 1,
        user_id: user2.id,
        content: '질문 1의 답변 2',
        is_accepted: false,
        created_at: new Date().toISOString(),
      });
      dbState.answers.push({
        id: 20,
        question_id: 2,
        user_id: user2.id,
        content: '질문 2의 답변',
        is_accepted: false,
        created_at: new Date().toISOString(),
      });
    });

    it('다른 질문의 답변을 채택하려고 하면 400 반환', async () => {
      const req = makeRequest('/api/questions/1/accept', {
        method: 'POST',
        token: token1,
        body: { answer_id: 20 }, // 질문 2의 답변
      });
      const res = await acceptAnswer(req, { params: Promise.resolve({ id: '1' }) });
      expect(res.status).toBe(400);
    });

    it('정상 채택 시 200 반환 및 questions/answers 동시 갱신', async () => {
      const req = makeRequest('/api/questions/1/accept', {
        method: 'POST',
        token: token1,
        body: { answer_id: 10 },
      });
      const res = await acceptAnswer(req, { params: Promise.resolve({ id: '1' }) });
      expect(res.status).toBe(200);

      const q = dbState.questions.find((item) => item.id === 1);
      const a = dbState.answers.find((item) => item.id === 10);
      expect(q?.accepted_answer_id).toBe(10);
      expect(a?.is_accepted).toBe(true);
    });

    it('이미 채택된 질문에 다시 채택을 시도하면 409 Conflict 반환', async () => {
      // 1차 채택 완료
      dbState.questions[0].accepted_answer_id = 10;
      dbState.answers[0].is_accepted = true;

      const req = makeRequest('/api/questions/1/accept', {
        method: 'POST',
        token: token1,
        body: { answer_id: 11 },
      });
      const res = await acceptAnswer(req, { params: Promise.resolve({ id: '1' }) });
      expect(res.status).toBe(409);
    });
  });

  describe('CASCADE 연쇄 삭제 및 SET NULL 검증', () => {
    it('질문 삭제 시 연결된 모든 답변과 개념 태그가 CASCADE 삭제되어야 함', async () => {
      dbState.questions.push({
        id: 1,
        user_id: user1.id,
        title: '삭제할 질문',
        content: '내용',
        accepted_answer_id: null,
        created_at: new Date().toISOString(),
      });
      dbState.questionConcepts.push({ question_id: 1, concept_name: '명제' });
      dbState.questionConcepts.push({ question_id: 1, concept_name: '논리' });
      dbState.answers.push({
        id: 101,
        question_id: 1,
        user_id: user2.id,
        content: '삭제될 답변 1',
        is_accepted: false,
        created_at: new Date().toISOString(),
      });
      dbState.answers.push({
        id: 102,
        question_id: 1,
        user_id: user2.id,
        content: '삭제될 답변 2',
        is_accepted: false,
        created_at: new Date().toISOString(),
      });

      const req = makeRequest('/api/questions/1', { method: 'DELETE', token: token1 });
      const res = await deleteQuestion(req, { params: Promise.resolve({ id: '1' }) });
      expect(res.status).toBe(200);

      expect(dbState.questions.find((q) => q.id === 1)).toBeUndefined();
      expect(dbState.questionConcepts.filter((qc) => qc.question_id === 1)).toHaveLength(0);
      expect(dbState.answers.filter((a) => a.question_id === 1)).toHaveLength(0);
    });

    it('채택된 답변 삭제 시 질문의 accepted_answer_id가 NULL로 초기화(SET NULL)되어야 함', async () => {
      dbState.questions.push({
        id: 1,
        user_id: user1.id,
        title: '질문',
        content: '내용',
        accepted_answer_id: 201,
        created_at: new Date().toISOString(),
      });
      dbState.answers.push({
        id: 201,
        question_id: 1,
        user_id: user2.id,
        content: '채택되었던 답변',
        is_accepted: true,
        created_at: new Date().toISOString(),
      });

      const req = makeRequest('/api/answers/201', { method: 'DELETE', token: token2 });
      const res = await deleteAnswer(req, { params: Promise.resolve({ id: '201' }) });
      expect(res.status).toBe(200);

      const q = dbState.questions.find((item) => item.id === 1);
      expect(q?.accepted_answer_id).toBeNull();
      expect(dbState.answers.find((a) => a.id === 201)).toBeUndefined();
    });
  });

  describe('개념 필터링 (GET /api/questions?concept=...) 검증', () => {
    it('개념 필터링 쿼리가 주어지면 해당 개념이 태그된 질문만 정확히 반환해야 함', async () => {
      // q1: ['명제논리', '부울대수']
      dbState.questions.push({
        id: 1,
        user_id: user1.id,
        title: '명제논리 질문',
        content: '내용 1',
        accepted_answer_id: null,
        created_at: '2026-11-01T10:00:00Z',
      });
      dbState.questionConcepts.push({ question_id: 1, concept_name: '명제논리' });
      dbState.questionConcepts.push({ question_id: 1, concept_name: '부울대수' });

      // q2: ['그래프']
      dbState.questions.push({
        id: 2,
        user_id: user2.id,
        title: '그래프 질문',
        content: '내용 2',
        accepted_answer_id: null,
        created_at: '2026-11-02T10:00:00Z',
      });
      dbState.questionConcepts.push({ question_id: 2, concept_name: '그래프' });

      // 필터: 명제논리
      const req = makeRequest('/api/questions?concept=명제논리', { token: token1 });
      const res = await listQuestions(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.questions).toHaveLength(1);
      expect(data.questions[0].title).toBe('명제논리 질문');
    });
  });

  describe('전체 시나리오 흐름 검증', () => {
    it('질문 작성 → 답변 등록 → 채택 → 상세 및 목록 반영 완결 흐름', async () => {
      // 1. 사용자A가 질문 작성
      const createQReq = makeRequest('/api/questions', {
        method: 'POST',
        token: token1,
        body: {
          title: '수학적 귀납법 질문',
          content: '기저 단계에 대해 설명해주세요.',
          concepts: ['수학적 귀납법', '증명'],
        },
      });
      const createQRes = await createQuestion(createQReq);
      expect(createQRes.status).toBe(201);
      const qData = await createQRes.json();
      const questionId = qData.question.id;

      // 2. 사용자B가 답변 작성
      const createAReq = makeRequest(`/api/questions/${questionId}/answers`, {
        method: 'POST',
        token: token2,
        body: {
          content: '기저 단계는 도미노의 첫 번째 조각을 쓰러뜨리는 것과 같습니다.',
        },
      });
      const createARes = await createAnswer(createAReq, { params: Promise.resolve({ id: String(questionId) }) });
      expect(createARes.status).toBe(201);
      const aData = await createARes.json();
      const answerId = aData.answer.id;

      // 3. 사용자A가 답변 채택
      const acceptReq = makeRequest(`/api/questions/${questionId}/accept`, {
        method: 'POST',
        token: token1,
        body: { answer_id: answerId },
      });
      const acceptRes = await acceptAnswer(acceptReq, { params: Promise.resolve({ id: String(questionId) }) });
      expect(acceptRes.status).toBe(200);

      // 4. 질문 상세 조회에서 채택 확인
      const detailReq = makeRequest(`/api/questions/${questionId}`, { token: token1 });
      const detailRes = await getQuestionDetail(detailReq, { params: Promise.resolve({ id: String(questionId) }) });
      const detailData = await detailRes.json();

      expect(detailData.question.accepted_answer_id).toBe(answerId);
      expect(detailData.question.answers[0].is_accepted).toBe(true);
      expect(detailData.question.concepts).toContain('수학적 귀납법');
    });
  });

  describe('보안 및 XSS 방지 검증', () => {
    it('스크립트 태그가 포함된 본문도 원문 그대로 저장 및 반환되어야 함', async () => {
      const maliciousPayload = "<script>alert('xss');</script><img src=x onerror=alert(1)>";

      const req = makeRequest('/api/questions', {
        method: 'POST',
        token: token1,
        body: {
          title: 'XSS 테스트 질문',
          content: maliciousPayload,
          concepts: ['보안'],
        },
      });
      const res = await createQuestion(req);
      expect(res.status).toBe(201);
      const data = await res.json();

      // 서버 API는 HTML로 변환/해석하지 않고 순수 문자열 원문을 그대로 저장·반환함
      expect(data.question.content).toBe(maliciousPayload);
    });

    it('프론트엔드 코드(app/qa)에 dangerouslySetInnerHTML이 사용되지 않아야 함', () => {
      const qaFiles = [
        path.join(process.cwd(), 'app/qa/page.tsx'),
        path.join(process.cwd(), 'app/qa/[id]/page.tsx'),
      ];

      for (const filePath of qaFiles) {
        if (fs.existsSync(filePath)) {
          const content = fs.readFileSync(filePath, 'utf-8');
          expect(content).not.toContain('dangerouslySetInnerHTML');
        }
      }
    });
  });
});
