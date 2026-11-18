import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import jwt from 'jsonwebtoken';
import { parseGoogleUser, getAppOrigin } from '@/lib/googleAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  const cookieState = req.cookies.get('oauth_state')?.value;

  const redirectUri = process.env.GOOGLE_REDIRECT_URI || process.env.GOOGLE_REDIRECT_URL;
  const appOrigin = getAppOrigin(redirectUri, req.url);

  const createRedirect = (path: string) => {
    const res = NextResponse.redirect(new URL(path, appOrigin), 302);
    res.headers.set('Cache-Control', 'no-store');
    // 사용된 OAuth state 쿠키 즉시 삭제
    res.cookies.set('oauth_state', '', {
      path: '/',
      maxAge: 0,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });
    return res;
  };

  // 1. state 불일치, 구글 에러 응답, 인가 코드 누락 방어
  if (error || !code || !state || !cookieState || state !== cookieState) {
    return createRedirect('/login?error=google');
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret || !redirectUri) {
    console.error('Google OAuth 필수 환경변수가 누락되었습니다.');
    return createRedirect('/login?error=google');
  }

  try {
    // 2. 인가 코드를 Google 토큰으로 교환 (서버 사이드 fetch)
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      return createRedirect('/login?error=google');
    }

    const tokenData = await tokenRes.json();
    const googleAccessToken = tokenData.access_token;
    if (!googleAccessToken) {
      return createRedirect('/login?error=google');
    }

    // 3. Google UserInfo API 호출 (이메일 및 프로필 조회)
    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: {
        Authorization: `Bearer ${googleAccessToken}`,
      },
    });

    if (!userRes.ok) {
      return createRedirect('/login?error=google');
    }

    const rawProfile = await userRes.json();
    const profile = parseGoogleUser(rawProfile);

    // 4. 기존 계정 연동 또는 신규 계정 생성
    // 동일한 google_id 또는 소문자 정규화된 email 조회
    const existing = await pool.query(
      'SELECT id, email, nickname, google_id FROM users WHERE google_id = $1 OR email = $2',
      [profile.sub, profile.email]
    );

    let user = existing.rows[0];

    if (user) {
      // 기존 계정이 있고 google_id가 미연결 상태라면 연동 갱신
      if (!user.google_id) {
        await pool.query('UPDATE users SET google_id = $1 WHERE id = $2', [
          profile.sub,
          user.id,
        ]);
        user.google_id = profile.sub;
      }
    } else {
      // 신규 계정 생성 (비밀번호는 NULL)
      const inserted = await pool.query(
        'INSERT INTO users (email, password_hash, nickname, google_id) VALUES ($1, NULL, $2, $3) RETURNING id, email, nickname, google_id',
        [profile.email, profile.name, profile.sub]
      );
      user = inserted.rows[0];
    }

    // 5. MathLens 서비스용 JWT 발급
    const jwtSecret = process.env.JWT_SECRET!;
    const accessToken = jwt.sign(
      { userId: user.id, email: user.email },
      jwtSecret,
      { expiresIn: '1h' }
    );
    const refreshToken = jwt.sign(
      { userId: user.id },
      jwtSecret,
      { expiresIn: '7d' }
    );

    // 6. 브릿지 페이지(/auth/callback)로 302 리디렉션 (토큰은 해시(#)로만 전달, 쿼리스트링 미사용)
    return createRedirect(
      `/auth/callback#access_token=${encodeURIComponent(accessToken)}&refresh_token=${encodeURIComponent(refreshToken)}`
    );
  } catch {
    // 보안: 로그에 토큰이나 민감 정보는 출력하지 않음
    console.error('Google OAuth 인증 처리 중 오류 발생');
    return createRedirect('/login?error=google');
  }
}
