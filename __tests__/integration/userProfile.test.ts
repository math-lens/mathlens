// __tests__/integration/userProfile.test.ts
import { NextRequest } from 'next/server';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

import { GET, PATCH } from '@/app/api/users/me/route';
import { PATCH as PATCH_PASSWORD } from '@/app/api/users/me/password/route';

// ────────────────────── In-Memory DB ──────────────────────
interface UserRow {
  id: number;
  email: string;
  nickname: string;
  password_hash: string;
  created_at: string;
}

const dbState: { users: UserRow[] } = { users: [] };

// Mock pool
const mockQuery = jest.fn().mockImplementation(async (sql: string, params: unknown[] = []) => {
  const s = sql.trim().toUpperCase();

  // SELECT password_hash (password change) — must be checked before generic user select
  if (s.startsWith('SELECT') && s.includes('PASSWORD_HASH') && s.includes('FROM USERS')) {
    const id = Number(params[0]);
    const user = dbState.users.find(u => u.id === id);
    return { rows: user ? [{ password_hash: user.password_hash }] : [] };
  }

  // SELECT users (profile / GET)
  if (s.startsWith('SELECT') && s.includes('FROM USERS') && s.includes('WHERE ID = $1')) {
    const id = Number(params[0]);
    const user = dbState.users.find(u => u.id === id);
    return { rows: user ? [{ id: user.id, email: user.email, nickname: user.nickname, created_at: user.created_at }] : [] };
  }

  // UPDATE nickname
  if (s.startsWith('UPDATE USERS SET NICKNAME')) {
    const [newNickname, userId] = params as [string, number];
    // simulate unique constraint (email is unique key; nickname may also be)
    const duplicate = dbState.users.find(u => u.nickname === newNickname && u.id !== userId);
    if (duplicate) {
      const err: Error & { code?: string } = new Error('duplicate key value violates unique constraint');
      err.code = '23505';
      throw err;
    }
    const user = dbState.users.find(u => u.id === userId);
    if (user) user.nickname = newNickname;
    return { rows: user ? [{ id: user.id, email: user.email, nickname: user.nickname }] : [] };
  }

  // UPDATE password_hash
  if (s.startsWith('UPDATE USERS SET PASSWORD_HASH')) {
    const [newHash, userId] = params as [string, number];
    const user = dbState.users.find(u => u.id === userId);
    if (user) user.password_hash = newHash;
    return { rows: [] };
  }

  // COUNT queries for stats
  if (s.startsWith('SELECT COUNT(*)') && s.includes('FROM DOCUMENTS')) return { rows: [{ count: '0' }] };
  if (s.startsWith('SELECT COUNT(*)') && s.includes('FROM SEARCH_LOGS')) return { rows: [{ count: '0' }] };
  if (s.startsWith('SELECT COUNT(*)') && s.includes('FROM BOOKMARKS')) return { rows: [{ count: '0' }] };
  if (s.startsWith('SELECT COUNT(*)') && s.includes('FROM CONCEPT_MASTERY')) return { rows: [{ count: '0' }] };

  return { rows: [] };
});

jest.mock('@/lib/db', () => ({
  __esModule: true,
  default: { query: (...args: unknown[]) => mockQuery(...args) },
}));

// ────────────────────── JWT Helper ──────────────────────
const SECRET = process.env.JWT_SECRET || 'test-secret';

function makeToken(userId: number): string {
  return jwt.sign({ userId, email: `user${userId}@test.com` }, SECRET, { expiresIn: '1h' });
}

function makeReq(method: string, body?: unknown, userId?: number): NextRequest {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (userId !== undefined) {
    headers['Authorization'] = `Bearer ${makeToken(userId)}`;
  }
  return new NextRequest('http://localhost/api/users/me', {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}

function makePasswordReq(body: unknown, userId?: number): NextRequest {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (userId !== undefined) {
    headers['Authorization'] = `Bearer ${makeToken(userId)}`;
  }
  return new NextRequest('http://localhost/api/users/me/password', {
    method: 'PATCH',
    headers,
    body: JSON.stringify(body),
  });
}

// ────────────────────── Setup ──────────────────────
beforeEach(async () => {
  dbState.users = [];
  mockQuery.mockClear();

  const hash1 = await bcrypt.hash('password123', 10);
  const hash2 = await bcrypt.hash('otherPass999', 10);
  dbState.users.push(
    { id: 1, email: 'user1@test.com', nickname: '사용자일', password_hash: hash1, created_at: new Date().toISOString() },
    { id: 2, email: 'user2@test.com', nickname: '사용자이', password_hash: hash2, created_at: new Date().toISOString() }
  );
});

// ═══════════════════════════════════════════════
//  닉네임 수정 (PATCH /api/users/me)
// ═══════════════════════════════════════════════

describe('PATCH /api/users/me - 닉네임 수정', () => {
  test('정상: 닉네임 변경 성공 (200)', async () => {
    const req = makeReq('PATCH', { nickname: '새닉네임' }, 1);
    const res = await PATCH(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.nickname).toBe('새닉네임');
    // DB에도 반영됐는지 확인
    expect(dbState.users.find(u => u.id === 1)?.nickname).toBe('새닉네임');
  });

  test('정상: 앞뒤 공백 trim 처리', async () => {
    const req = makeReq('PATCH', { nickname: '  공백테스트  ' }, 1);
    const res = await PATCH(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.nickname).toBe('공백테스트');
  });

  test('실패: 빈 문자열 닉네임 → 400', async () => {
    const req = makeReq('PATCH', { nickname: '' }, 1);
    const res = await PATCH(req);

    expect(res.status).toBe(400);
  });

  test('실패: 공백만인 닉네임 → 400', async () => {
    const req = makeReq('PATCH', { nickname: '   ' }, 1);
    const res = await PATCH(req);

    expect(res.status).toBe(400);
  });

  test('실패: 21자 이상 닉네임 → 400', async () => {
    const req = makeReq('PATCH', { nickname: '가'.repeat(21) }, 1);
    const res = await PATCH(req);

    expect(res.status).toBe(400);
  });

  test('실패: 비로그인 → 401', async () => {
    const req = makeReq('PATCH', { nickname: '새닉네임' });
    const res = await PATCH(req);

    expect(res.status).toBe(401);
  });

  test('정상: 변경 후 GET /api/users/me에서 반영 확인', async () => {
    // 닉네임 변경
    const patchReq = makeReq('PATCH', { nickname: '변경된이름' }, 1);
    await PATCH(patchReq);

    // GET으로 조회
    const getReq = makeReq('GET', undefined, 1);
    const getRes = await GET(getReq);
    const data = await getRes.json();

    expect(getRes.status).toBe(200);
    expect(data.nickname).toBe('변경된이름');
  });

  test('정상: 타인 계정에 영향 없음', async () => {
    // user1 닉네임 변경
    const req = makeReq('PATCH', { nickname: '변경됨' }, 1);
    await PATCH(req);

    // user2 닉네임은 그대로여야 함
    expect(dbState.users.find(u => u.id === 2)?.nickname).toBe('사용자이');
  });
});

// ═══════════════════════════════════════════════
//  비밀번호 변경 (PATCH /api/users/me/password)
// ═══════════════════════════════════════════════

describe('PATCH /api/users/me/password - 비밀번호 변경', () => {
  test('정상: 비밀번호 변경 성공 (200)', async () => {
    const req = makePasswordReq({
      current_password: 'password123',
      new_password: 'newSecure456!',
      confirm_password: 'newSecure456!',
    }, 1);
    const res = await PATCH_PASSWORD(req);

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.message).toContain('성공');
  });

  test('정상: 변경 후 새 비밀번호로 bcrypt 검증 성공', async () => {
    const req = makePasswordReq({
      current_password: 'password123',
      new_password: 'brand_new_pass',
      confirm_password: 'brand_new_pass',
    }, 1);
    await PATCH_PASSWORD(req);

    // 변경 후 DB hash가 새 비밀번호와 일치하는지 확인
    const updatedHash = dbState.users.find(u => u.id === 1)?.password_hash;
    expect(updatedHash).toBeDefined();
    const matches = await bcrypt.compare('brand_new_pass', updatedHash!);
    expect(matches).toBe(true);
  });

  test('정상: 변경 후 이전 비밀번호로 bcrypt 검증 실패(이전 비번 사용 불가 확인)', async () => {
    const req = makePasswordReq({
      current_password: 'password123',
      new_password: 'brand_new_pass',
      confirm_password: 'brand_new_pass',
    }, 1);
    await PATCH_PASSWORD(req);

    const updatedHash = dbState.users.find(u => u.id === 1)?.password_hash;
    expect(updatedHash).toBeDefined();
    const oldMatches = await bcrypt.compare('password123', updatedHash!);
    expect(oldMatches).toBe(false);
  });

  test('실패: 현재 비밀번호 틀림 → 400', async () => {
    const req = makePasswordReq({
      current_password: 'wrongPassword',
      new_password: 'newSecure456!',
      confirm_password: 'newSecure456!',
    }, 1);
    const res = await PATCH_PASSWORD(req);

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.message).toMatch(/비밀번호/);
  });

  test('실패: 새 비밀번호 7자 (8자 미만) → 400', async () => {
    const req = makePasswordReq({
      current_password: 'password123',
      new_password: 'short7!',
      confirm_password: 'short7!',
    }, 1);
    const res = await PATCH_PASSWORD(req);

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.message).toMatch(/8자/);
  });

  test('실패: 새 비밀번호와 확인 불일치 → 400', async () => {
    const req = makePasswordReq({
      current_password: 'password123',
      new_password: 'newSecure456!',
      confirm_password: 'differentConfirm!',
    }, 1);
    const res = await PATCH_PASSWORD(req);

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.message).toMatch(/일치/);
  });

  test('실패: 현재와 같은 새 비밀번호 → 400', async () => {
    const req = makePasswordReq({
      current_password: 'password123',
      new_password: 'password123',
      confirm_password: 'password123',
    }, 1);
    const res = await PATCH_PASSWORD(req);

    expect(res.status).toBe(400);
  });

  test('실패: 비로그인 → 401', async () => {
    const req = makePasswordReq({
      current_password: 'password123',
      new_password: 'newSecure456!',
      confirm_password: 'newSecure456!',
    });
    const res = await PATCH_PASSWORD(req);

    expect(res.status).toBe(401);
  });
});
