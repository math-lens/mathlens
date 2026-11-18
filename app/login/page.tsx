'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { setTokens } from '@/lib/token';

function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const searchParams = useSearchParams();

  const oauthError = searchParams.get('error');
  const displayedError =
    error ||
    (oauthError === 'google'
      ? 'Google 로그인에 실패했습니다. 다시 시도해주세요.'
      : oauthError === 'google_not_configured'
      ? 'Google 로그인이 아직 설정되지 않았습니다.'
      : '');

  const handleLogin = async () => {
    if (!email || !password) {
      setError('이메일과 비밀번호를 입력해주세요.');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.message);
        return;
      }

      setTokens(data.access_token, data.refresh_token);
      router.push('/');
    } catch {
      setError('서버 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F0EB] flex items-center justify-center">
      <div className="bg-white rounded-3xl p-10 w-full max-w-md shadow-sm border border-gray-100">
        {/* 로고 */}
        <div className="flex items-center gap-2 mb-8">
          <div className="w-10 h-10 bg-[#534AB7] rounded-xl flex items-center justify-center">
            <span className="text-white font-bold text-lg">M</span>
          </div>
          <span className="text-2xl font-bold text-[#2D2D2D]">MathLens</span>
        </div>

        <h1 className="text-2xl font-bold text-[#2D2D2D] mb-2">로그인</h1>
        <p className="text-gray-400 text-sm mb-8">수학 지식을 탐색해보세요.</p>

        {/* 에러 */}
        {displayedError && (
          <div className="bg-red-50 border border-red-100 text-red-500 text-sm px-4 py-3 rounded-xl mb-4">
            {displayedError}
          </div>
        )}

        {/* 입력 */}
        <div className="flex flex-col gap-4 mb-6">
          <div>
            <label className="text-sm text-gray-500 mb-1.5 block">이메일</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleLogin()}
              placeholder="이메일을 입력하세요"
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-[#534AB7] transition-colors"
            />
          </div>
          <div>
            <label className="text-sm text-gray-500 mb-1.5 block">비밀번호</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleLogin()}
              placeholder="비밀번호를 입력하세요"
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-[#534AB7] transition-colors"
            />
          </div>
        </div>

        {/* 로그인 버튼 */}
        <button
          onClick={handleLogin}
          disabled={loading}
          className="w-full bg-[#534AB7] text-white py-3.5 rounded-xl font-medium hover:bg-[#3C3489] transition-colors disabled:opacity-50"
        >
          {loading ? '로그인 중...' : '로그인'}
        </button>

        {/* 구분선 */}
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-200" />
          </div>
          <div className="relative flex justify-center text-xs text-gray-400">
            <span className="bg-white px-3">또는</span>
          </div>
        </div>

        {/* Google 로그인 버튼 */}
        <a
          href="/api/auth/google"
          className="w-full border border-gray-200 py-3 rounded-xl font-medium flex items-center justify-center gap-3 text-sm text-[#2D2D2D] hover:bg-gray-50 transition-colors"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          Google로 계속하기
        </a>

        {/* 회원가입 링크 */}
        <p className="text-center text-sm text-gray-400 mt-6">
          계정이 없으신가요?{' '}
          <Link href="/register" className="text-[#534AB7] font-medium hover:underline">
            회원가입
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F0EB]" />}>
      <LoginForm />
    </Suspense>
  );
}
