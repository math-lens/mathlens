import { NextRequest } from 'next/server';

interface UserRow {
  id: number;
  email: string;
  nickname: string;
  password_hash: string | null;
  google_id: string | null;
}

const mockDbState: { users: UserRow[] } = { users: [] };

jest.mock('@/lib/db', () => ({
  __esModule: true,
  default: {
    query: jest.fn(async (sql: string, params: unknown[] = []) => {
      const s = sql.trim().toUpperCase();

      // SELECT users WHERE google_id = $1 OR email = $2
      if (s.includes('FROM USERS WHERE GOOGLE_ID = $1 OR EMAIL = $2')) {
        const [googleId, email] = params as [string, string];
        const user = mockDbState.users.find(
          (u) => (googleId && u.google_id === googleId) || u.email === email
        );
        return { rows: user ? [{ ...user }] : [] };
      }

      // SELECT * FROM users WHERE email = $1 (login)
      if (s.includes('SELECT * FROM USERS WHERE EMAIL = $1')) {
        const [email] = params as [string];
        const user = mockDbState.users.find((u) => u.email === email);
        return { rows: user ? [{ ...user }] : [] };
      }

      // UPDATE users SET google_id = $1 WHERE id = $2
      if (s.includes('UPDATE USERS SET GOOGLE_ID = $1 WHERE ID = $2')) {
        const [googleId, id] = params as [string, number];
        const user = mockDbState.users.find((u) => u.id === id);
        if (user) {
          user.google_id = googleId;
        }
        return { rows: user ? [{ ...user }] : [] };
      }

      // INSERT INTO users (email, password_hash, nickname, google_id) VALUES ($1, NULL, $2, $3)
      if (s.includes('INSERT INTO USERS')) {
        const [email, nickname, googleId] = params as [
          string,
          string,
          string
        ];
        const newUser: UserRow = {
          id: mockDbState.users.length + 1,
          email,
          nickname,
          password_hash: null,
          google_id: googleId || null,
        };
        mockDbState.users.push(newUser);
        return { rows: [{ ...newUser }] };
      }

      return { rows: [] };
    }),
  },
}));

import { GET as googleAuthRoute } from '@/app/api/auth/google/route';
import { GET as googleCallbackRoute } from '@/app/api/auth/google/callback/route';
import { POST as loginRoute } from '@/app/api/auth/login/route';

describe('Google OAuth 통합 테스트', () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDbState.users = [];
    process.env = {
      ...originalEnv,
      JWT_SECRET: 'test_jwt_secret_key_123',
      GOOGLE_CLIENT_ID: 'mock_client_id.apps.googleusercontent.com',
      GOOGLE_CLIENT_SECRET: 'mock_client_secret',
      GOOGLE_REDIRECT_URI: 'http://localhost:3000/api/auth/google/callback',
    };
  });

  afterEach(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
  });

  describe('GET /api/auth/google', () => {
    it('Google 인증 URL로 리디렉션하고 oauth_state 쿠키를 설정해야 한다', async () => {
      const req = new NextRequest('http://localhost:3000/api/auth/google');
      const res = await googleAuthRoute(req);

      expect(res.status).toBe(302);
      const location = res.headers.get('location') || '';
      expect(location.startsWith('https://accounts.google.com/o/oauth2/v2/auth?')).toBe(true);
      expect(location).toContain('client_id=mock_client_id');

      const setCookie = res.headers.get('set-cookie') || '';
      expect(setCookie).toContain('oauth_state=');
      expect(res.headers.get('cache-control')).toBe('no-store');
    });

    it('필수 환경변수가 누락되면 /login?error=google_not_configured 로 안전하게 리디렉션해야 한다', async () => {
      delete process.env.GOOGLE_CLIENT_ID;
      process.env.GOOGLE_REDIRECT_URI = 'https://mathlens-tvs5.onrender.com/api/auth/google/callback';
      const req = new NextRequest('http://localhost:10000/api/auth/google');
      const res = await googleAuthRoute(req);

      expect(res.status).toBe(302);
      const location = res.headers.get('location') || '';
      expect(
        location.startsWith('https://mathlens-tvs5.onrender.com/login?error=google_not_configured')
      ).toBe(true);
    });
  });

  describe('GET /api/auth/google/callback', () => {
    it('state가 불일치하거나 누락된 경우 /login?error=google 로 리디렉션하고 쿠키를 삭제해야 한다', async () => {
      const req = new NextRequest(
        'http://localhost:3000/api/auth/google/callback?code=mock_code&state=wrong_state',
        {
          headers: {
            cookie: 'oauth_state=expected_state',
          },
        }
      );

      const res = await googleCallbackRoute(req);
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toContain('/login?error=google');
      const setCookie = res.headers.get('set-cookie') || '';
      expect(setCookie).toContain('oauth_state=;');
    });

    it('Google 서버 응답에서 error 파라미터가 포함된 경우 로그인 에러로 리디렉션해야 한다', async () => {
      const req = new NextRequest(
        'http://localhost:3000/api/auth/google/callback?error=access_denied&state=matched_state',
        {
          headers: {
            cookie: 'oauth_state=matched_state',
          },
        }
      );

      const res = await googleCallbackRoute(req);
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toContain('/login?error=google');
    });

    it('email_verified가 false인 경우 인증을 거부하고 /login?error=google 로 리디렉션해야 한다', async () => {
      global.fetch = jest
        .fn()
        // 1) token response
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ access_token: 'google_token_123' }),
        } as unknown as Response)
        // 2) userinfo response
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            email: 'unverified@mathlens.test',
            email_verified: false,
            name: 'Unverified User',
            sub: 'sub_unverified_1',
          }),
        } as unknown as Response);

      const req = new NextRequest(
        'http://localhost:3000/api/auth/google/callback?code=mock_code&state=valid_state',
        {
          headers: {
            cookie: 'oauth_state=valid_state',
          },
        }
      );

      const res = await googleCallbackRoute(req);
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toContain('/login?error=google');
    });

    it('request URL이 내부 프록시 주소(http://localhost:10000/...)이어도 Location 헤더는 GOOGLE_REDIRECT_URI의 origin(https://mathlens-tvs5.onrender.com)으로 시작해야 한다', async () => {
      process.env.GOOGLE_REDIRECT_URI = 'https://mathlens-tvs5.onrender.com/api/auth/google/callback';

      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ access_token: 'google_token_render_test' }),
        } as unknown as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            email: 'render_user@mathlens.test',
            email_verified: true,
            name: '배포테스트',
            sub: 'google_sub_render_10000',
          }),
        } as unknown as Response);

      // Render 리버스 프록시 환경처럼 내부 컨테이너 주소(localhost:10000)로 들어온 요청 모사
      const req = new NextRequest(
        'http://localhost:10000/api/auth/google/callback?code=mock_code&state=valid_state',
        {
          headers: {
            cookie: 'oauth_state=valid_state',
          },
        }
      );

      const res = await googleCallbackRoute(req);
      expect(res.status).toBe(302);

      const location = res.headers.get('location') || '';
      expect(
        location.startsWith('https://mathlens-tvs5.onrender.com/auth/callback#')
      ).toBe(true);
    });

    it('신규 사용자 로그인 시 계정을 생성하고 /auth/callback 해시(#)로 토큰을 전달해야 한다', async () => {
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ access_token: 'google_token_456' }),
        } as unknown as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            email: 'NewStudent@Mathlens.Test',
            email_verified: true,
            name: '새로운학생',
            sub: 'google_sub_new_user',
          }),
        } as unknown as Response);

      const req = new NextRequest(
        'http://localhost:3000/api/auth/google/callback?code=mock_code&state=valid_state',
        {
          headers: {
            cookie: 'oauth_state=valid_state',
          },
        }
      );

      const res = await googleCallbackRoute(req);
      expect(res.status).toBe(302);

      const location = res.headers.get('location') || '';
      expect(location).toContain('/auth/callback#');
      expect(location).toContain('access_token=');
      expect(location).toContain('refresh_token=');
      expect(res.headers.get('cache-control')).toBe('no-store');

      // DB에 소문자 정규화된 이메일과 google_id로 생성되었는지 검증
      const createdUser = mockDbState.users.find(
        (u) => u.email === 'newstudent@mathlens.test'
      );
      expect(createdUser).toBeDefined();
      expect(createdUser?.google_id).toBe('google_sub_new_user');
      expect(createdUser?.password_hash).toBeNull();
      expect(createdUser?.nickname).toBe('새로운학생');
    });

    it('동일한 이메일의 기존 계정이 있을 경우 google_id를 연동하고 로그인시켜야 한다', async () => {
      // 기존 비밀번호 계정 존재
      mockDbState.users.push({
        id: 99,
        email: 'existing@mathlens.test',
        nickname: '기존유저',
        password_hash: 'hashed_password_abc',
        google_id: null,
      });

      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ access_token: 'google_token_789' }),
        } as unknown as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            email: 'EXISTING@mathlens.test',
            email_verified: true,
            name: '구글이름',
            sub: 'google_sub_linked_99',
          }),
        } as unknown as Response);

      const req = new NextRequest(
        'http://localhost:3000/api/auth/google/callback?code=mock_code&state=valid_state',
        {
          headers: {
            cookie: 'oauth_state=valid_state',
          },
        }
      );

      const res = await googleCallbackRoute(req);
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toContain('/auth/callback#');

      // 기존 유저의 google_id가 연동되었는지 검증
      const updatedUser = mockDbState.users.find((u) => u.id === 99);
      expect(updatedUser?.google_id).toBe('google_sub_linked_99');
      // 기존 닉네임과 비밀번호는 보존되어야 함
      expect(updatedUser?.nickname).toBe('기존유저');
      expect(updatedUser?.password_hash).toBe('hashed_password_abc');
    });
  });

  describe('POST /api/auth/login 방어 로직 검증', () => {
    it('password_hash가 NULL인 소셜 로그인 계정으로 비밀번호 로그인 시 500이 아닌 401을 반환해야 한다', async () => {
      mockDbState.users.push({
        id: 101,
        email: 'social_only@mathlens.test',
        nickname: '소셜전용',
        password_hash: null,
        google_id: 'sub_101',
      });

      const req = new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'social_only@mathlens.test',
          password: 'AnyPassword123!',
        }),
      });

      const res = await loginRoute(req);
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.message).toBe('이메일 또는 비밀번호가 올바르지 않습니다.');
    });
  });
});
