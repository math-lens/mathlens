// lib/claude.ts
// Claude API 래퍼 — 퀴즈 문제 생성 및 문서 분석(개념·관계·요약 추출)
// 파싱 규칙:
//   1. content 배열에서 type === 'text'인 블록만 사용 (thinking 블록 무시)
//   2. 코드펜스(```json ... ```) 제거 후 JSON 파싱
//   3. JSON이 잘리거나 파싱 실패 시 QuizParseError throw
//   4. API 키는 절대 코드나 로그에 출력하지 않음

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

export interface ExtractedConcept {
  name: string;
  category: string;
  description: string;
  page_number?: number;
}

export interface ExtractedRelation {
  from: string;
  to: string;
  relation_type: string;
  weight: number;
}

export interface DocumentAnalysisResult {
  summary: string;
  concepts: ExtractedConcept[];
  relations: ExtractedRelation[];
}

/** Claude 응답 content 블록에서 text 타입만 추출하고 코드펜스를 제거한 순수 문자열을 반환한다. */
export function extractRawText(content: Array<{ type: string; text?: string }>): string {
  const textBlock = content.find((block) => block.type === 'text');
  if (!textBlock || typeof textBlock.text !== 'string' || !textBlock.text.trim()) {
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

  return raw;
}

/** Claude 응답 content 블록에서 text 타입만 추출하고 코드펜스 제거 후 JSON 파싱 */
export function extractTextAndParse(content: Array<{ type: string; text?: string }>): QuizQuestion[] {
  const raw = extractRawText(content);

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
      !q ||
      typeof q !== 'object' ||
      typeof q.question !== 'string' ||
      !Array.isArray(q.options) ||
      q.options.length !== 4 ||
      q.options.some((opt) => typeof opt !== 'string') ||
      typeof q.answer_index !== 'number' ||
      !Number.isInteger(q.answer_index) ||
      q.answer_index < 0 ||
      q.answer_index > 3 ||
      typeof q.explanation !== 'string'
    ) {
      throw new QuizParseError('문제 형식이 올바르지 않습니다.');
    }
  }

  return questions;
}

/** Claude 응답에서 요약(2~3문장 문자열)을 안전하게 추출한다. */
export function parseSummaryResponse(content: Array<{ type: string; text?: string }>): string {
  const raw = extractRawText(content);
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && typeof (parsed as { summary?: unknown }).summary === 'string') {
      return (parsed as { summary: string }).summary.trim();
    }
  } catch {
    // JSON이 아니면 추출된 일반 텍스트 자체를 요약으로 사용
  }
  return raw;
}

/** Claude 응답에서 문서 분석 결과(요약, 개념 목록, 관계 목록)를 파싱한다. */
export function parseAnalysisResponse(content: Array<{ type: string; text?: string }>): DocumentAnalysisResult {
  const raw = extractRawText(content);

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new QuizParseError(`JSON 파싱 실패: ${raw.slice(0, 80)}...`);
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new QuizParseError('파싱 결과가 객체가 아닙니다.');
  }

  const res = parsed as {
    summary?: unknown;
    concepts?: unknown;
    relations?: unknown;
  };

  const summary = typeof res.summary === 'string' ? res.summary.trim() : '';

  const concepts: ExtractedConcept[] = [];
  if (Array.isArray(res.concepts)) {
    for (const c of res.concepts) {
      if (c && typeof c === 'object' && typeof c.name === 'string' && c.name.trim()) {
        concepts.push({
          name: c.name.trim(),
          category: typeof c.category === 'string' ? c.category : '기타',
          description: typeof c.description === 'string' ? c.description : '',
          page_number: typeof c.page_number === 'number' ? c.page_number : 1,
        });
      }
    }
  }

  const relations: ExtractedRelation[] = [];
  if (Array.isArray(res.relations)) {
    for (const r of res.relations) {
      if (
        r &&
        typeof r === 'object' &&
        typeof r.from === 'string' &&
        typeof r.to === 'string' &&
        r.from.trim() &&
        r.to.trim()
      ) {
        relations.push({
          from: r.from.trim(),
          to: r.to.trim(),
          relation_type: typeof r.relation_type === 'string' ? r.relation_type : 'related',
          weight: typeof r.weight === 'number' ? r.weight : 0.8,
        });
      }
    }
  }

  return { summary, concepts, relations };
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
      model: 'claude-haiku-5-5',
      max_tokens: 2048,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    // API 키 등 민감 정보는 절대 로그에 출력하지 않음
    throw new Error(`Claude API 오류: ${response.status}`);
  }

  const data = (await response.json()) as { content: Array<{ type: string; text?: string }> };
  return extractTextAndParse(data.content);
}

/** Claude로 문서에서 개념, 관계, 요약(2~3문장)을 추출한다. */
export async function analyzeDocumentText(text: string): Promise<DocumentAnalysisResult> {
  const apiKey = process.env.CLAUDE_API_KEY;
  if (!apiKey) {
    throw new Error('CLAUDE_API_KEY가 설정되지 않았습니다.');
  }

  const prompt = `당신은 대학 수학 교육 전문가입니다. 아래 문서에서 핵심 수학 개념들과 그들 간의 관계, 그리고 문서 전체를 요약하는 2~3문장을 추출해 JSON 객체로만 응답하세요.

문서 내용:
${text.slice(0, 8000)}

출력 형식 (JSON 객체만, 다른 텍스트 없이):
{
  "summary": "문서의 핵심 내용을 요약하는 2~3개의 완성된 문장.",
  "concepts": [
    {
      "name": "개념명",
      "category": "수학 분류 (예: 선형대수, 미적분, 이산수학, 확률통계 등)",
      "description": "개념 설명",
      "page_number": 1
    }
  ],
  "relations": [
    {
      "from": "선행 또는 출발 개념명",
      "to": "후행 또는 도착 개념명",
      "relation_type": "prerequisite" 또는 "related",
      "weight": 0.8
    }
  ]
}

규칙:
- concepts는 최소 2개 이상 추출
- relations의 from과 to는 반드시 concepts에 포함된 개념명이어야 함
- 한국어로 작성`;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-5-5',
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    throw new Error(`Claude API 오류: ${response.status}`);
  }

  const data = (await response.json()) as { content: Array<{ type: string; text?: string }> };
  return parseAnalysisResponse(data.content);
}
