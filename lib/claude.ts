// lib/claude.ts
// Claude API 래퍼 — 퀴즈 문제 생성
// 파싱 규칙:
//   1. content 배열에서 type === 'text'인 블록만 사용 (thinking 블록 무시)
//   2. 코드펜스(```json ... ```) 제거 후 JSON 파싱
//   3. JSON이 잘리거나 파싱 실패 시 QuizParseError throw
//   4. API 키는 절대 로그에 출력하지 않음

import { QUIZ_QUESTION_COUNT } from './quizConstants';

export class QuizParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuizParseError';
  }
}

export interface QuizQuestion {
  question: string;
  options: [string, string, string, string];
  answer_index: number;
  explanation: string;
}

/** Claude 응답 content 블록에서 text 타입만 추출하고 코드펜스 제거 후 JSON 파싱 */
function extractTextAndParse(content: Array<{ type: string; text?: string }>): QuizQuestion[] {
  // type이 'text'인 블록만 사용 (thinking 블록 등 무시)
  const textBlock = content.find((block) => block.type === 'text');
  if (!textBlock || typeof textBlock.text !== 'string') {
    throw new QuizParseError('Claude 응답에 text 블록이 없습니다.');
  }

  let raw = textBlock.text.trim();

  // 코드펜스 제거: ```json ... ``` 또는 ``` ... ```
  const codeBlockMatch = raw.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (codeBlockMatch) {
    raw = codeBlockMatch[1].trim();
  } else {
    raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new QuizParseError(`JSON 파싱 실패: ${raw.slice(0, 80)}...`);
  }

  if (!Array.isArray(parsed)) {
    throw new QuizParseError('파싱 결과가 배열이 아닙니다.');
  }

  const questions = parsed as QuizQuestion[];
  for (const q of questions) {
    if (
      !q || typeof q !== 'object' || typeof q.question !== 'string' ||
      !Array.isArray(q.options) ||
      q.options.length !== 4 ||
      q.options.some((opt) => typeof opt !== 'string') || typeof q.answer_index !== 'number' || !Number.isInteger(q.answer_index) || q.answer_index < 0 || q.answer_index > 3 ||
      typeof q.explanation !== 'string'
    ) {
      throw new QuizParseError('문제 형식이 올바르지 않습니다.');
    }
  }

  return questions;
}

/** Claude로 객관식 문제를 생성한다. */
export async function generateQuizQuestions(
  conceptName: string,
  conceptDescription: string | null
): Promise<QuizQuestion[]> {
  const apiKey = process.env.CLAUDE_API_KEY;
  if (!apiKey) {
    throw new Error('CLAUDE_API_KEY가 설정되지 않았습니다.');
  }

  const prompt = `당신은 대학 수학 교수입니다. 아래 개념에 대해 대학교 1~2학년 수준의 객관식 문제 ${QUIZ_QUESTION_COUNT}개를 JSON 배열로만 출력하세요.

개념: ${conceptName}
${conceptDescription ? `설명: ${conceptDescription}` : ''}

출력 형식 (JSON 배열만, 다른 텍스트 없이):
[
  {
    "question": "문제 내용",
    "options": ["선택지A", "선택지B", "선택지C", "선택지D"],
    "answer_index": 0,
    "explanation": "정답 해설"
  }
]

규칙:
- answer_index는 0~3 사이의 정수
- 각 문제는 서로 다른 내용
- 한국어로 작성`;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-3-5-haiku-20241022',
      max_tokens: 2048,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    // API 키 등 민감 정보는 절대 로그에 출력하지 않음
    throw new Error(`Claude API 오류: ${response.status}`);
  }

  const data = await response.json() as { content: Array<{ type: string; text?: string }> };
  return extractTextAndParse(data.content);
}

/** 테스트용: content 블록을 직접 파싱 (mock에서 활용) */
export { extractTextAndParse };
