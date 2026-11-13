'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Sidebar from '@/components/Sidebar';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getToken, authFetch } from '@/lib/token';
import { formatFileSize } from '@/lib/libraryUtils';
import {
  resolveUploadRecentViewState,
  formatUploadDate,
  getUploadStatusBadge,
  RecentDocItem,
} from '@/lib/uploadUtils';

export default function UploadPage() {
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
  const [recentDocs, setRecentDocs] = useState<RecentDocItem[]>([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentError, setRecentError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const fetchRecentDocs = useCallback(async () => {
    try {
      const res = await authFetch('/api/documents?limit=2');
      if (!res.ok) {
        throw new Error('목록 조회 실패');
      }
      const data = await res.json();
      setRecentDocs(Array.isArray(data.documents) ? data.documents : []);
      setRecentError(null);
    } catch {
      setRecentError('최근 문서를 불러오지 못했습니다.');
    } finally {
      setRecentLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    authFetch('/api/documents?limit=2')
      .then((res) => {
        if (!res.ok) throw new Error('목록 조회 실패');
        return res.json();
      })
      .then((data) => {
        if (!ignore) {
          setRecentDocs(Array.isArray(data.documents) ? data.documents : []);
          setRecentLoading(false);
        }
      })
      .catch(() => {
        if (!ignore) {
          setRecentError('최근 문서를 불러오지 못했습니다.');
          setRecentLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, []);

  const handleRetryRecent = () => {
    setRecentLoading(true);
    setRecentError(null);
    fetchRecentDocs();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) validateAndSet(dropped);
  };

  const validateAndSet = (f: File) => {
    const ext = f.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'txt', 'md'].includes(ext || '')) {
      alert('PDF, TXT 또는 MD 파일만 업로드 가능합니다.');
      return;
    }
    if (f.size > 20 * 1024 * 1024) {
      alert('파일 크기는 20MB 이하여야 합니다.');
      return;
    }
    setFile(f);
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setProgress(0);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', file.name);
      formData.append('domain', 'math');

      const token = getToken();

      const interval = setInterval(() => {
        setProgress(prev => {
          if (prev >= 90) { clearInterval(interval); return prev; }
          return prev + 10;
        });
      }, 200);

      const res = await fetch('/api/documents', {
        method: 'POST',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
      });

      clearInterval(interval);
      setProgress(100);

      if (res.ok) {
        const data = await res.json();
        if (data.warning) {
          setUploadWarning(data.warning);
          setTimeout(() => router.push('/library'), 2500);
        } else {
          setTimeout(() => router.push('/library'), 800);
        }
      } else {
        const data = await res.json();
        alert(data.message || '업로드 실패');
        setUploading(false);
        setProgress(0);
      }
    } catch {
      alert('업로드 중 오류가 발생했습니다.');
      setUploading(false);
      setProgress(0);
    }
  };

  const recentViewState = resolveUploadRecentViewState({
    loading: recentLoading,
    error: recentError,
    docs: recentDocs,
  });

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="ml-[220px] flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-[#2D2D2D]">파일 업로드</h1>
        </div>

        <div className="grid grid-cols-3 gap-6">
          {/* 업로드 영역 */}
          <div className="col-span-2">
            <div className="bg-white rounded-2xl p-6 border border-gray-100 mb-4">
              <h2 className="font-semibold text-[#2D2D2D] mb-4">새 파일 업로드</h2>
              <p className="text-sm text-gray-400 mb-4">
                PDF, TXT, MD 파일을 업로드하세요.
              </p>

              {/* 드래그 앤 드롭 영역 */}
              <div
                onDragOver={e => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-colors ${
                  dragging
                    ? 'border-[#534AB7] bg-[#EEEDFE]'
                    : file
                    ? 'border-green-400 bg-green-50'
                    : 'border-gray-200 hover:border-[#534AB7] hover:bg-[#FAFAF8]'
                }`}
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.txt,.md"
                  className="hidden"
                  onChange={e => e.target.files?.[0] && validateAndSet(e.target.files[0])}
                />
                {file ? (
                  <div>
                    <p className="text-3xl mb-2">📄</p>
                    <p className="font-medium text-[#534AB7]">{file.name}</p>
                    <p className="text-sm text-gray-400 mt-1">
                      {(file.size / 1024 / 1024).toFixed(2)}MB
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="text-4xl mb-3">📁</p>
                    <p className="font-medium text-gray-600">파일을 드래그하거나 클릭하세요</p>
                    <p className="text-sm text-gray-400 mt-2">
                      PDF, TXT, MD 형식만 지원 · 최대 크기 20MB
                    </p>
                  </div>
                )}
              </div>

              {/* 업로드 버튼 */}
              {file && !uploading && (
                <button
                  onClick={handleUpload}
                  className="w-full mt-4 bg-[#534AB7] text-white py-3 rounded-xl font-medium hover:bg-[#3C3489] transition-colors"
                >
                  업로드 시작
                </button>
              )}

              {/* PDF 이미지 위주 경고 배너 */}
              {uploadWarning && (
                <div className="mb-4 flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                  <span className="text-amber-500 mt-0.5 flex-shrink-0">⚠️</span>
                  <p className="text-sm text-amber-700">{uploadWarning}</p>
                </div>
              )}

              {/* 프로그레스 바 */}
              {uploading && (
                <div className="mt-4">
                  <div className="flex justify-between text-sm text-gray-500 mb-2">
                    <span>업로드 중...</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div
                      className="bg-[#534AB7] h-2 rounded-full transition-all duration-200"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 최근 업로드 */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-[#2D2D2D]">최근 업로드</h2>
                <Link href="/library" className="text-xs text-[#534AB7] hover:underline">
                  모두 보기 →
                </Link>
              </div>

              {recentViewState === 'loading' && (
                <div className="py-8 text-center text-sm text-gray-400">
                  <p className="animate-pulse">최근 업로드 문서를 불러오는 중...</p>
                </div>
              )}

              {recentViewState === 'error' && (
                <div className="py-6 text-center text-sm text-gray-400">
                  <p className="text-red-500 mb-2">{recentError || '최근 문서를 불러오지 못했습니다.'}</p>
                  <button
                    onClick={handleRetryRecent}
                    className="text-xs text-[#534AB7] hover:underline"
                  >
                    다시 시도
                  </button>
                </div>
              )}

              {recentViewState === 'empty' && (
                <div className="py-8 text-center text-sm text-gray-400">
                  <p>아직 업로드한 문서가 없습니다</p>
                </div>
              )}

              {recentViewState === 'success' && (
                <div className="grid grid-cols-2 gap-3">
                  {recentDocs.slice(0, 2).map((item) => {
                    const badge = getUploadStatusBadge(item.status);
                    return (
                      <div
                        key={item.id}
                        className="border border-gray-100 rounded-xl p-3 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="text-lg flex-shrink-0">📄</span>
                            <p className="text-sm font-medium text-[#2D2D2D] truncate" title={item.title}>
                              {item.title}
                            </p>
                          </div>
                          <p className="text-xs text-gray-400">
                            {formatFileSize(item.file_size)} · {formatUploadDate(item.uploaded_at)}
                          </p>
                        </div>
                        <div className="mt-2">
                          <span
                            className="inline-block text-[11px] font-medium px-2 py-0.5 rounded-full"
                            style={{ color: badge.color, backgroundColor: badge.bg }}
                          >
                            {badge.label}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* 가이드라인 */}
          <div className="flex flex-col gap-4">
            <div className="bg-white rounded-2xl p-5 border border-gray-100">
              <h2 className="font-semibold text-[#2D2D2D] mb-4">업로드 가이드</h2>
              <div className="flex flex-col gap-4">
                {[
                  { step: '1', title: '파일 선택', desc: '파일을 직접 선택하거나 드래그하세요.' },
                  { step: '2', title: '자동 저장', desc: '파일 업로드 후 자동으로 저장됩니다.' },
                  { step: '3', title: '완료', desc: '업로드가 완료되면 분석을 시작합니다.' },
                ].map(item => (
                  <div key={item.step} className="flex items-start gap-3">
                    <div className="w-6 h-6 bg-[#534AB7] rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-white text-xs font-bold">{item.step}</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#2D2D2D]">{item.title}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{item.desc}</p>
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
