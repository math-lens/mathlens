'use client';

import { useState, useEffect } from 'react';
import Sidebar from '@/components/Sidebar';
import { authFetch } from '@/lib/token';

export default function MyPage() {
  const [editing, setEditing] = useState(false);
  const [nickname, setNickname] = useState('김철수');
  const [email, setEmail] = useState('');
  const [stats, setStats] = useState({ documents: 0, searches: 0, bookmarks: 0, mastered_concepts: 0 });

  useEffect(() => {
    authFetch('/api/users/me')
      .then(res => res.json())
      .then(data => {
        if (data.nickname) setNickname(data.nickname);
        if (data.email) setEmail(data.email);
        if (data.stats) setStats(data.stats);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="ml-[220px] flex-1 p-8">
        <h1 className="text-2xl font-bold text-[#2D2D2D] mb-8">프로필 및 설정</h1>

        <div className="grid grid-cols-3 gap-6">
          {/* 프로필 카드 */}
          <div className="col-span-2">
            <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
              {/* 배너 */}
              <div className="h-24 bg-gradient-to-r from-[#534AB7] to-[#7B68EE]" />

              {/* 프로필 정보 */}
              <div className="px-6 pb-6">
                <div className="flex items-end justify-between -mt-8 mb-6">
                  <div className="w-16 h-16 bg-[#534AB7] rounded-full border-4 border-white flex items-center justify-center">
                    <span className="text-white text-2xl font-bold">K</span>
                  </div>
                  <button
                    onClick={() => setEditing(!editing)}
                    className="text-sm bg-[#EEEDFE] text-[#534AB7] px-4 py-2 rounded-xl hover:bg-[#D8D5F5] transition-colors font-medium"
                  >
                    {editing ? '저장' : '프로필 수정'}
                  </button>
                </div>

                {editing ? (
                  <input
                    value={nickname}
                    onChange={e => setNickname(e.target.value)}
                    className="text-xl font-bold text-[#2D2D2D] border-b border-[#534AB7] outline-none mb-1 w-full"
                  />
                ) : (
                  <h2 className="text-xl font-bold text-[#2D2D2D]">{nickname}</h2>
                )}

                {/* 통계 */}
                <div className="grid grid-cols-3 gap-3 mt-4">
                  <div className="bg-[#F5F0EB] rounded-xl p-4 text-center">
                    <p className="text-2xl font-bold text-[#534AB7]">{stats.documents}</p>
                    <p className="text-xs text-gray-400 mt-1">총 문서 수</p>
                  </div>
                  <div className="bg-[#E1F5EE] rounded-xl p-4 text-center">
                    <p className="text-2xl font-bold text-[#0F6E56]">{stats.mastered_concepts}</p>
                    <p className="text-xs text-gray-500 mt-1">정복한 개념</p>
                  </div>
                  <div className="bg-[#F5F0EB] rounded-xl p-4 text-center">
                    <p className="text-2xl font-bold text-[#534AB7]">{stats.searches}</p>
                    <p className="text-xs text-gray-400 mt-1">총 탐색 횟수</p>
                  </div>
                </div>

                {/* 이메일 */}
                <div className="mt-4 p-4 bg-gray-50 rounded-xl">
                  <p className="text-xs text-gray-400 mb-1">이메일</p>
                  <p className="text-sm text-[#2D2D2D]">{email}</p>
                </div>

                {/* 비밀번호 변경 */}
                <div className="mt-4 p-4 bg-gray-50 rounded-xl flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-400 mb-1">비밀번호</p>
                    <p className="text-sm text-[#2D2D2D]">••••••••</p>
                  </div>
                  <button className="text-xs text-[#534AB7] hover:underline">
                    비밀번호 변경 →
                  </button>
                </div>

                {/* 등급 */}
                <div className="mt-4 p-4 bg-[#EEEDFE] rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">💎</span>
                    <div>
                      <p className="text-xs text-gray-400">현재 등급</p>
                      <p className="text-sm font-bold text-[#534AB7]">Premium</p>
                    </div>
                  </div>
                  <button className="text-xs text-[#534AB7] bg-white px-3 py-1.5 rounded-lg hover:bg-gray-50 transition-colors">
                    등급 변경
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 최근 활동 */}
          <div>
            <div className="bg-white rounded-2xl p-5 border border-gray-100">
              <h2 className="font-semibold text-[#2D2D2D] mb-4">최근 활동 히스토리</h2>
              <div className="flex flex-col gap-3">
                {[
                  { icon: '✅', title: '분석 완료', sub: '양자역학의 기초 원리.pdf 분석 완료' },
                  { icon: '🔍', title: '개념 검색', sub: '슈뢰딩거 개념 검색' },
                  { icon: '⭐', title: '즐겨찾기', sub: '신경망 아키텍처 즐겨찾기 추가' },
                  { icon: '📤', title: '업로드', sub: '통계학 기초.pdf 업로드' },
                  { icon: '🔍', title: '개념 검색', sub: '미분 개념 검색' },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors">
                    <span className="text-lg">{item.icon}</span>
                    <div>
                      <p className="text-sm font-medium text-[#2D2D2D]">{item.title}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{item.sub}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}