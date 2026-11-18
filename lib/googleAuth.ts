import crypto from 'crypto';

export interface GoogleAuthUrlOptions {
  clientId: string;
  redirectUri: string;
  state: string;
}

export interface GoogleUserProfile {
  email: string;
  email_verified: boolean;
  name: string;
  sub: string;
}

export interface ParsedOAuthTokens {
  access_token: string | null;
  refresh_token: string | null;
}

/**
 * 배포 환경(리버스 프록시 등)에서 올바른 애플리케이션 origin을 추출하는 함수.
 * GOOGLE_REDIRECT_URI 환경변수의 origin(new URL(redirectUri).origin)을 우선 사용하며,
 * 환경변수가 없거나 URL 형식이 아니면 요청 URL(fallbackUrl)의 origin으로 폴백한다.
 * 절대 예외를 던지지 않는다.
 */
export function getAppOrigin(
  redirectUri?: string | null,
  fallbackUrl?: string | null
): string {
  if (redirectUri && typeof redirectUri === 'string') {
    try {
      const parsed = new URL(redirectUri);
      if (parsed.origin && parsed.origin !== 'null') {
        return parsed.origin;
      }
    } catch {
      // 잘못된 URL 형식이면 폴백으로 진행
    }
  }

  if (fallbackUrl && typeof fallbackUrl === 'string') {
    try {
      const parsed = new URL(fallbackUrl);
      if (parsed.origin && parsed.origin !== 'null') {
        return parsed.origin;
      }
    } catch {
      // fallbackUrl도 유효하지 않은 경우 안전한 기본값 반환
    }
  }

  return 'http://localhost:3000';
}

/**
 * CSRF 방지를 위한 안전한 랜덤 state 문자열 생성
 */
export function generateOAuthState(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Google OAuth 2.0 Authorization URL 생성
 */
export function buildGoogleAuthUrl(options: GoogleAuthUrlOptions): string {
  const { clientId, redirectUri, state } = options;

  if (!clientId || !redirectUri || !state) {
    throw new Error('clientId, redirectUri, state는 필수 값입니다.');
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'online',
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

/**
 * Google userinfo 또는 id_token에서 전달받은 사용자 정보 검증 및 정규화
 */
export function parseGoogleUser(data: {
  email?: unknown;
  email_verified?: unknown;
  name?: unknown;
  sub?: unknown;
}): GoogleUserProfile {
  if (typeof data.email !== 'string' || !data.email.trim()) {
    throw new Error('유효하지 않은 이메일입니다.');
  }

  const isVerified =
    data.email_verified === true || data.email_verified === 'true';
  if (!isVerified) {
    throw new Error('이메일 인증이 완료되지 않았습니다.');
  }

  if (typeof data.sub !== 'string' || !data.sub.trim()) {
    throw new Error('Google 사용자 식별자(sub)가 없습니다.');
  }

  const normalizedEmail = data.email.trim().toLowerCase();
  const rawName = typeof data.name === 'string' ? data.name.trim() : '';
  const fallbackName = normalizedEmail.split('@')[0] || '사용자';

  return {
    email: normalizedEmail,
    email_verified: true,
    name: rawName || fallbackName,
    sub: data.sub.trim(),
  };
}

/**
 * 브릿지 페이지에서 URL hash(#access_token=...&refresh_token=...)를 파싱
 */
export function parseOAuthHash(hash: string): ParsedOAuthTokens {
  if (!hash || typeof hash !== 'string') {
    return { access_token: null, refresh_token: null };
  }

  const cleanHash = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!cleanHash.trim()) {
    return { access_token: null, refresh_token: null };
  }

  const params = new URLSearchParams(cleanHash);
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');

  return {
    access_token: access_token?.trim() || null,
    refresh_token: refresh_token?.trim() || null,
  };
}
