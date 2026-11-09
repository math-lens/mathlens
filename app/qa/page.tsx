'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import { authFetch } from '@/lib/token';

interface QuestionSummary {
  id: number;
  title: string;
  content: string;
  user_id: number;
  user_nickname: string;
  accepted_answer_id: number | null;
  created_at: string;
  answer_count: number;
  concepts: string[];
}

function QAContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedConcept = searchParams.get('concept') || '';

  const [questions, setQuestions] = useState<QuestionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // 질문 작성 폼 상태
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 질문 목록 불러오기
  useEffect(() => {
    let ignore = false;
    const url = selectedConcept ? `/api/questions?concept=${encodeURIComponent(selectedConcept)}` : '/api/questions';
    authFetch(url)
      .then(async (res) => {
        if (ignore) return;
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        if (!res.ok) throw new Error('목록을 불러오지 못했습니다.');
        const data = await res.json();
        if (!ignore) setQuestions(data.questions || []);
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [selectedConcept, router]);

  const refreshQuestions = () => {
    setLoading(true);
    const url = selectedConcept ? `/api/questions?concept=${encodeURIComponent(selectedConcept)}` : '/api/questions';
    authFetch(url)
      .then(async (res) => {
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        if (!res.ok) throw new Error('목록을 불러오지 못했습니다.');
        const data = await res.json();
        setQuestions(data.questions || []);
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const handleAddTag = () => {
    const trimmed = tagInput.trim();
    if (!trimmed) return;
    if (trimmed.length > 30) {
      setFormError('개념 태그는 30자 이내여야 합니다.');
      return;
    }
    if (tags.includes(trimmed)) {
      setFormError('이미 추가된 개념 태그입니다.');
      return;
    }
    if (tags.length >= 3) {
      setFormError('개념 태그는 최대 3개까지만 추가할 수 있습니다.');
      return;
    }
    setTags([...tags, trimmed]);
    setTagInput('');
    setFormError(null);
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError('제목을 입력해주세요.');
      return;
    }
    if (title.trim().length > 100) {
      setFormError('제목은 100자 이하로 입력해주세요.');
      return;
    }
    if (!content.trim()) {
      setFormError('본문을 입력해주세요.');
      return;
    }
    if (content.trim().length > 3000) {
      setFormError('본문은 3000자 이하로 입력해주세요.');
      return;
    }
    if (tags.length < 1 || tags.length > 3) {
      setFormError('개념 태그는 1~3개를 등록해야 합니다.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authFetch('/api/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          concepts: tags,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.message || '질문 등록에 실패했습니다.');
        return;
      }

      // 모달 초기화 및 닫기
      setTitle('');
      setContent('');
      setTags([]);
      setTagInput('');
      setIsModalOpen(false);

      // 질문 목록 새로고침
      refreshQuestions();
    } catch {
      setFormError('네트워크 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  // 모든 고유 개념 태그 추출 (필터 칩용)
  const allConcepts = Array.from(
    new Set(questions.flatMap((q) => q.concepts || []))
  );

  return (
    <div className="flex min-h-screen bg-[#FDFCFB]">
      <Sidebar />
      <main className="ml-[220px] flex-1 p-8">
        {/* 상단 헤더 */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-[#2D2D2D] flex items-center gap-2">
              💬 개념 Q&A 게시판
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              개념에 대해 질문하고, 동료 학생들과 답을 주고받으며 지식을 완성하세요.
            </p>
          </div>
          <button
            onClick={() => {
              setFormError(null);
              setIsModalOpen(true);
            }}
            className="bg-[#534AB7] text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-[#3C3489] transition-colors shadow-sm"
          >
            ✏️ 질문 작성하기
          </button>
        </div>

        {/* 개념 태그 필터 */}
        <div className="bg-white rounded-2xl p-4 border border-gray-100 mb-6 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-gray-400 mr-2">개념 필터:</span>
          <button
            onClick={() => router.push('/qa')}
            className={`text-xs px-3 py-1.5 rounded-full transition-colors ${
              !selectedConcept
                ? 'bg-[#534AB7] text-white font-medium'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            전체 보기
          </button>
          {allConcepts.map((concept) => (
            <button
              key={concept}
              onClick={() => router.push(`/qa?concept=${encodeURIComponent(concept)}`)}
              className={`text-xs px-3 py-1.5 rounded-full transition-colors ${
                selectedConcept === concept
                  ? 'bg-[#534AB7] text-white font-medium'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              #{concept}
            </button>
          ))}
          {selectedConcept && !allConcepts.includes(selectedConcept) && (
            <button
              className="text-xs px-3 py-1.5 rounded-full bg-[#534AB7] text-white font-medium"
            >
              #{selectedConcept}
            </button>
          )}
        </div>

        {/* 질문 목록 */}
        {loading ? (
          <div className="text-center py-20 text-gray-400">
            <p className="text-sm">질문 목록을 불러오는 중...</p>
          </div>
        ) : questions.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 border border-gray-100 text-center text-gray-400">
            <p className="text-4xl mb-3">💬</p>
            <p className="text-base font-medium text-gray-600">등록된 질문이 없습니다.</p>
            <p className="text-xs mt-1">모르는 개념이 있다면 첫 번째 질문을 남겨보세요!</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {questions.map((q) => (
              <Link
                key={q.id}
                href={`/qa/${q.id}`}
                className="bg-white rounded-2xl p-6 border border-gray-100 hover:border-[#534AB7] transition-all hover:shadow-sm block"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      {q.accepted_answer_id ? (
                        <span className="text-xs bg-[#E1F5EE] text-[#0F6E56] px-2.5 py-0.5 rounded-full font-medium">
                          ✅ 채택 완료
                        </span>
                      ) : (
                        <span className="text-xs bg-gray-100 text-gray-600 px-2.5 py-0.5 rounded-full font-medium">
                          답변 대기
                        </span>
                      )}
                      <h2 className="text-base font-semibold text-[#2D2D2D] hover:text-[#534AB7] transition-colors">
                        {q.title}
                      </h2>
                    </div>
                    <p className="text-sm text-gray-600 line-clamp-2 mb-3">
                      {q.content}
                    </p>
                    <div className="flex items-center gap-2 flex-wrap">
                      {q.concepts?.map((c) => (
                        <span
                          key={c}
                          className="text-xs bg-[#EEEDFE] text-[#534AB7] px-2.5 py-1 rounded-full font-medium"
                        >
                          #{c}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="text-right flex flex-col items-end justify-between min-w-[100px]">
                    <div className="text-xs bg-[#F5F4FE] text-[#534AB7] font-semibold px-3 py-1 rounded-lg">
                      💬 답변 {q.answer_count}
                    </div>
                    <div className="text-xs text-gray-400 mt-4">
                      <span>{q.user_nickname}</span>
                      <span className="mx-1">·</span>
                      <span>{new Date(q.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* 질문 작성 모달 */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-[#2D2D2D]">새 질문 작성하기</h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="text-gray-400 hover:text-gray-600 text-xl font-bold"
                >
                  ✕
                </button>
              </div>

              {formError && (
                <div className="mb-4 p-3 bg-red-50 text-red-600 text-xs rounded-xl">
                  {formError}
                </div>
              )}

              <form onSubmit={handleSubmitQuestion} className="flex flex-col gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    질문 제목 (최대 100자)
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={100}
                    placeholder="예: 명제논리의 조건명제(p -> q)가 거짓이 되는 조건이 헷갈립니다"
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[#534AB7]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    개념 태그 (1~3개 등록, 태그당 최대 30자)
                  </label>
                  <div className="flex gap-2 mb-2">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTag();
                        }
                      }}
                      maxLength={30}
                      placeholder="개념 이름 입력 (예: 명제논리) 후 추가"
                      className="flex-1 border border-gray-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-[#534AB7]"
                    />
                    <button
                      type="button"
                      onClick={handleAddTag}
                      className="bg-gray-100 text-gray-700 px-4 py-2 rounded-xl text-sm font-medium hover:bg-gray-200 transition-colors"
                    >
                      추가
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {tags.map((t) => (
                      <span
                        key={t}
                        className="text-xs bg-[#EEEDFE] text-[#534AB7] px-3 py-1 rounded-full flex items-center gap-1 font-medium"
                      >
                        #{t}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(t)}
                          className="hover:text-red-500 font-bold ml-1"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    질문 본문 (최대 3000자)
                  </label>
                  <textarea
                    rows={6}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    maxLength={3000}
                    placeholder="어떤 부분이 이해되지 않는지 자세하게 질문을 남겨주세요."
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[#534AB7] resize-none"
                  />
                  <div className="text-right text-xs text-gray-400 mt-1">
                    {content.length} / 3000자
                  </div>
                </div>

                <div className="flex justify-end gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-sm text-gray-500 hover:bg-gray-100 rounded-xl transition-colors"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="bg-[#534AB7] text-white px-5 py-2 rounded-xl text-sm font-medium hover:bg-[#3C3489] transition-colors disabled:opacity-50"
                  >
                    {submitting ? '등록 중...' : '등록하기'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function QAPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-500">로딩 중...</div>}>
      <QAContent />
    </Suspense>
  );
}
