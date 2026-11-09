'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import { authFetch } from '@/lib/token';

interface Answer {
  id: number;
  question_id: number;
  user_id: number;
  user_nickname: string;
  content: string;
  is_accepted: boolean;
  created_at: string;
}

interface QuestionDetail {
  id: number;
  title: string;
  content: string;
  user_id: number;
  user_nickname: string;
  accepted_answer_id: number | null;
  created_at: string;
  concepts: string[];
  answers: Answer[];
}

export default function QuestionDetailPage() {
  const router = useRouter();
  const params = useParams();
  const questionId = params?.id as string;

  const [question, setQuestion] = useState<QuestionDetail | null>(null);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 답변 작성 폼 상태
  const [answerContent, setAnswerContent] = useState('');
  const [answerSubmitting, setAnswerSubmitting] = useState(false);
  const [answerError, setAnswerError] = useState<string | null>(null);

  // 현재 사용자 및 질문 상세 로드
  useEffect(() => {
    if (!questionId) return;

    let ignore = false;
    Promise.all([
      authFetch('/api/users/me').then((r) => (r.ok ? r.json() : null)),
      authFetch(`/api/questions/${questionId}`).then((r) => {
        if (r.status === 401) {
          router.push('/login');
          return null;
        }
        if (!r.ok) return null;
        return r.json();
      }),
    ])
      .then(([userData, qData]) => {
        if (ignore) return;
        if (userData?.id) setCurrentUserId(userData.id);
        if (qData?.question) {
          setQuestion(qData.question);
        } else {
          setError('질문을 찾을 수 없습니다.');
        }
      })
      .catch(() => {
        if (!ignore) setError('데이터를 불러오지 못했습니다.');
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [questionId, router]);

  const refreshData = () => {
    if (!questionId) return;
    setLoading(true);
    Promise.all([
      authFetch('/api/users/me').then((r) => (r.ok ? r.json() : null)),
      authFetch(`/api/questions/${questionId}`).then((r) => {
        if (r.status === 401) {
          router.push('/login');
          return null;
        }
        if (!r.ok) return null;
        return r.json();
      }),
    ])
      .then(([userData, qData]) => {
        if (userData?.id) setCurrentUserId(userData.id);
        if (qData?.question) {
          setQuestion(qData.question);
        } else {
          setError('질문을 찾을 수 없습니다.');
        }
      })
      .catch(() => {
        setError('데이터를 불러오지 못했습니다.');
      })
      .finally(() => {
        setLoading(false);
      });
  };

  // 질문 삭제
  const handleDeleteQuestion = async () => {
    if (!confirm('정말 이 질문을 삭제하시겠습니까? 연결된 답변도 함께 삭제됩니다.')) return;
    try {
      const res = await authFetch(`/api/questions/${questionId}`, { method: 'DELETE' });
      if (res.ok) {
        router.push('/qa');
      } else {
        const data = await res.json();
        alert(data.message || '질문 삭제에 실패했습니다.');
      }
    } catch {
      alert('삭제 중 오류가 발생했습니다.');
    }
  };

  // 답변 작성
  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnswerError(null);

    const trimmed = answerContent.trim();
    if (!trimmed) {
      setAnswerError('답변 내용을 입력해주세요.');
      return;
    }
    if (trimmed.length > 3000) {
      setAnswerError('답변은 3000자 이하로 입력해주세요.');
      return;
    }

    setAnswerSubmitting(true);
    try {
      const res = await authFetch(`/api/questions/${questionId}/answers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: trimmed }),
      });

      const data = await res.json();
      if (!res.ok) {
        setAnswerError(data.message || '답변 등록에 실패했습니다.');
        return;
      }

      setAnswerContent('');
      refreshData();
    } catch {
      setAnswerError('답변 등록 중 오류가 발생했습니다.');
    } finally {
      setAnswerSubmitting(false);
    }
  };

  // 답변 삭제
  const handleDeleteAnswer = async (answerId: number) => {
    if (!confirm('답변을 삭제하시겠습니까?')) return;
    try {
      const res = await authFetch(`/api/answers/${answerId}`, { method: 'DELETE' });
      if (res.ok) {
        refreshData();
      } else {
        const data = await res.json();
        alert(data.message || '답변 삭제에 실패했습니다.');
      }
    } catch {
      alert('삭제 중 오류가 발생했습니다.');
    }
  };

  // 답변 채택
  const handleAcceptAnswer = async (answerId: number) => {
    if (!confirm('이 답변을 채택하시겠습니까? 채택 후에는 변경할 수 없습니다.')) return;
    try {
      const res = await authFetch(`/api/questions/${questionId}/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answer_id: answerId }),
      });

      if (res.ok) {
        refreshData();
      } else {
        const data = await res.json();
        alert(data.message || '채택에 실패했습니다.');
      }
    } catch {
      alert('채택 처리 중 오류가 발생했습니다.');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-[#FDFCFB]">
        <Sidebar />
        <main className="ml-[220px] flex-1 p-8 text-center text-gray-400">
          질문 상세 정보를 불러오는 중...
        </main>
      </div>
    );
  }

  if (error || !question) {
    return (
      <div className="flex min-h-screen bg-[#FDFCFB]">
        <Sidebar />
        <main className="ml-[220px] flex-1 p-8">
          <div className="bg-white rounded-2xl p-8 border border-gray-100 text-center">
            <p className="text-gray-500 mb-4">{error || '질문을 찾을 수 없습니다.'}</p>
            <Link
              href="/qa"
              className="text-sm bg-[#534AB7] text-white px-4 py-2 rounded-xl hover:bg-[#3C3489] transition-colors"
            >
              목록으로 돌아가기
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const isQuestionAuthor = currentUserId === question.user_id;
  const hasAcceptedAnswer = question.accepted_answer_id !== null;

  return (
    <div className="flex min-h-screen bg-[#FDFCFB]">
      <Sidebar />
      <main className="ml-[220px] flex-1 p-8 max-w-4xl">
        {/* 뒤로가기 링크 */}
        <div className="mb-6">
          <Link
            href="/qa"
            className="text-sm text-[#534AB7] hover:underline flex items-center gap-1 font-medium"
          >
            ← Q&A 게시판 목록으로 돌아가기
          </Link>
        </div>

        {/* 질문 카드 */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm mb-8">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                {hasAcceptedAnswer ? (
                  <span className="text-xs bg-[#E1F5EE] text-[#0F6E56] px-2.5 py-0.5 rounded-full font-medium">
                    ✅ 채택 완료
                  </span>
                ) : (
                  <span className="text-xs bg-gray-100 text-gray-600 px-2.5 py-0.5 rounded-full font-medium">
                    답변 대기
                  </span>
                )}
                <span className="text-xs text-gray-400">
                  {new Date(question.created_at).toLocaleString()}
                </span>
              </div>
              <h1 className="text-xl font-bold text-[#2D2D2D]">{question.title}</h1>
            </div>

            {isQuestionAuthor && (
              <button
                onClick={handleDeleteQuestion}
                className="text-xs text-red-500 hover:text-red-700 bg-red-50 px-3 py-1.5 rounded-lg transition-colors font-medium whitespace-nowrap"
              >
                질문 삭제
              </button>
            )}
          </div>

          {/* 태그된 개념들 (클릭 시 /search?q=개념이름 으로 이동) */}
          <div className="flex items-center gap-2 flex-wrap mb-4">
            <span className="text-xs text-gray-400">태그된 개념:</span>
            {question.concepts.map((concept) => (
              <Link
                key={concept}
                href={`/search?q=${encodeURIComponent(concept)}`}
                className="text-xs bg-[#EEEDFE] text-[#534AB7] px-3 py-1 rounded-full font-medium hover:bg-[#D8D5F5] transition-colors"
                title={`통합 검색에서 '${concept}' 탐색`}
              >
                #{concept} ↗
              </Link>
            ))}
          </div>

          {/* 본문 (XSS 방지: 일반 JSX 문자열 렌더링) */}
          <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap border-t border-gray-100 pt-4">
            {question.content}
          </div>

          <div className="flex justify-end items-center mt-6 pt-4 border-t border-gray-50 text-xs text-gray-400">
            <span>작성자: <strong className="text-gray-600 font-medium">{question.user_nickname}</strong></span>
          </div>
        </div>

        {/* 답변 목록 섹션 */}
        <div className="mb-8">
          <h2 className="text-lg font-bold text-[#2D2D2D] mb-4 flex items-center gap-2">
            💬 답변 <span className="text-[#534AB7] font-semibold">{question.answers.length}</span>개
          </h2>

          {question.answers.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 border border-gray-100 text-center text-gray-400 text-sm">
              아직 등록된 답변이 없습니다. 첫 번째 답변을 작성해보세요!
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {question.answers.map((answer) => {
                const isAnswerAuthor = currentUserId === answer.user_id;
                const canAccept = isQuestionAuthor && !hasAcceptedAnswer && !answer.is_accepted;

                return (
                  <div
                    key={answer.id}
                    className={`bg-white rounded-2xl p-6 border transition-all ${
                      answer.is_accepted
                        ? 'border-[#0F6E56] bg-[#F4FBF8] shadow-sm'
                        : 'border-gray-100'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4 mb-3">
                      <div className="flex items-center gap-2">
                        {answer.is_accepted && (
                          <span className="text-xs bg-[#E1F5EE] text-[#0F6E56] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                            ✅ 채택된 답변
                          </span>
                        )}
                        <span className="text-xs font-semibold text-gray-700">
                          {answer.user_nickname}
                        </span>
                        <span className="text-xs text-gray-400">
                          {new Date(answer.created_at).toLocaleString()}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {canAccept && (
                          <button
                            onClick={() => handleAcceptAnswer(answer.id)}
                            className="text-xs bg-[#0F6E56] text-white px-3 py-1.5 rounded-lg hover:bg-[#0A4E3D] transition-colors font-medium"
                          >
                            ✓ 답변 채택하기
                          </button>
                        )}
                        {isAnswerAuthor && (
                          <button
                            onClick={() => handleDeleteAnswer(answer.id)}
                            className="text-xs text-gray-400 hover:text-red-500 transition-colors"
                          >
                            삭제
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 답변 본문 (XSS 방지: 일반 JSX 문자열 렌더링) */}
                    <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                      {answer.content}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 답변 작성 폼 */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <h3 className="text-base font-bold text-[#2D2D2D] mb-3">내 답변 작성</h3>

          {answerError && (
            <div className="mb-3 p-3 bg-red-50 text-red-600 text-xs rounded-xl">
              {answerError}
            </div>
          )}

          <form onSubmit={handleSubmitAnswer} className="flex flex-col gap-3">
            <textarea
              rows={5}
              value={answerContent}
              onChange={(e) => setAnswerContent(e.target.value)}
              maxLength={3000}
              placeholder="질문에 대한 명확하고 친절한 답변을 남겨주세요 (최대 3000자)."
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-[#534AB7] resize-none"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-400">
                {answerContent.length} / 3000자
              </span>
              <button
                type="submit"
                disabled={answerSubmitting}
                className="bg-[#534AB7] text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-[#3C3489] transition-colors disabled:opacity-50"
              >
                {answerSubmitting ? '답변 등록 중...' : '답변 등록'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
