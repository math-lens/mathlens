'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { setTokens } from '@/lib/token';
import { parseOAuthHash } from '@/lib/googleAuth';

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    try {
      const hash = window.location.hash;
      const { access_token, refresh_token } = parseOAuthHash(hash);

      if (access_token && refresh_token) {
        // 기존 localStorage 토큰 저장 체계와 연동
        setTokens(access_token, refresh_token);
        // 브라우저 주소창 및 히스토리에서 토큰 해시 흔적 제거
        window.history.replaceState(null, '', window.location.pathname);
        router.replace('/');
      } else {
        router.replace('/login?error=google');
      }
    } catch {
      router.replace('/login?error=google');
    }
  }, [router]);

  return (
    <div className="min-h-screen bg-[#F5F0EB] flex items-center justify-center">
      <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center shadow-sm border border-gray-100">
        <div className="w-10 h-10 border-4 border-[#534AB7] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <h2 className="text-lg font-bold text-[#2D2D2D] mb-1">로그인 처리 중</h2>
        <p className="text-sm text-gray-400">잠시만 기다려주세요...</p>
      </div>
    </div>
  );
}
