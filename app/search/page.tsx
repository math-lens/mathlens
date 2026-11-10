'use client';

import { useState, useEffect, Suspense } from 'react';
import Sidebar from '@/components/Sidebar';
import Link from 'next/link';
import { authFetch } from '@/lib/token';
import { useSearchParams } from 'next/navigation';

const TYPE_LABELS = [
  { value: 'concept',  label: '개념' },
  { value: 'document', label: '문서' },
  { value: 'question', label: '질문' },
];

interface SearchResultItem {
  id: string;
  type: string;
  name: string;
  tags?: string[];
  document_id?: string;
}

function SearchContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [query, setQuery] = useState(initialQuery);
  const [type, setType] = useState('concept');
  const [searched, setSearched] = useState(false);
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [bookmarks, setBookmarks] = useState<string[]>([]);

  const handleSearch = async (q?: string) => {
    const searchQuery = q ?? query;
    if (!searchQuery.trim()) return;
    setSearched(true);

    try {
      const res = await authFetch(
        `/api/search?q=${encodeURIComponent(searchQuery)}&type=${type}`
      );
      const data = await res.json();
      if (data.results) setResults(data.results);
    } catch {
      console.error('검색 오류');
    }
  };

  // q 쿼리 파라미터가 있으면 마운트 시 자동 검색
  useEffect(() => {
    if (initialQuery.trim()) {
      setQuery(initialQuery);
      handleSearch(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const toggleBookmark = (id: string) => {
    setBookmarks(prev =>
      prev.includes(id) ? prev.filter(b => b !== id) : [...prev, id]
    );
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="ml-[220px] flex-1 p-8">
        {/* 헤더 */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-bold text-[#2D2D2D]">통합 검색</h1>
          <div className="w-8 h-8 bg-[#534AB7] rounded-full flex items-center justify-center">
            <span className="text-white text-xs font-bold">U</span>
          </div>
        </div>

        {/* 검색창 */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 mb-6">
          <div className="flex gap-3 mb-4">
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              placeholder="검색어를 입력하세요..."
              className="flex-1 border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-[#534AB7]"
            />
            <button
              onClick={() => handleSearch()}
              className="bg-[#534AB7] text-white px-6 py-3 rounded-xl text-sm font-medium hover:bg-[#3C3489] transition-colors"
            >
              검색하기
            </button>
          </div>

          {/* 타입 필터 */}
          <div className="flex gap-2">
            {TYPE_LABELS.map(t => (
              <button
                key={t.value}
                onClick={() => setType(t.value)}
                className={`text-sm px-4 py-1.5 rounded-full border transition-colors ${
                  type === t.value
                    ? 'bg-[#534AB7] text-white border-[#534AB7]'
                    : 'bg-white text-gray-500 border-gray-200 hover:border-[#534AB7]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* 검색 결과 */}
        {searched && (
          <div>
            <p className="text-sm text-gray-400 mb-4">
              검색 결과 {results.length}건
            </p>
            <div className="flex flex-col gap-3">
              {results.length > 0 ? results.map((result: SearchResultItem) => (
                <div
                  key={result.id}
                  className="bg-white rounded-2xl p-5 border border-gray-100 hover:border-[#534AB7] transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs bg-[#EEEDFE] text-[#534AB7] px-2 py-0.5 rounded-full font-medium">
                          {result.type === 'concept' ? '개념' : '문서'}
                        </span>
                        <h3 className="font-semibold text-[#2D2D2D]">{result.name}</h3>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap mt-2">
                        {result.tags?.map((tag: string) => (
                          <span
                            key={tag}
                            className="text-xs bg-gray-100 text-gray-500 px-2.5 py-1 rounded-full"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      <button
                        onClick={() => toggleBookmark(result.id)}
                        className="text-xl"
                      >
                        {bookmarks.includes(result.id) ? '⭐' : '☆'}
                      </button>
                      <Link
                        href={result.document_id ? `/analysis?id=${result.document_id}` : '/analysis'}
                        className="text-xs text-[#534AB7] bg-[#EEEDFE] px-3 py-1.5 rounded-lg hover:bg-[#D8D5F5] transition-colors"
                      >
                        보기
                      </Link>
                    </div>
                  </div>
                </div>
              )) : (
                <div className="text-center py-16 text-gray-400">
                  <p className="text-4xl mb-3">🔍</p>
                  <p className="text-sm">검색 결과가 없습니다.</p>
                  <p className="text-xs mt-1">다른 검색어를 입력해보세요.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {!searched && (
          <div className="text-center py-20 text-gray-400">
            <p className="text-5xl mb-4">🔍</p>
            <p className="text-sm">개념, 문서, 질문을 검색해보세요.</p>
          </div>
        )}
      </main>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-500">로딩 중...</div>}>
      <SearchContent />
    </Suspense>
  );
}
