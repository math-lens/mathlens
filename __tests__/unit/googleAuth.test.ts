import {
  generateOAuthState,
  buildGoogleAuthUrl,
  parseGoogleUser,
  parseOAuthHash,
  getAppOrigin,
} from '@/lib/googleAuth';

describe('googleAuth 유틸리티 단위 테스트', () => {
  describe('getAppOrigin', () => {
    it('GOOGLE_REDIRECT_URI가 주어지면 해당 URL의 origin을 반환해야 한다', () => {
      const origin = getAppOrigin(
        'https://mathlens-tvs5.onrender.com/api/auth/google/callback',
        'http://localhost:10000/api/auth/google/callback'
      );
      expect(origin).toBe('https://mathlens-tvs5.onrender.com');
    });

    it('GOOGLE_REDIRECT_URI가 없을 때 request URL의 origin으로 폴백해야 한다', () => {
      const origin = getAppOrigin(undefined, 'http://localhost:10000/api/auth/google/callback');
      expect(origin).toBe('http://localhost:10000');
    });

    it('GOOGLE_REDIRECT_URI가 null이거나 빈 문자열일 때 request URL의 origin으로 폴백해야 한다', () => {
      expect(getAppOrigin(null, 'http://localhost:10000/api/auth/google/callback')).toBe(
        'http://localhost:10000'
      );
      expect(getAppOrigin('', 'https://custom-domain.com/path')).toBe('https://custom-domain.com');
    });

    it('GOOGLE_REDIRECT_URI가 잘못된 URL 형식이어도 에러를 던지지 않고 request URL의 origin으로 폴백해야 한다', () => {
      expect(() =>
        getAppOrigin('invalid-url-string', 'http://localhost:10000/api/auth/google/callback')
      ).not.toThrow();

      const origin = getAppOrigin(
        'invalid-url-string',
        'http://localhost:10000/api/auth/google/callback'
      );
      expect(origin).toBe('http://localhost:10000');
    });

    it('환경변수와 request URL 모두 유효하지 않은 경우 기본 로컬 origin을 반환해야 한다', () => {
      expect(getAppOrigin(undefined, undefined)).toBe('http://localhost:3000');
      expect(getAppOrigin('invalid', 'also-invalid')).toBe('http://localhost:3000');
    });
  });
  describe('generateOAuthState', () => {
    it('64자의 16진수 랜덤 문자열을 생성해야 한다', () => {
      const state1 = generateOAuthState();
      const state2 = generateOAuthState();

      expect(typeof state1).toBe('string');
      expect(state1).toHaveLength(64);
      expect(/^[0-9a-f]+$/.test(state1)).toBe(true);
      expect(state1).not.toBe(state2);
    });
  });

  describe('buildGoogleAuthUrl', () => {
    it('올바른 쿼리 파라미터를 포함한 Google OAuth URL을 생성해야 한다', () => {
      const url = buildGoogleAuthUrl({
        clientId: 'test-client-id.apps.googleusercontent.com',
        redirectUri: 'http://localhost:3000/api/auth/google/callback',
        state: 'random-state-12345',
      });

      expect(url.startsWith('https://accounts.google.com/o/oauth2/v2/auth?')).toBe(true);
      const parsed = new URL(url);
      expect(parsed.searchParams.get('client_id')).toBe('test-client-id.apps.googleusercontent.com');
      expect(parsed.searchParams.get('redirect_uri')).toBe('http://localhost:3000/api/auth/google/callback');
      expect(parsed.searchParams.get('response_type')).toBe('code');
      expect(parsed.searchParams.get('scope')).toBe('openid email profile');
      expect(parsed.searchParams.get('state')).toBe('random-state-12345');
      expect(parsed.searchParams.get('access_type')).toBe('online');
    });

    it('필수 인자가 누락된 경우 예외를 발생시켜야 한다', () => {
      expect(() =>
        buildGoogleAuthUrl({
          clientId: '',
          redirectUri: 'http://localhost:3000/api/auth/google/callback',
          state: 'state',
        })
      ).toThrow('clientId, redirectUri, state는 필수 값입니다.');

      expect(() =>
        buildGoogleAuthUrl({
          clientId: 'id',
          redirectUri: '',
          state: 'state',
        })
      ).toThrow('clientId, redirectUri, state는 필수 값입니다.');

      expect(() =>
        buildGoogleAuthUrl({
          clientId: 'id',
          redirectUri: 'uri',
          state: '',
        })
      ).toThrow('clientId, redirectUri, state는 필수 값입니다.');
    });
  });

  describe('parseGoogleUser', () => {
    it('정상 프로필을 대소문자 정규화된 이메일과 함께 반환해야 한다', () => {
      const user = parseGoogleUser({
        email: '  User.Test@Gmail.COM ',
        email_verified: true,
        name: ' 홍길동 ',
        sub: 'google-sub-123456',
      });

      expect(user).toEqual({
        email: 'user.test@gmail.com',
        email_verified: true,
        name: '홍길동',
        sub: 'google-sub-123456',
      });
    });

    it('email_verified가 문자열 "true"여도 정상 인증 처리해야 한다', () => {
      const user = parseGoogleUser({
        email: 'test@example.com',
        email_verified: 'true',
        name: 'Test',
        sub: 'sub-789',
      });

      expect(user.email_verified).toBe(true);
    });

    it('email_verified가 false이거나 누락되면 예외를 던져야 한다', () => {
      expect(() =>
        parseGoogleUser({
          email: 'unverified@example.com',
          email_verified: false,
          name: 'Unverified',
          sub: 'sub-1',
        })
      ).toThrow('이메일 인증이 완료되지 않았습니다.');

      expect(() =>
        parseGoogleUser({
          email: 'unverified@example.com',
          name: 'Unverified',
          sub: 'sub-2',
        })
      ).toThrow('이메일 인증이 완료되지 않았습니다.');
    });

    it('이메일이 누락되거나 빈 문자열이면 예외를 던져야 한다', () => {
      expect(() =>
        parseGoogleUser({
          email: '',
          email_verified: true,
          sub: 'sub-3',
        })
      ).toThrow('유효하지 않은 이메일입니다.');

      expect(() =>
        parseGoogleUser({
          email: null,
          email_verified: true,
          sub: 'sub-4',
        })
      ).toThrow('유효하지 않은 이메일입니다.');
    });

    it('sub가 누락되거나 비어있으면 예외를 던져야 한다', () => {
      expect(() =>
        parseGoogleUser({
          email: 'test@example.com',
          email_verified: true,
          sub: '',
        })
      ).toThrow('Google 사용자 식별자(sub)가 없습니다.');
    });

    it('name이 누락된 경우 이메일 앞부분을 닉네임 기본값으로 사용해야 한다', () => {
      const user = parseGoogleUser({
        email: 'student123@mathlens.test',
        email_verified: true,
        sub: 'sub-5',
      });

      expect(user.name).toBe('student123');
    });
  });

  describe('parseOAuthHash', () => {
    it('#으로 시작하는 해시에서 access_token과 refresh_token을 정상 추출해야 한다', () => {
      const tokens = parseOAuthHash('#access_token=access123&refresh_token=refresh456');
      expect(tokens).toEqual({
        access_token: 'access123',
        refresh_token: 'refresh456',
      });
    });

    it('# 없는 문자열에서도 정상 추출해야 한다', () => {
      const tokens = parseOAuthHash('access_token=access_only&refresh_token=refresh_only');
      expect(tokens).toEqual({
        access_token: 'access_only',
        refresh_token: 'refresh_only',
      });
    });

    it('해시가 비어있거나 유효하지 않은 경우 null을 반환해야 한다', () => {
      expect(parseOAuthHash('')).toEqual({ access_token: null, refresh_token: null });
      expect(parseOAuthHash('#')).toEqual({ access_token: null, refresh_token: null });
      expect(parseOAuthHash('foo=bar')).toEqual({ access_token: null, refresh_token: null });
    });
  });
});
