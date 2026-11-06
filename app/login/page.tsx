'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { setTokens } from '@/lib/token';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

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
        {error && (
          <div className="bg-red-50 border border-red-100 text-red-500 text-sm px-4 py-3 rounded-xl mb-4">
            {error}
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