'use client';

import { useState, useEffect } from 'react';
import Sidebar from '@/components/Sidebar';
import Link from 'next/link';
import { authFetch } from '@/lib/token';

const SAMPLE_DOCS = [
  { id: '1', title: '양자역학의 기초 원리.pdf', status: 'done', date: '2025.05.10', size: '2.4MB', nodes: 42 },
  { id: '2', title: '신경망 아키텍처 분석.txt', status: 'done', date: '2025.05.08', size: '45KB', nodes: 95 },
  { id: '3', title: '2025 마케팅 트렌드 보고서.pdf', status: 'analyzing', date: '2025.05.12', size: '12.8MB', nodes: 0 },
  { id: '4', title: '선형대수학 개론.pdf', status: 'done', date: '2025.05.06', size: '5.2MB', nodes: 67 },
  { id: '5', title: '통계학 기초.pdf', status: 'failed', date: '2025.05.04', size: '3.1MB', nodes: 0 },
];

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
  const [bookmarks, setBookmarks] = useState<string[]>(['1', '2']);
  
  const [docs, setDocs] = useState<DocItem[]>([]);

  useEffect(() => {
    authFetch('/api/documents')
      .then(res => res.json())
      .then(data => {
        if (data.documents) {
          setDocs(data.documents.map((d: { id: number | string; title: string; status: string; uploaded_at?: string }) => ({
            id: String(d.id),
            title: d.title,
            status: d.status,
            date: d.uploaded_at ? new Date(d.uploaded_at).toLocaleDateString('ko-KR') : '-',
            size: '-',
            nodes: 0,
          })));
        }
      })
      .catch(() => {});
      
      // 즐겨찾기 목록
    authFetch('/api/bookmarks')
      .then(res => res.json())
      .then(data => {
        if (data.bookmarks) {
          setBookmarks(data.bookmarks.map((b: { document: { id: string | number } }) => String(b.document.id)));
        }
      })
      .catch(() => {});
  }, []);

  const allDocs = docs.length > 0 ? docs : SAMPLE_DOCS;
  const filtered = allDocs.filter(doc =>
    doc.title.toLowerCase().includes(search.toLowerCase())
  );

  const toggleBookmark = async (id: string) => {
    if (bookmarks.includes(id)) {
      // 즐겨찾기 삭제
      try {
        await authFetch(`/api/bookmarks/${id}`, { method: 'DELETE' });
        setBookmarks(prev => prev.filter(b => b !== id));
      } catch {
        console.error('즐겨찾기 삭제 오류');
      }
    } else {
      // 즐겨찾기 추가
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

        {/* 문서 목록 */}
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          {/* 테이블 헤더 */}
          <div className="grid grid-cols-12 px-6 py-3 bg-[#F5F0EB] text-xs text-gray-400 font-medium">
            <div className="col-span-5">문서명</div>
            <div className="col-span-2">분석 상태</div>
            <div className="col-span-2">업로드 날짜</div>
            <div className="col-span-1">용량</div>
            <div className="col-span-2 text-right">액션</div>
          </div>

          {/* 문서 행 */}
          {filtered.map((doc, i) => {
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
                      className="text-xs text-[#534AB7] bg-[#EEEDFE] px-3 py-1.5 rounded-lg hover:bg-[#D8D5F5] transition-colors">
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
                    className="text-xs text-gray-400 hover:text-red-400 transition-colors">
                    삭제
                  </button>
                </div>
              </div>
            );
          })}

          {/* 전체 개수 */}
          <div className="px-6 py-3 border-t border-gray-100 text-xs text-gray-400">
            전체 {filtered.length}개 문서
          </div>
        </div>
      </main>
    </div>
  );
}