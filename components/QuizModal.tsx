'use client';

// components/QuizModal.tsx
// 퀴즈 모달 — 문제 표시, 답변 선택, 제출, 결과 표시
// XSS 방지: dangerouslySetInnerHTML 미사용, 모든 텍스트를 JSX 텍스트 노드로 렌더링

import { useState } from 'react';
import { authFetch } from '@/lib/token';

interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
}

interface Explanation {
  question: string;
  your_answer: number;
  correct_answer: number;
  explanation: string;
}

interface QuizResult {
  score: number;
  total: number;
  passed: boolean;
  mastered: boolean;
  explanations: Explanation[];
}

interface Props {
  quizId: number;
  conceptName: string;
  questions: QuizQuestion[];
  onClose: () => void;
  onMastered?: () => void; // 정복 달성 시 그래프 갱신 콜백
}

export default function QuizModal({
  quizId,
  conceptName,
  questions,
  onClose,
  onMastered,
}: Props) {
  const [selected, setSelected] = useState<(number | null)[]>(
    Array(questions.length).fill(null)
  );
  const [result, setResult] = useState<QuizResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allAnswered =
    selected.length > 0 && selected.every((s) => s !== null);

  const handleSubmit = async () => {
    if (!allAnswered) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await authFetch(`/api/quizzes/${quizId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers: selected }),
      });

      const data = await res.json();

      if (res.status === 409) {
        setError('이미 제출한 퀴즈입니다.');
        return;
      }
      if (!res.ok) {
        setError(data.message || '제출 중 오류가 발생했습니다.');
        return;
      }

      setResult(data);
      if (data.mastered && onMastered) {
        onMastered();
      }
    } catch {
      setError('네트워크 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* 헤더 */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <div>
            <h2 className="font-bold text-[#2D2D2D]">📝 개념 퀴즈</h2>
            <p className="text-xs text-gray-400 mt-0.5">{conceptName}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl font-bold"
          >
            ×
          </button>
        </div>

        <div className="p-5">
          {!result ? (
            /* 문제 풀기 화면 */
            <>
              {questions.map((q, qi) => (
                <div key={q.id} className="mb-6">
                  <p className="text-sm font-medium text-[#2D2D2D] mb-3">
                    {qi + 1}. {q.question}
                  </p>
                  <div className="flex flex-col gap-2">
                    {q.options.map((opt, oi) => (
                      <button
                        key={oi}
                        onClick={() => {
                          const next = [...selected];
                          next[qi] = oi;
                          setSelected(next);
                        }}
                        className={`text-left text-sm px-4 py-2.5 rounded-xl border transition-colors ${
                          selected[qi] === oi
                            ? 'bg-[#EEEDFE] border-[#534AB7] text-[#534AB7] font-medium'
                            : 'bg-gray-50 border-gray-200 text-gray-700 hover:border-[#534AB7]'
                        }`}
                      >
                        {String.fromCharCode(65 + oi)}. {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              {error && (
                <p className="text-sm text-red-500 mb-4">{error}</p>
              )}

              <button
                onClick={handleSubmit}
                disabled={!allAnswered || submitting}
                className="w-full py-3 rounded-xl bg-[#534AB7] text-white font-medium text-sm
                           hover:bg-[#3C3489] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? '채점 중...' : '제출하기'}
              </button>
            </>
          ) : (
            /* 결과 화면 */
            <>
              {/* 점수 카드 */}
              <div
                className={`rounded-xl p-5 text-center mb-5 ${
                  result.passed ? 'bg-[#E1F5EE]' : 'bg-[#FEF3E2]'
                }`}
              >
                <p className="text-3xl font-bold mb-1">
                  {result.score} / {result.total}
                </p>
                <p
                  className={`text-sm font-medium ${
                    result.passed ? 'text-[#0F6E56]' : 'text-[#BA7517]'
                  }`}
                >
                  {result.mastered
                    ? '🎉 정복! 이 개념을 마스터했습니다!'
                    : result.passed
                    ? '✅ 통과!'
                    : '😅 아쉬워요, 다시 도전해보세요!'}
                </p>
              </div>

              {/* 해설 */}
              {result.explanations.map((exp, i) => {
                const correct = exp.your_answer === exp.correct_answer;
                return (
                  <div
                    key={i}
                    className={`mb-4 p-4 rounded-xl border ${
                      correct ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'
                    }`}
                  >
                    <p className="text-sm font-medium text-[#2D2D2D] mb-2">
                      {i + 1}. {exp.question}
                    </p>
                    <p className={`text-xs mb-1 ${correct ? 'text-green-600' : 'text-red-500'}`}>
                      {correct ? '✅ 정답' : `❌ 오답 (정답: ${String.fromCharCode(65 + exp.correct_answer)})`}
                    </p>
                    <p className="text-xs text-gray-600">{exp.explanation}</p>
                  </div>
                );
              })}

              <button
                onClick={onClose}
                className="w-full py-3 rounded-xl bg-[#534AB7] text-white font-medium text-sm
                           hover:bg-[#3C3489] transition-colors"
              >
                닫기
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
