'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function RegisterPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const handleRegister = async () => {
    if (!email || !password || !nickname) {
      setError('모든 항목을 입력해주세요.');
      return;
    }
    if (password.length < 8) {
      setError('비밀번호는 8자 이상이어야 합니다.');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, nickname }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.message);
        return;
      }

      router.push('/login');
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

        <h1 className="text-2xl font-bold text-[#2D2D2D] mb-2">회원가입</h1>
        <p className="text-gray-400 text-sm mb-8">MathLens와 함께 지식을 탐색해보세요.</p>

        {/* 에러 */}
        {error && (
          <div className="bg-red-50 border border-red-100 text-red-500 text-sm px-4 py-3 rounded-xl mb-4">
            {error}
          </div>
        )}

        {/* 입력 */}
        <div className="flex flex-col gap-4 mb-6">
          <div>
            <label className="text-sm text-gray-500 mb-1.5 block">닉네임</label>
            <input
              type="text"
              value={nickname}
              onChange={e => setNickname(e.target.value)}
              placeholder="닉네임을 입력하세요"
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-[#534AB7] transition-colors"
            />
          </div>
          <div>
            <label className="text-sm text-gray-500 mb-1.5 block">이메일</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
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
              placeholder="비밀번호 (8자 이상)"
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-[#534AB7] transition-colors"
            />
          </div>
        </div>

        {/* 회원가입 버튼 */}
        <button
          onClick={handleRegister}
          disabled={loading}
          className="w-full bg-[#534AB7] text-white py-3.5 rounded-xl font-medium hover:bg-[#3C3489] transition-colors disabled:opacity-50"
        >
          {loading ? '가입 중...' : '회원가입'}
        </button>

        {/* 로그인 링크 */}
        <p className="text-center text-sm text-gray-400 mt-6">
          이미 계정이 있으신가요?{' '}
          <Link href="/login" className="text-[#534AB7] font-medium hover:underline">
            로그인
          </Link>
        </p>
      </div>
    </div>
  );
}