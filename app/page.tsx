'use client';

import { useEffect, useState } from 'react';
import { authFetch } from '@/lib/token';
import Sidebar from '@/components/Sidebar';
import Link from 'next/link';

interface RecentDoc {
  id: number;
  title: string;
  status: string;
  uploaded_at: string;
}

export default function Home() {
  const [stats, setStats] = useState({ documents: 0, searches: 0, bookmarks: 0 });
  
  const [recentDocs, setRecentDocs] = useState<RecentDoc[]>([]);
  const [nickname, setNickname] = useState('');

  useEffect(() => {
    authFetch('/api/users/me')
      .then(res => res.json())
      .then(data => {
        if (data.stats) setStats(data.stats);
        if (data.nickname) setNickname(data.nickname);
      })
      .catch(() => {});

    authFetch('/api/documents?limit=3')
      .then(res => res.json())
      .then(data => {
        if (data.documents) setRecentDocs(data.documents);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="ml-[220px] flex-1 p-8">
        {/* 상단 인사 */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-[#2D2D2D]">
              안녕하세요, {nickname || '사용자'}님! 👋
            </h1>
            <p className="text-gray-500 text-sm mt-1">
              오늘도 새로운 지식을 연결하고 인사이트를 발견해보세요.
            </p>
          </div>
          <div className="w-10 h-10 bg-[#534AB7] rounded-full flex items-center justify-center">
            <span className="text-white font-bold">U</span>
          </div>
        </div>

        {/* 통계 카드 */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          <div className="bg-white rounded-2xl p-6 border border-gray-100">
            <p className="text-sm text-gray-400 mb-1">총 문서 수</p>
            <p className="text-3xl font-bold text-[#2D2D2D]">
              {stats.documents}<span className="text-lg font-normal text-gray-400">개</span>
            </p>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-gray-100">
            <p className="text-sm text-gray-400 mb-1">총 검색 횟수</p>
            <p className="text-3xl font-bold text-[#2D2D2D]">
              {stats.searches}<span className="text-lg font-normal text-gray-400">회</span>
            </p>
          </div>
        </div>

        {/* 지식 네트워크 미리보기 */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-[#2D2D2D]">🔗 내 지식 네트워크</h2>
            <Link href="/analysis" className="text-xs text-[#534AB7] hover:underline">
              전체 화면으로 보기 →
            </Link>
          </div>
          <div className="bg-[#F5F0EB] rounded-xl h-[200px] flex items-center justify-center">
            <p className="text-gray-400 text-sm">문서를 업로드하면 지식 그래프가 표시됩니다</p>
          </div>
        </div>

        {/* 최근 분석 리포트 */}
        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-[#2D2D2D]">최근 분석 리포트</h2>
              <Link href="/library" className="text-xs text-[#534AB7] hover:underline">
                전체 보기 →
              </Link>
            </div>
            <div className="flex flex-col gap-3">
              {recentDocs.length > 0 ? recentDocs.map((doc) => (
                <Link
                  key={doc.id}
                  href={`/analysis?id=${doc.id}`}
                  className="bg-white rounded-xl p-4 border border-gray-100 hover:border-[#534AB7] transition-colors flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-[#EEEDFE] rounded-lg flex items-center justify-center">
                      <span className="text-[#534AB7] text-xs">📄</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#2D2D2D]">{doc.title}</p>
                      <p className="text-xs text-gray-400">
                        {new Date(doc.uploaded_at).toLocaleDateString('ko-KR')}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs px-2 py-1 rounded-full" style={{
                    color: doc.status === 'done' ? '#0F6E56' : '#BA7517',
                    backgroundColor: doc.status === 'done' ? '#E1F5EE' : '#FAEEDA',
                  }}>
                    {doc.status === 'done' ? '분석 완료' : '분석 중'}
                  </span>
                </Link>
              )) : (
                <div className="text-center py-10 text-gray-400 bg-white rounded-xl border border-gray-100">
                  <p className="text-3xl mb-2">📄</p>
                  <p className="text-sm">아직 업로드한 문서가 없어요.</p>
                  <Link href="/upload" className="text-xs text-[#534AB7] mt-2 inline-block hover:underline">
                    문서 업로드하기 →
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* 인기 키워드 */}
          <div>
            <h2 className="font-semibold text-[#2D2D2D] mb-4">인기 키워드</h2>
            <div className="bg-white rounded-2xl p-4 border border-gray-100">
              <div className="flex flex-wrap gap-2">
                {[
                  { word: '인공지능', size: 'text-xl' },
                  { word: '데이터분석', size: 'text-sm' },
                  { word: '딥러닝', size: 'text-lg' },
                  { word: '통계학', size: 'text-base' },
                  { word: '미적분', size: 'text-2xl' },
                  { word: '확률', size: 'text-sm' },
                  { word: '행렬', size: 'text-base' },
                  { word: '벡터', size: 'text-lg' },
                ].map((kw) => (
                  <span
                    key={kw.word}
                    className={`${kw.size} font-bold text-[#534AB7] cursor-pointer hover:text-[#3C3489]`}
                  >
                    {kw.word}
                  </span>
                ))}
              </div>
            </div>

            {/* 즐겨찾기 수 */}
            <h2 className="font-semibold text-[#2D2D2D] mt-6 mb-4">내 활동</h2>
            <div className="bg-white rounded-2xl p-4 border border-gray-100 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">즐겨찾기</span>
                <span className="text-sm font-bold text-[#534AB7]">{stats.bookmarks}개</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">총 검색</span>
                <span className="text-sm font-bold text-[#534AB7]">{stats.searches}회</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">총 문서</span>
                <span className="text-sm font-bold text-[#534AB7]">{stats.documents}개</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}