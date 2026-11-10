// __tests__/integration/analysisPipeline.test.ts
import { NextRequest } from 'next/server';
import jwt from 'jsonwebtoken';

// 1. Claude API mock (실제 API 호출 금지)
const mockAnalyzeDocumentText = jest.fn();

jest.mock('@/lib/claude', () => {
  const actual = jest.requireActual('@/lib/claude');
  return {
    ...actual,
    analyzeDocument: (...args: unknown[]) => mockAnalyzeDocumentText(...args),
    analyzeDocumentText: (...args: unknown[]) => mockAnalyzeDocumentText(...args),
  };
});

// 2. In-memory DB Mock
interface DocRow {
  id: number;
  user_id: number;
  title: string;
  file_path: string;
  file_type: string;
  domain: string;
  status: string;
  summary: string | null;
  uploaded_at: Date;
}

interface ConceptRow {
  id: number;
  document_id: number;
  name: string;
  category: string;
  description: string;
  page_number: number;
}

interface RelationRow {
  id: number;
  from_concept_id: number;
  to_concept_id: number;
  relation_type: string;
  weight: number;
}

const db = {
  documents: [] as DocRow[],
  concepts: [] as ConceptRow[],
  relations: [] as RelationRow[],
};

const mockClient = {
  query: jest.fn().mockImplementation(async (sql: string, params: unknown[] = []) => {
    const s = sql.trim().toUpperCase();

    if (s.startsWith('BEGIN') || s.startsWith('COMMIT') || s.startsWith('ROLLBACK')) {
      return { rows: [] };
    }

    if (s.startsWith('INSERT INTO MATH_CONCEPTS')) {
      const [docId, name, category, desc, page] = params;
      const newConcept: ConceptRow = {
        id: db.concepts.length + 1,
        document_id: Number(docId),
        name: String(name),
        category: String(category),
        description: String(desc),
        page_number: Number(page),
      };
      db.concepts.push(newConcept);
      return { rows: [{ id: newConcept.id }] };
    }

    if (s.startsWith('INSERT INTO CONCEPT_RELATIONS')) {
      const [fromId, toId, type, weight] = params;
      const newRel: RelationRow = {
        id: db.relations.length + 1,
        from_concept_id: Number(fromId),
        to_concept_id: Number(toId),
        relation_type: String(type),
        weight: Number(weight),
      };
      db.relations.push(newRel);
      return { rows: [{ id: newRel.id }] };
    }

    if (s.startsWith('UPDATE DOCUMENTS') && s.includes("STATUS = 'DONE'")) {
      const [summary, docId] = params;
      const target = db.documents.find((d) => d.id === Number(docId));
      if (target) {
        target.summary = String(summary);
        target.status = 'done';
      }
      return { rows: [] };
    }

    return { rows: [] };
  }),
  release: jest.fn(),
};

jest.mock('@/lib/db', () => ({
  __esModule: true,
  default: {
    connect: jest.fn().mockImplementation(async () => mockClient),
    query: jest.fn().mockImplementation(async (sql: string, params: unknown[] = []) => {
      const s = sql.trim().toUpperCase();

      if (s.startsWith('INSERT INTO DOCUMENTS')) {
        const [userId, title, filePath, fileType] = params;
        const newDoc: DocRow = {
          id: db.documents.length + 1,
          user_id: Number(userId),
          title: String(title),
          file_path: String(filePath),
          file_type: String(fileType),
          domain: 'math',
          status: 'pending',
          summary: null,
          uploaded_at: new Date(),
        };
        db.documents.push(newDoc);
        return {
          rows: [
            {
              id: newDoc.id,
              title: newDoc.title,
              file_type: newDoc.file_type,
              status: newDoc.status,
              uploaded_at: newDoc.uploaded_at,
            },
          ],
        };
      }

      // 일일 분석 횟수 쿼리
      if (s.includes('SELECT COUNT(*)') && s.includes('ASIA/SEOUL')) {
        const userId = Number(params[0]);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const count = db.documents.filter(
          (d) => d.user_id === userId && d.uploaded_at >= today
        ).length;
        return { rows: [{ count: String(count) }] };
      }

      // analyzing 상태 10분 초과 정리
      if (s.startsWith('UPDATE DOCUMENTS') && s.includes("STATUS = 'FAILED'") && s.includes('ANALYZING') && s.includes('INTERVAL')) {
        const userId = Number(params[0]);
        const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
        for (const d of db.documents) {
          if (d.user_id === userId && d.status === 'analyzing' && d.uploaded_at < tenMinutesAgo) {
            d.status = 'failed';
          }
        }
        return { rows: [] };
      }

      if (s.startsWith('UPDATE DOCUMENTS') && s.includes("STATUS = 'ANALYZING'")) {
        const docId = Number(params[0]);
        const target = db.documents.find((d) => d.id === docId);
        if (target) target.status = 'analyzing';
        return { rows: [] };
      }

      if (s.startsWith('UPDATE DOCUMENTS') && s.includes("STATUS = 'FAILED'")) {
        const docId = Number(params[0]);
        const target = db.documents.find((d) => d.id === docId);
        if (target) target.status = 'failed';
        return { rows: [] };
      }

      if (s.startsWith('SELECT * FROM DOCUMENTS WHERE ID = $1 AND USER_ID = $2')) {
        const [docId, userId] = params;
        const target = db.documents.find((d) => d.id === Number(docId) && d.user_id === Number(userId));
        return { rows: target ? [target] : [] };
      }

      // 문서 목록 조회
      if (s.startsWith('SELECT * FROM DOCUMENTS WHERE USER_ID')) {
        const userId = Number(params[0]);
        const rows = db.documents.filter((d) => d.user_id === userId);
        return { rows };
      }

      // 총 개수 조회
      if (s.includes('SELECT COUNT(*)') && s.includes('FROM DOCUMENTS WHERE USER_ID')) {
        const userId = Number(params[0]);
        const count = db.documents.filter((d) => d.user_id === userId).length;
        return { rows: [{ count: String(count) }] };
      }

      if (s.startsWith('SELECT ID, NAME, CATEGORY, DESCRIPTION, PAGE_NUMBER FROM MATH_CONCEPTS')) {
        const docId = Number(params[0]);
        const rows = db.concepts.filter((c) => c.document_id === docId);
        return { rows };
      }

      if (s.includes('FROM CONCEPT_RELATIONS CR') && s.includes('JOIN MATH_CONCEPTS MC')) {
        const docId = Number(params[0]);
        const docConceptIds = new Set(db.concepts.filter((c) => c.document_id === docId).map((c) => c.id));
        const matched = db.relations
          .filter((r) => docConceptIds.has(r.from_concept_id))
          .map((r) => ({
            id: r.id,
            from: r.from_concept_id,
            to: r.to_concept_id,
            relation: r.relation_type,
            weight: r.weight,
          }));
        return { rows: matched };
      }

      return { rows: [] };
    }),
  },
}));

// Route handler & pipeline import
import { POST as uploadDocHandler, GET as listDocsHandler } from '@/app/api/documents/route';
import { GET as getDocHandler } from '@/app/api/documents/[id]/route';
import { runAnalysisPipeline } from '@/lib/pipeline';

describe('Document Analysis Pipeline - 통합 테스트', () => {
  const userId = 100;
  let userToken: string;

  beforeAll(() => {
    process.env.JWT_SECRET = 'test_jwt_secret_key_2026';
    userToken = jwt.sign({ userId, email: 'student_pipeline@mathlens.dev' }, process.env.JWT_SECRET, {
      expiresIn: '1h',
    });
  });

  beforeEach(() => {
    db.documents = [];
    db.concepts = [];
    db.relations = [];
    jest.clearAllMocks();
  });

  describe('문서 업로드 유효성 검사 (POST /api/documents)', () => {
    it('인증 토큰 없이 요청 시 401 Unauthorized 반환', async () => {
      const formData = new FormData();
      formData.append('file', new File(['내용'], 'sample.txt', { type: 'text/plain' }));

      const req = new NextRequest('http://localhost:3000/api/documents', {
        method: 'POST',
        body: formData,
      });
      const res = await uploadDocHandler(req);
      expect(res.status).toBe(401);
    });

    it('파일 누락 시 400 Bad Request 반환', async () => {
      const formData = new FormData();
      formData.append('title', '제목만 있는 요청');

      const req = new NextRequest('http://localhost:3000/api/documents', {
        method: 'POST',
        headers: { Authorization: `Bearer ${userToken}` },
        body: formData,
      });
      const res = await uploadDocHandler(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.message).toContain('파일을 업로드해주세요');
    });

    it('지원하지 않는 확장자(.exe 등) 업로드 시 400 Bad Request 반환', async () => {
      const formData = new FormData();
      formData.append('file', new File(['실행파일'], 'malicious.exe', { type: 'application/octet-stream' }));

      const req = new NextRequest('http://localhost:3000/api/documents', {
        method: 'POST',
        headers: { Authorization: `Bearer ${userToken}` },
        body: formData,
      });
      const res = await uploadDocHandler(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.message).toContain('PDF, TXT 또는 MD');
    });
  });

  describe('분석 파이프라인 정상 처리 및 DB 저장 (Claude Mock)', () => {
    it('Claude API mock을 거쳐 status=done, 개념/관계/요약이 DB에 정상 저장되어야 함', async () => {
      // 1. Claude API mock 설정
      mockAnalyzeDocumentText.mockResolvedValue({
        summary: '이 문서는 이산수학의 기저 개념인 명제논리와 집합론을 설명합니다. 수학적 증명의 기초를 제공합니다.',
        concepts: [
          { name: '명제', category: '논리', description: '참 또는 거짓을 판단할 수 있는 문장', page_number: 1 },
          { name: '진리표', category: '논리', description: '논리 연산의 진릿값을 표로 나타낸 것', page_number: 2 },
          { name: '동치관계', category: '집합론', description: '반사, 대칭, 추이 관계를 만족하는 관계', page_number: 3 },
        ],
        relations: [
          { from: '명제', to: '진리표', relation_type: 'prerequisite', weight: 0.9 },
          { from: '명제', to: '동치관계', relation_type: 'related', weight: 0.7 },
        ],
      });

      // 2. 파일 업로드 실행
      const formData = new FormData();
      const txtContent = '명제논리와 집합론에 대한 강의 자료 텍스트입니다.';
      formData.append('file', new File([txtContent], 'discrete_math.txt', { type: 'text/plain' }));
      formData.append('title', '이산수학 입문');

      const uploadReq = new NextRequest('http://localhost:3000/api/documents', {
        method: 'POST',
        headers: { Authorization: `Bearer ${userToken}` },
        body: formData,
      });

      const uploadRes = await uploadDocHandler(uploadReq);
      expect(uploadRes.status).toBe(202);
      const uploadData = await uploadRes.json();
      const docId = uploadData.document_id;
      expect(docId).toBeDefined();

      // 3. 백그라운드 파이프라인 비동기 완료 대기
      for (let i = 0; i < 20; i++) {
        const doc = db.documents.find((d) => d.id === docId);
        if (doc && doc.status === 'done') break;
        await new Promise((r) => setTimeout(r, 20));
      }

      // 4. GET /api/documents/[id] 상세 조회로 최종 저장 상태 확인
      const getReq = new NextRequest(`http://localhost:3000/api/documents/${docId}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${userToken}` },
      });
      const getRes = await getDocHandler(getReq, { params: Promise.resolve({ id: String(docId) }) });
      expect(getRes.status).toBe(200);

      const docData = await getRes.json();
      expect(docData.document.status).toBe('done');
      expect(docData.document.title).toBe('이산수학 입문');
      expect(docData.document.summary).toContain('명제논리와 집합론을 설명합니다');

      // 개념 및 엣지 확인
      expect(docData.graph.nodes).toHaveLength(3);
      expect(docData.graph.nodes[0].name).toBe('명제');
      expect(docData.graph.edges).toHaveLength(2);
      expect(docData.graph.edges[0].relation).toBe('prerequisite');
    });
  });

  describe('Claude API 실패 시 failed 상태 전환 확인', () => {
    it('Claude API 호출 중 에러 발생 시 documents.status가 failed로 갱신되어야 함', async () => {
      // 1. Claude API mock이 실패를 발생시키도록 설정
      mockAnalyzeDocumentText.mockRejectedValue(new Error('Claude API 과부하 503'));

      // 2. 문서 업로드
      const formData = new FormData();
      formData.append('file', new File(['임의 텍스트'], 'error_test.txt', { type: 'text/plain' }));

      const uploadReq = new NextRequest('http://localhost:3000/api/documents', {
        method: 'POST',
        headers: { Authorization: `Bearer ${userToken}` },
        body: formData,
      });

      const uploadRes = await uploadDocHandler(uploadReq);
      const uploadData = await uploadRes.json();
      const docId = uploadData.document_id;

      // 3. 백그라운드 파이프라인 비동기 실패 처리 대기
      for (let i = 0; i < 20; i++) {
        const doc = db.documents.find((d) => d.id === docId);
        if (doc && doc.status === 'failed') break;
        await new Promise((r) => setTimeout(r, 20));
      }

      // 4. 문서 조회 시 status가 failed인지 확인
      const doc = db.documents.find((d) => d.id === docId);
      expect(doc).toBeDefined();
      expect(doc?.status).toBe('failed');
    });

    it('Claude 응답이 max_tokens로 잘린 경우 구체적 오류와 함께 documents.status가 failed로 갱신되어야 함', async () => {
      // 1. Claude API mock이 max_tokens 길이 제한 오류를 발생시키도록 설정
      mockAnalyzeDocumentText.mockRejectedValue(
        new Error('응답이 길이 제한으로 잘렸습니다. (stop_reason: max_tokens)')
      );

      // 2. 문서 업로드
      const formData = new FormData();
      formData.append(
        'file',
        new File(['방대한 수학 문서 내용...'], 'truncated_doc.txt', { type: 'text/plain' })
      );

      const uploadReq = new NextRequest('http://localhost:3000/api/documents', {
        method: 'POST',
        headers: { Authorization: `Bearer ${userToken}` },
        body: formData,
      });

      const uploadRes = await uploadDocHandler(uploadReq);
      const uploadData = await uploadRes.json();
      const docId = uploadData.document_id;

      // 3. 백그라운드 파이프라인 비동기 실패 처리 대기
      for (let i = 0; i < 20; i++) {
        const doc = db.documents.find((d) => d.id === docId);
        if (doc && doc.status === 'failed') break;
        await new Promise((r) => setTimeout(r, 20));
      }

      // 4. 문서 조회 시 status가 failed인지 확인
      const doc = db.documents.find((d) => d.id === docId);
      expect(doc).toBeDefined();
      expect(doc?.status).toBe('failed');
    });
  });

  describe('runAnalysisPipeline 직접 호출 검증', () => {
    it('runAnalysisPipeline을 직접 호출하여 임의 텍스트 분석 및 DB 저장이 완결되는지 확인', async () => {
      mockAnalyzeDocumentText.mockResolvedValueOnce({
        summary: '직접 파이프라인 실행 요약문입니다.',
        concepts: [{ name: '직접개념', category: '해석학', description: '설명', page_number: 1 }],
        relations: [],
      });

      const docId = 999;
      db.documents.push({
        id: docId,
        user_id: userId,
        title: '직접 실행 문서',
        file_path: 'uploads/direct.txt',
        file_type: 'txt',
        domain: 'math',
        status: 'pending',
        summary: null,
        uploaded_at: new Date(),
      });

      await runAnalysisPipeline(docId, '직접 전달된 텍스트');

      const doc = db.documents.find((d) => d.id === docId);
      expect(doc?.status).toBe('done');
      expect(doc?.summary).toBe('직접 파이프라인 실행 요약문입니다.');
      const concepts = db.concepts.filter((c) => c.document_id === docId);
      expect(concepts).toHaveLength(1);
      expect(concepts[0].name).toBe('직접개념');
    });
  });

  describe('일일 분석 횟수 상한 (429 Too Many Requests)', () => {
    beforeEach(() => {
      process.env.DAILY_ANALYSIS_LIMIT = '5';
    });

    afterEach(() => {
      delete process.env.DAILY_ANALYSIS_LIMIT;
    });

    it('하루 분석 횟수가 상한(5)에 도달하면 429를 반환해야 함', async () => {
      // 5개의 문서를 미리 DB에 삽입 (오늘 날짜)
      for (let i = 0; i < 5; i++) {
        db.documents.push({
          id: 2000 + i,
          user_id: userId,
          title: `오늘 문서 ${i + 1}`,
          file_path: `uploads/today_${i}.txt`,
          file_type: 'txt',
          domain: 'math',
          status: 'done',
          summary: null,
          uploaded_at: new Date(),
        });
      }

      const formData = new FormData();
      formData.append('file', new File(['추가 텍스트'], 'extra.txt', { type: 'text/plain' }));

      const req = new NextRequest('http://localhost:3000/api/documents', {
        method: 'POST',
        headers: { Authorization: `Bearer ${userToken}` },
        body: formData,
      });

      const res = await uploadDocHandler(req);
      expect(res.status).toBe(429);
      const data = await res.json();
      expect(data.message).toContain('일일 문서 분석 한도');
    });
  });

  describe('빈 파일 업로드 시 400 Bad Request', () => {
    it('텍스트가 추출되지 않거나 공백인 파일 업로드 시 400을 반환하고 DB에 저장하지 않아야 함', async () => {
      const beforeCount = db.documents.length;

      const formData = new FormData();
      formData.append('file', new File([''], 'empty.txt', { type: 'text/plain' }));

      const req = new NextRequest('http://localhost:3000/api/documents', {
        method: 'POST',
        headers: { Authorization: `Bearer ${userToken}` },
        body: formData,
      });

      const res = await uploadDocHandler(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.message).toContain('텍스트를 추출할 수 없거나 빈 파일');
      expect(db.documents.length).toBe(beforeCount);
    });

    it('공백만 포함된 txt 파일 업로드 시 400을 반환해야 함', async () => {
      const formData = new FormData();
      formData.append('file', new File(['   \n\t  '], 'whitespace.txt', { type: 'text/plain' }));

      const req = new NextRequest('http://localhost:3000/api/documents', {
        method: 'POST',
        headers: { Authorization: `Bearer ${userToken}` },
        body: formData,
      });

      const res = await uploadDocHandler(req);
      expect(res.status).toBe(400);
    });
  });

  describe('md 파일 업로드 지원', () => {
    it('md (마크다운) 파일을 정상적으로 업로드하고 202를 반환해야 함', async () => {
      mockAnalyzeDocumentText.mockResolvedValueOnce({
        summary: '마크다운 문서 요약',
        concepts: [{ name: 'md개념', category: '이산수학', description: '마크다운 개념 설명', page_number: 1 }],
        relations: [],
      });

      const formData = new FormData();
      formData.append('file', new File(['# 제목\n본문 내용입니다.'], 'test.md', { type: 'text/markdown' }));

      const req = new NextRequest('http://localhost:3000/api/documents', {
        method: 'POST',
        headers: { Authorization: `Bearer ${userToken}` },
        body: formData,
      });

      const res = await uploadDocHandler(req);
      expect(res.status).toBe(202);
      const data = await res.json();
      expect(data.document_id).toBeDefined();
    });
  });

  describe('analyzing 상태 10분 초과 시 failed 정리 (zombie cleanup)', () => {
    it('GET /api/documents 호출 시 analyzing 상태가 10분 이상 지속된 문서를 failed로 전환해야 함', async () => {
      // 12분 전 analyzing 상태로 생성된 zombie 문서
      const twelveMinutesAgo = new Date(Date.now() - 12 * 60 * 1000);
      db.documents.push({
        id: 3000,
        user_id: userId,
        title: '좀비 문서',
        file_path: 'uploads/zombie.txt',
        file_type: 'txt',
        domain: 'math',
        status: 'analyzing',
        summary: null,
        uploaded_at: twelveMinutesAgo,
      });

      const req = new NextRequest('http://localhost:3000/api/documents', {
        method: 'GET',
        headers: { Authorization: `Bearer ${userToken}` },
      });

      await listDocsHandler(req);

      const zombie = db.documents.find((d) => d.id === 3000);
      expect(zombie?.status).toBe('failed');
    });

    it('analyzing 상태가 10분 미만이면 failed로 전환하지 않아야 함', async () => {
      // 3분 전 analyzing 상태 (아직 유효)
      const threeMinutesAgo = new Date(Date.now() - 3 * 60 * 1000);
      db.documents.push({
        id: 3001,
        user_id: userId,
        title: '진행 중 문서',
        file_path: 'uploads/inprogress.txt',
        file_type: 'txt',
        domain: 'math',
        status: 'analyzing',
        summary: null,
        uploaded_at: threeMinutesAgo,
      });

      const req = new NextRequest('http://localhost:3000/api/documents', {
        method: 'GET',
        headers: { Authorization: `Bearer ${userToken}` },
      });

      await listDocsHandler(req);

      const inProgress = db.documents.find((d) => d.id === 3001);
      expect(inProgress?.status).toBe('analyzing');
    });
  });
});
