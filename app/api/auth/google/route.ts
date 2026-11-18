import { NextRequest, NextResponse } from 'next/server';
import { generateOAuthState, buildGoogleAuthUrl, getAppOrigin } from '@/lib/googleAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || process.env.GOOGLE_REDIRECT_URL;
  const appOrigin = getAppOrigin(redirectUri, req.url);

  // 필수 환경변수가 누락된 경우 앱이 크래시되지 않고 안전하게 안내 에러로 리디렉션
  if (!clientId || !redirectUri) {
    console.error('Google OAuth 환경변수(GOOGLE_CLIENT_ID, GOOGLE_REDIRECT_URI)가 설정되지 않았습니다.');
    const errorUrl = new URL('/login?error=google_not_configured', appOrigin);
    const res = NextResponse.redirect(errorUrl, 302);
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }

  const state = generateOAuthState();
  const authUrl = buildGoogleAuthUrl({
    clientId,
    redirectUri,
    state,
  });

  const res = NextResponse.redirect(authUrl, 302);
  res.headers.set('Cache-Control', 'no-store');

  // OAuth CSRF 방지를 위한 state 쿠키 설정 (httpOnly, SameSite=Lax, 5분 만료)
  res.cookies.set('oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 300,
  });

  return res;
}
