'use client';

import { useState, useEffect, useCallback } from 'react';
import Sidebar from '@/components/Sidebar';
import Link from 'next/link';
import { authFetch } from '@/lib/token';
import { resolveLibraryViewState, filterLibraryDocs, formatFileSize } from '@/lib/libraryUtils';

const STATUS_LABEL: { [key: string]: { label: string; color: string; bg: string } } = {
  done:      { label: '분석 완료', color: '#0F6E56', bg: '#E1F5EE' },
  analyzing: { label: '분석 중',   color: '#BA7517', bg: '#FAEEDA' },
  failed:    { label: '실패',      color: '#993C1D', bg: '#FAECE7' },
  pending:   { label: '대기 중',   color: '#888888', bg: '#F1EFE8' },
};

interface DocItem {
  id: string;
  title: string;
  status: string;
  date: string;
  size: string;
  nodes: number;
}

export default function LibraryPage() {
  const [search, setSearch] = useState('');
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/documents?limit=100');
      if (!res.ok) {
        throw new Error('목록을 불러오지 못했습니다.');
      }
      const data = await res.json();
      if (data.documents && Array.isArray(data.documents)) {
        setDocs(
          data.documents.map((d: { id: number | string; title: string; status: string; uploaded_at?: string; file_size?: number | null }) => ({
            id: String(d.id),
            title: d.title,
            status: d.status,
            date: d.uploaded_at ? new Date(d.uploaded_at).toLocaleDateString('ko-KR') : '-',
            size: formatFileSize(d.file_size),
            nodes: 0,
          }))
        );
      } else {
        setDocs([]);
      }
    } catch {
      setError('목록을 불러오지 못했습니다. 다시 시도');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBookmarks = useCallback(async () => {
    try {
      const res = await authFetch('/api/bookmarks');
      if (res.ok) {
        const data = await res.json();
        if (data.bookmarks && Array.isArray(data.bookmarks)) {
          setBookmarks(
            data.bookmarks.map((b: { document?: { id: string | number }; document_id?: string | number }) =>
              String(b.document?.id ?? b.document_id)
            )
          );
        }
      }
    } catch {
      // 즐겨찾기 로드 실패는 본 목록 표시에 영향 없도록 무시
    }
  }, []);

  useEffect(() => {
    loadDocuments();
    loadBookmarks();
  }, [loadDocuments, loadBookmarks]);

  const viewState = resolveLibraryViewState({ loading, error, docs });
  const filtered = filterLibraryDocs(docs, search);

  const toggleBookmark = async (id: string) => {
    if (bookmarks.includes(id)) {
      try {
        await authFetch(`/api/bookmarks/${id}`, { method: 'DELETE' });
        setBookmarks(prev => prev.filter(b => b !== id));
      } catch {
        console.error('즐겨찾기 삭제 오류');
      }
    } else {
      try {
        await authFetch('/api/bookmarks', {
          method: 'POST',
          body: JSON.stringify({ document_id: id }),
        });
        setBookmarks(prev => [...prev, id]);
      } catch {
        console.error('즐겨찾기 추가 오류');
      }
    }
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="ml-[220px] flex-1 p-8">
        {/* 헤더 */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-bold text-[#2D2D2D]">문서 라이브러리</h1>
          <Link
            href="/upload"
            className="bg-[#534AB7] text-white text-sm px-4 py-2 rounded-xl hover:bg-[#3C3489] transition-colors flex items-center gap-2"
          >
            + 새 문서 업로드
          </Link>
        </div>

        {/* 검색 */}
        <div className="flex items-center gap-3 mb-6">
          <div className="flex-1 relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="라이브러리 내 문서 검색..."
              className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#534AB7] bg-white"
            />
          </div>
        </div>

        {/* 로딩 상태 */}
        {viewState === 'loading' && (
          <div className="bg-white rounded-2xl border border-gray-100 p-16 text-center">
            <div className="inline-block w-8 h-8 border-4 border-[#EEEDFE] border-t-[#534AB7] rounded-full animate-spin mb-4" />
            <p className="text-sm text-gray-500">문서 목록을 불러오는 중...</p>
          </div>
        )}

        {/* 에러 상태 */}
        {viewState === 'error' && (
          <div className="bg-white rounded-2xl border border-gray-100 p-16 text-center">
            <p className="text-base font-semibold text-red-500 mb-2">목록을 불러오지 못했습니다.</p>
            <p className="text-sm text-gray-400 mb-6">네트워크 연결 상태를 확인하고 다시 시도해 주세요.</p>
            <button
              onClick={() => {
                loadDocuments();
                loadBookmarks();
              }}
              className="bg-[#534AB7] text-white text-sm px-5 py-2.5 rounded-xl hover:bg-[#3C3489] transition-colors"
            >
              다시 시도
            </button>
          </div>
        )}

        {/* 빈 상태 */}
        {viewState === 'empty' && (
          <div className="bg-white rounded-2xl border border-gray-100 p-16 text-center">
            <div className="w-16 h-16 bg-[#EEEDFE] rounded-2xl flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl">📁</span>
            </div>
            <p className="text-base font-semibold text-[#2D2D2D] mb-1">아직 업로드한 문서가 없습니다</p>
            <p className="text-sm text-gray-400 mb-6">수학 문서를 업로드하고 지식 그래프 분석을 시작해 보세요.</p>
            <Link
              href="/upload"
              className="inline-block bg-[#534AB7] text-white text-sm px-5 py-2.5 rounded-xl hover:bg-[#3C3489] transition-colors font-medium"
            >
              새 문서 업로드
            </Link>
          </div>
        )}

        {/* 정상 문서 목록 */}
        {viewState === 'success' && (
          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
            {/* 테이블 헤더 */}
            <div className="grid grid-cols-12 px-6 py-3 bg-[#F5F0EB] text-xs text-gray-400 font-medium">
              <div className="col-span-5">문서명</div>
              <div className="col-span-2">분석 상태</div>
              <div className="col-span-2">업로드 날짜</div>
              <div className="col-span-1">용량</div>
              <div className="col-span-2 text-right">액션</div>
            </div>

            {/* 검색 결과 없음 */}
            {filtered.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-gray-400">
                검색 결과가 없습니다.
              </div>
            ) : (
              filtered.map((doc, i) => {
                const status = STATUS_LABEL[doc.status] || STATUS_LABEL.pending;
                return (
                  <div
                    key={doc.id}
                    className={`grid grid-cols-12 px-6 py-4 items-center border-t border-gray-50 hover:bg-gray-50 transition-colors ${
                      i % 2 === 0 ? 'bg-white' : 'bg-[#FAFAF8]'
                    }`}
                  >
                    {/* 문서명 */}
                    <div className="col-span-5 flex items-center gap-3">
                      <button
                        onClick={() => toggleBookmark(doc.id)}
                        className="text-lg flex-shrink-0"
                        title="즐겨찾기 토글"
                      >
                        {bookmarks.includes(doc.id) ? '⭐' : '☆'}
                      </button>
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-[#EEEDFE] rounded-lg flex items-center justify-center flex-shrink-0">
                          <span className="text-xs">📄</span>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-[#2D2D2D] truncate max-w-[240px]">
                            {doc.title}
                          </p>
                          {doc.nodes > 0 && (
                            <p className="text-xs text-gray-400">노드 {doc.nodes}개 추출</p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 상태 */}
                    <div className="col-span-2">
                      <span
                        className="text-xs px-2.5 py-1 rounded-full font-medium"
                        style={{ color: status.color, backgroundColor: status.bg }}
                      >
                        {status.label}
                      </span>
                    </div>

                    {/* 날짜 */}
                    <div className="col-span-2 text-sm text-gray-400">{doc.date}</div>

                    {/* 용량 */}
                    <div className="col-span-1 text-sm text-gray-400">{doc.size}</div>

                    {/* 액션 */}
                    <div className="col-span-2 flex items-center justify-end gap-2">
                      {doc.status === 'done' && (
                        <Link
                          href={`/analysis?id=${doc.id}`}
                          className="text-xs text-[#534AB7] bg-[#EEEDFE] px-3 py-1.5 rounded-lg hover:bg-[#D8D5F5] transition-colors"
                        >
                          분석 보기
                        </Link>
                      )}
                      <button
                        onClick={async () => {
                          if (!confirm('정말 삭제하시겠습니까?')) return;
                          try {
                            await authFetch(`/api/documents/${doc.id}`, { method: 'DELETE' });
                            setDocs(prev => prev.filter(d => d.id !== doc.id));
                          } catch {
                            alert('삭제 중 오류가 발생했습니다.');
                          }
                        }}
                        className="text-xs text-gray-400 hover:text-red-400 transition-colors"
                      >
                        삭제
                      </button>
                    </div>
                  </div>
                );
              })
            )}

            {/* 전체 개수 */}
            <div className="px-6 py-3 border-t border-gray-100 text-xs text-gray-400">
              전체 {filtered.length}개 문서
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
