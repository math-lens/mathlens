// __tests__/integration/dashboard.test.ts
import { NextRequest } from 'next/server';
import jwt from 'jsonwebtoken';

// ────────────────────── In-Memory DB ──────────────────────
interface Document {
  id: number;
  user_id: number;
  title: string;
  status: string;
  uploaded_at: string;
}
interface Concept {
  id: number;
  document_id: number;
  name: string;
  category: string;
}
interface Relation {
  from_concept_id: number;
  to_concept_id: number;
  relation_type: string;
  weight: number;
  document_id: number;
}

const db = {
  documents: [] as Document[],
  concepts: [] as Concept[],
  relations: [] as Relation[],
};

const mockQuery = jest.fn().mockImplementation(async (sql: string, params: unknown[] = []) => {
  const s = sql.trim().toUpperCase();

  // 최신 done 문서 1건 (ORDER BY UPLOADED_AT DESC LIMIT 1)
  if (
    s.includes("STATUS = 'DONE'") &&
    s.includes('ORDER BY UPLOADED_AT DESC') &&
    s.includes('LIMIT 1')
  ) {
    const userId = Number(params[0]);
    const doneDocs = db.documents
      .filter(d => d.user_id === userId && d.status === 'done')
      .sort((a, b) => new Date(b.uploaded_at).getTime() - new Date(a.uploaded_at).getTime());
    return { rows: doneDocs.slice(0, 1).map(d => ({ id: d.id, title: d.title })) };
  }

  // 모든 done 문서 ID (LIMIT 없음)
  if (s.includes("STATUS = 'DONE'") && !s.includes('LIMIT')) {
    const userId = Number(params[0]);
    const ids = db.documents
      .filter(d => d.user_id === userId && d.status === 'done')
      .map(d => ({ id: d.id }));
    return { rows: ids };
  }

  // 단일 문서 노드 조회 (WHERE DOCUMENT_ID = $1, ANY 없음)
  if (
    s.includes('FROM MATH_CONCEPTS') &&
    s.includes('WHERE DOCUMENT_ID = $1') &&
    !s.includes('ANY')
  ) {
    const docId = Number(params[0]);
    return { rows: db.concepts.filter(c => c.document_id === docId) };
  }

  // 단일 문서 엣지 조회 (WHERE MC.DOCUMENT_ID = $1, ANY 없음)
  if (
    s.includes('FROM CONCEPT_RELATIONS') &&
    s.includes('WHERE MC.DOCUMENT_ID = $1') &&
    !s.includes('ANY')
  ) {
    const docId = Number(params[0]);
    return {
      rows: db.relations
        .filter(r => r.document_id === docId)
        .map(r => ({
          from: r.from_concept_id,
          to: r.to_concept_id,
          relation: r.relation_type,
          weight: r.weight,
        })),
    };
  }

  // 다중 문서 노드 조회 (ANY)
  if (s.includes('FROM MATH_CONCEPTS') && s.includes('ANY')) {
    const docIds = params[0] as number[];
    return {
      rows: db.concepts
        .filter(c => docIds.includes(c.document_id))
        .map(c => ({ document_id: c.document_id, id: c.id, name: c.name })),
    };
  }

  // 다중 문서 엣지 조회 (ANY)
  if (s.includes('FROM CONCEPT_RELATIONS') && s.includes('ANY')) {
    const docIds = params[0] as number[];
    return {
      rows: db.relations
        .filter(r => docIds.includes(r.document_id))
        .map(r => ({ document_id: r.document_id, from: r.from_concept_id, to: r.to_concept_id })),
    };
  }

  return { rows: [] };
});

jest.mock('@/lib/db', () => ({
  __esModule: true,
  default: { query: (...args: unknown[]) => mockQuery(...args) },
}));

jest.mock('@/lib/auth', () => ({
  __esModule: true,
  verifyToken: jest.fn(),
  unauthorized: () =>
    new Response(JSON.stringify({ message: '인증이 필요합니다.' }), { status: 401 }),
}));

// mock 선언 후 import
import { GET } from '@/app/api/dashboard/route';
import { verifyToken } from '@/lib/auth';

const JWT_SECRET = 'test-secret';
process.env.JWT_SECRET = JWT_SECRET;

function makeToken(userId: number): string {
  return jwt.sign({ userId, email: `user${userId}@test.com` }, JWT_SECRET);
}

function makeReq(token?: string): NextRequest {
  return new NextRequest('http://localhost/api/dashboard', {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

// ─────────────────────────── Tests ───────────────────────────
describe('GET /api/dashboard - 대시보드 API 통합 테스트', () => {
  beforeEach(() => {
    db.documents = [];
    db.concepts = [];
    db.relations = [];
    mockQuery.mockClear();
    (verifyToken as jest.Mock).mockReset();
  });

  it('비로그인 시 401을 반환해야 함', async () => {
    (verifyToken as jest.Mock).mockReturnValue(null);
    const res = await GET(makeReq());
    expect(res.status).toBe(401);
  });

  it('done 문서가 없으면 latestDoneDoc: null, 빈 그래프/allDoneGraphs를 반환해야 함', async () => {
    (verifyToken as jest.Mock).mockReturnValue({ userId: 1, email: 'a@test.com' });
    db.documents = [
      { id: 1, user_id: 1, title: '분석중 문서', status: 'analyzing', uploaded_at: '2026-11-01T00:00:00Z' },
    ];

    const res = await GET(makeReq(makeToken(1)));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.latestDoneDoc).toBeNull();
    expect(data.latestDoneGraph.nodes).toHaveLength(0);
    expect(data.allDoneGraphs).toHaveLength(0);
  });

  it('본인의 가장 최근 done 문서 그래프를 반환해야 함', async () => {
    (verifyToken as jest.Mock).mockReturnValue({ userId: 2, email: 'b@test.com' });
    db.documents = [
      { id: 10, user_id: 2, title: '오래된 문서', status: 'done', uploaded_at: '2026-10-01T00:00:00Z' },
      { id: 11, user_id: 2, title: '최신 문서', status: 'done', uploaded_at: '2026-11-05T00:00:00Z' },
    ];
    db.concepts = [
      { id: 101, document_id: 11, name: '행렬', category: '선형대수' },
      { id: 102, document_id: 11, name: '벡터', category: '선형대수' },
      { id: 201, document_id: 10, name: '극한', category: '미적분' },
    ];
    db.relations = [
      {
        from_concept_id: 101,
        to_concept_id: 102,
        relation_type: 'related',
        weight: 0.9,
        document_id: 11,
      },
    ];

    const res = await GET(makeReq(makeToken(2)));
    expect(res.status).toBe(200);
    const data = await res.json();

    // 최신 문서(id=11)의 그래프
    expect(data.latestDoneDoc.id).toBe(11);
    expect(data.latestDoneDoc.title).toBe('최신 문서');
    expect(data.latestDoneGraph.nodes).toHaveLength(2);
    expect(data.latestDoneGraph.edges).toHaveLength(1);
  });

  it('본인 데이터만 반환하고 타인 문서는 포함되지 않아야 함', async () => {
    (verifyToken as jest.Mock).mockReturnValue({ userId: 3, email: 'c@test.com' });
    db.documents = [
      { id: 20, user_id: 3, title: '내 문서', status: 'done', uploaded_at: '2026-11-01T00:00:00Z' },
      { id: 99, user_id: 999, title: '남의 문서', status: 'done', uploaded_at: '2026-11-10T00:00:00Z' },
    ];
    db.concepts = [
      { id: 301, document_id: 20, name: '적분', category: '미적분' },
      { id: 901, document_id: 99, name: '악성개념', category: '기타' },
    ];
    db.relations = [];

    const res = await GET(makeReq(makeToken(3)));
    expect(res.status).toBe(200);
    const data = await res.json();

    // 내 문서(id=20)만 선택됨
    expect(data.latestDoneDoc.id).toBe(20);
    // 타인 개념은 allDoneGraphs에 없어야 함 — user_id=3의 done 문서 id=[20] 만 쿼리되므로
    // db.concepts 중 document_id=99는 ANY([20])에 포함되지 않음
    const allNames: string[] = data.allDoneGraphs.flatMap(
      (g: { nodes: { name: string }[] }) => g.nodes.map((n: { name: string }) => n.name)
    );
    expect(allNames).not.toContain('악성개념');
    expect(allNames).toContain('적분');
  });

  it('여러 done 문서가 있으면 allDoneGraphs에 모두 포함되어야 함', async () => {
    (verifyToken as jest.Mock).mockReturnValue({ userId: 4, email: 'd@test.com' });
    db.documents = [
      { id: 30, user_id: 4, title: '문서A', status: 'done', uploaded_at: '2026-11-01T00:00:00Z' },
      { id: 31, user_id: 4, title: '문서B', status: 'done', uploaded_at: '2026-11-02T00:00:00Z' },
    ];
    db.concepts = [
      { id: 401, document_id: 30, name: '확률', category: '통계' },
      { id: 501, document_id: 31, name: '통계', category: '통계' },
    ];
    db.relations = [];

    const res = await GET(makeReq(makeToken(4)));
    expect(res.status).toBe(200);
    const data = await res.json();

    expect(data.allDoneGraphs).toHaveLength(2);
  });
});
