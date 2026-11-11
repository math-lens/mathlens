import { NextRequest } from 'next/server';
import jwt from 'jsonwebtoken';
import { GET } from '@/app/api/users/me/activities/route';

interface ActivityRow {
  userId: number;
  type: string;
  action: string;
  title: string;
  created_at: string;
  link: string | null;
}

const mockDbState: { activities: ActivityRow[] } = {
  activities: [],
};

const mockQuery = jest.fn().mockImplementation(async (sql: string, params: unknown[] = []) => {
  const s = sql.trim().toUpperCase();

  // 활동 히스토리 조회
  if (s.includes('COMBINED_ACTIVITIES')) {
    const userId = Number(params[0]);
    // 오직 본인(userId)의 활동만 필터링
    const userActivities = mockDbState.activities
      .filter(a => a.userId === userId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 10);

    return {
      rows: userActivities.map(a => ({
        type: a.type,
        action: a.action,
        title: a.title,
        created_at: a.created_at,
        link: a.link,
      })),
    };
  }

  return { rows: [] };
});

jest.mock('@/lib/db', () => ({
  __esModule: true,
  default: { query: (...args: unknown[]) => mockQuery(...args) },
}));

const SECRET = 'test-secret';
process.env.JWT_SECRET = SECRET;

function makeToken(userId: number, email = 'user@test.com'): string {
  return jwt.sign({ userId, email }, SECRET, { expiresIn: '1h' });
}

function makeRequest(token?: string): NextRequest {
  const headers = new Headers();
  if (token) {
    headers.set('authorization', `Bearer ${token}`);
  }
  return new NextRequest('http://localhost:3000/api/users/me/activities', {
    method: 'GET',
    headers,
  });
}

describe('GET /api/users/me/activities - 최근 활동 조회', () => {
  beforeEach(() => {
    mockDbState.activities = [];
    mockQuery.mockClear();
  });

  test('비로그인(토큰 없음) 요청 시 401 반환', async () => {
    const req = makeRequest();
    const res = await GET(req);
    expect(res.status).toBe(401);
    const data = await res.json();
    expect(data.message).toBe('인증이 필요합니다.');
  });

  test('유효하지 않은 토큰 요청 시 401 반환', async () => {
    const req = makeRequest('invalid-token-value');
    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  test('로그인한 사용자의 본인 활동만 반환하고 타 사용자의 활동은 제외', async () => {
    const user1Id = 101;
    const user2Id = 202;

    mockDbState.activities = [
      {
        userId: user1Id,
        type: 'document',
        action: '분석 완료',
        title: 'User1 문서.pdf',
        created_at: '2026-11-11T10:00:00Z',
        link: '/analysis?id=1',
      },
      {
        userId: user2Id,
        type: 'document',
        action: '분석 완료',
        title: 'User2 문서.pdf',
        created_at: '2026-11-11T10:30:00Z',
        link: '/analysis?id=2',
      },
      {
        userId: user1Id,
        type: 'search',
        action: '검색',
        title: '미적분학',
        created_at: '2026-11-11T11:00:00Z',
        link: '/search?q=미적분학',
      },
    ];

    const token = makeToken(user1Id);
    const req = makeRequest(token);
    const res = await GET(req);

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.activities).toBeDefined();
    expect(data.activities).toHaveLength(2);

    // 타 사용자(user2Id)의 활동이 포함되지 않았는지 확인
    const titles = data.activities.map((a: { title: string }) => a.title);
    expect(titles).toContain('User1 문서.pdf');
    expect(titles).toContain('미적분학');
    expect(titles).not.toContain('User2 문서.pdf');

    // 검색어 URL 인코딩 확인
    const searchItem = data.activities.find((a: { type: string }) => a.type === 'search');
    expect(searchItem.link).toBe(`/search?q=${encodeURIComponent('미적분학')}`);
  });

  test('활동이 없는 경우 빈 배열 반환', async () => {
    const token = makeToken(999);
    const req = makeRequest(token);
    const res = await GET(req);

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.activities).toEqual([]);
  });

  test('퀴즈 정복 판정 SQL이 80점이 아닌 PASS_THRESHOLD(2) 정답 개수 기준으로 작성되어야 함', async () => {
    const token = makeToken(101);
    const req = makeRequest(token);
    await GET(req);

    expect(mockQuery).toHaveBeenCalled();
    const executedSql = mockQuery.mock.calls[0][0];
    
    // 80점 하드코딩이 아닌 PASS_THRESHOLD(2) 기준인지 검증
    expect(executedSql).not.toContain('qa.score >= 80');
    expect(executedSql).toMatch(/qa\.score\s*>=\s*2/);
  });
});
