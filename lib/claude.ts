// lib/claude.ts
// Claude API 래퍼 — 퀴즈 문제 생성 및 문서 분석(개념·관계·요약 추출)
// 파싱 규칙:
//   1. content 배열에서 type === 'text'인 블록만 사용 (thinking 블록 무시)
//   2. 코드펜스(```json ... ```) 제거 후 JSON 파싱
//   3. JSON이 잘리거나 파싱 실패 시 QuizParseError throw
//   4. API 키는 절대 코드나 로그에 출력하지 않음
//   5. stop_reason === 'max_tokens' → "응답이 잘림"으로 처리해 Error throw (failed 전환용)
//
// 개념명(name) 길이 규칙:
//   - 프롬프트에서 15자 이내 핵심 명사구로 명시(권장)
//   - 저장 전 검증: 20자를 초과하면 20자로 잘라내기(slice)
//   - description: 60자를 초과하면 60자로 잘라내기(slice)

import { QUIZ_QUESTION_COUNT } from './quizConstants';
import {
  MAX_CONCEPTS_COUNT,
  MAX_ANALYSIS_TEXT_LENGTH,
  CLAUDE_TIMEOUT_MS,
  MAX_CONCEPT_NAME_LENGTH,
  MAX_CONCEPT_DESC_LENGTH,
} from './documentConstants';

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

/** Claude 응답 content 블록에서 text 타입만 추출하고 코드펜스 제거 및 [ ... ] 추출 후 JSON 파싱 */
export function extractTextAndParse(content: Array<{ type: string; text?: string }>): QuizQuestion[] {
  const raw = extractRawText(content);

  // 첫 '[' 부터 마지막 ']' 사이만 추출해 앞뒤 설명문 제거
  const firstBracket = raw.indexOf('[');
  const lastBracket = raw.lastIndexOf(']');
  if (firstBracket === -1 || lastBracket === -1 || firstBracket >= lastBracket) {
    throw new QuizParseError(`JSON 파싱 실패: 대괄호([])를 찾을 수 없습니다. (${raw.slice(0, 80)}...)`);
  }

  const jsonText = raw.slice(firstBracket, lastBracket + 1);

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new QuizParseError(`JSON 파싱 실패: ${raw.slice(0, 80)}...`);
  }

  if (!Array.isArray(parsed)) {
    throw new QuizParseError('파싱 결과가 배열이 아닙니다.');
  }

  const questions = parsed as QuizQuestion[];
  if (questions.length === 0) {
    throw new QuizParseError('파싱 결과가 빈 배열입니다.');
  }

  for (const q of questions) {
    if (
      !q ||
      typeof q !== 'object' ||
      typeof q.question !== 'string' ||
      !q.question.trim() ||
      !Array.isArray(q.options) ||
      q.options.length !== 4 ||
      q.options.some((opt) => typeof opt !== 'string' || !opt.trim()) ||
      typeof q.answer_index !== 'number' ||
      !Number.isInteger(q.answer_index) ||
      q.answer_index < 0 ||
      q.answer_index > 3 ||
      typeof q.explanation !== 'string' ||
      !q.explanation.trim()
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

  // 1. summary 파싱: 문자열 또는 문자열 배열(2~3개) 지원, 줄바꿈으로 연결
  let summary = '';
  if (Array.isArray(res.summary)) {
    summary = res.summary
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter((s) => s.length > 0)
      .join('\n');
  } else if (typeof res.summary === 'string') {
    summary = res.summary.trim();
  }

  // 2. concepts 검증 및 중복 제거
  // - name: 문자열, 비어있지 않음, 100자 이하
  // - description: 문자열, 500자 이하
  // - name 기준 중복 제거
  // - 최대 MAX_CONCEPTS_COUNT(15개) 제한
  const concepts: ExtractedConcept[] = [];
  const seenNames = new Set<string>();

  if (Array.isArray(res.concepts)) {
    for (const c of res.concepts) {
      if (!c || typeof c !== 'object') continue;

      let name = typeof c.name === 'string' ? c.name.trim() : '';
      if (!name) continue;
      // 20자 초과이면 잘라내기 (저장 전 정리)
      if (name.length > MAX_CONCEPT_NAME_LENGTH) {
        name = name.slice(0, MAX_CONCEPT_NAME_LENGTH);
      }

      let desc = typeof c.description === 'string' ? c.description.trim() : '';
      if (typeof c.description !== 'undefined' && typeof c.description !== 'string') continue;
      // 60자 초과이면 잘라내기 (저장 전 정리)
      if (desc.length > MAX_CONCEPT_DESC_LENGTH) {
        desc = desc.slice(0, MAX_CONCEPT_DESC_LENGTH);
      }

      if (seenNames.has(name)) continue;
      seenNames.add(name);

      concepts.push({
        name,
        category: typeof c.category === 'string' && c.category.trim() ? c.category.trim() : '기타',
        description: desc,
        page_number:
          typeof c.page_number === 'number' && Number.isInteger(c.page_number) && c.page_number > 0
            ? c.page_number
            : 1,
      });

      if (concepts.length >= MAX_CONCEPTS_COUNT) break;
    }
  }

  const validConceptNames = new Set(concepts.map((c) => c.name));

  // 3. relations 검증
  // - from, to는 반드시 유효한 concepts의 name에 포함되어야 함
  // - 일치하지 않는 관계 및 자기 루프(from === to)는 버림
  // - relation_type: 'prerequisite' 또는 'related' (기본 'related')
  // - weight: 0~1 사이로 제한
  const relations: ExtractedRelation[] = [];
  if (Array.isArray(res.relations)) {
    for (const r of res.relations) {
      if (!r || typeof r !== 'object') continue;

      const from = typeof r.from === 'string' ? r.from.trim() : '';
      const to = typeof r.to === 'string' ? r.to.trim() : '';

      if (!from || !to || from === to) continue;
      if (!validConceptNames.has(from) || !validConceptNames.has(to)) continue;

      const rawType = typeof r.relation_type === 'string' ? r.relation_type.trim().toLowerCase() : '';
      const relationType = rawType === 'prerequisite' ? 'prerequisite' : 'related';

      let weight = typeof r.weight === 'number' ? r.weight : 0.8;
      if (isNaN(weight) || weight < 0) weight = 0;
      if (weight > 1) weight = 1;

      relations.push({
        from,
        to,
        relation_type: relationType,
        weight,
      });
    }
  }

  return { summary, concepts, relations };
}

/** Claude로 객관식 문제를 생성한다 (최대 1회 재시도, 파싱/잘림 방어). */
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
- 수식은 LaTeX나 백슬래시 없이 일반 텍스트로 쓴다(예: n(n+1)/2).
- JSON 배열만 출력하고, 앞뒤에 다른 문장이나 코드블록을 붙이지 않는다.
- 모든 문자열 값에 줄바꿈 문자 대신 공백을 쓰고, 큰따옴표는 사용하지 않는다.
- 한국어로 작성`;

  const MAX_ATTEMPTS = 2;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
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
        signal: AbortSignal.timeout(CLAUDE_TIMEOUT_MS),
      });

      if (!response.ok) {
        // API 키 등 민감 정보는 절대 로그에 출력하지 않음
        throw new Error(`Claude API 오류: ${response.status}`);
      }

      const data = (await response.json()) as {
        stop_reason?: string;
        content: Array<{ type: string; text?: string }>;
      };

      const stopReason = data.stop_reason ?? 'unknown';

      // stop_reason이 max_tokens인 경우 "응답이 잘림"으로 처리
      if (stopReason === 'max_tokens') {
        const textBlock = data.content?.find((b) => b.type === 'text');
        const raw = textBlock?.text ?? '';
        console.error(
          `[generateQuizQuestions] QuizParseError 발생 (시도 ${attempt}/${MAX_ATTEMPTS}) — stop_reason: max_tokens (응답이 잘림), 앞200: ${raw.slice(0, 200)}, 끝200: ${raw.slice(-200)}`
        );
        throw new QuizParseError('응답이 길이 제한으로 잘렸습니다. (stop_reason: max_tokens)');
      }

      try {
        return extractTextAndParse(data.content);
      } catch (parseErr) {
        const textBlock = data.content?.find((b) => b.type === 'text');
        const raw = textBlock?.text ?? '';
        console.error(
          `[generateQuizQuestions] QuizParseError 발생 (시도 ${attempt}/${MAX_ATTEMPTS}) — stop_reason: ${stopReason}, 앞200: ${raw.slice(0, 200)}, 끝200: ${raw.slice(-200)}`
        );
        throw parseErr;
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < MAX_ATTEMPTS) {
        console.warn(
          `[generateQuizQuestions] 1차 시도 실패 (${lastError.message}), 재시도합니다...`
        );
      }
    }
  }

  throw lastError || new QuizParseError('퀴즈를 생성하지 못했습니다. 잠시 후 다시 시도해주세요');
}

/** Claude로 문서에서 개념, 관계, 요약(2~3문장)을 추출한다. */
export async function analyzeDocument(text: string): Promise<DocumentAnalysisResult> {
  const apiKey = process.env.CLAUDE_API_KEY;
  if (!apiKey) {
    throw new Error('CLAUDE_API_KEY가 설정되지 않았습니다.');
  }

  const prompt = `당신은 대학 수학 교육 전문가입니다. 아래 문서에서 핵심 수학 개념들과 그들 간의 관계, 그리고 문서 전체를 요약하는 2~3문장을 추출해 JSON 객체로만 응답하세요.

문서 내용:
${text.slice(0, MAX_ANALYSIS_TEXT_LENGTH)}

출력 형식 (JSON 객체만, 다른 텍스트 없이):
{
  "summary": ["핵심 문장 1 (100자 이내)", "핵심 문장 2 (100자 이내)"],
  "concepts": [
    {
      "name": "개념명 (15자 이내 짧은 명사구, 수식·기호 금지)",
      "category": "수학 분류 (예: 선형대수, 미적분, 이산수학, 확률통계 등)",
      "description": "60자 이내 한 문장 설명",
      "page_number": 1
    }
  ],
  "relations": [
    {
      "from": "출발 개념명 (concepts의 name과 정확히 일치)",
      "to": "도착 개념명 (concepts의 name과 정확히 일치)",
      "relation_type": "prerequisite 또는 related",
      "weight": 0.8
    }
  ]
}

규칙:
- summary: 2~3문장, 문장당 100자 이내
- concepts: 최대 ${MAX_CONCEPTS_COUNT}개, name은 15자 이내 짧은 명사구(수식·기호 사용 금지), description은 60자 이내 한 문장
- relations의 from과 to는 반드시 concepts에 포함된 개념명과 정확히 일치해야 하며, 서로 다른 개념이어야 함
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
      max_tokens: 8192,
      messages: [{ role: 'user', content: prompt }],
    }),
    signal: AbortSignal.timeout(CLAUDE_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Claude API 오류: ${response.status}`);
  }

  const data = (await response.json()) as {
    stop_reason?: string;
    content: Array<{ type: string; text?: string }>;
  };

  // stop_reason 및 content 블록 타입 로깅 (디버깅용, API 키·문서 전문 미포함)
  const blockTypes = data.content.map((b) => b.type).join(', ');
  console.log(`[analyzeDocument] stop_reason=${data.stop_reason ?? 'unknown'}, blocks=[${blockTypes}]`);

  if (data.stop_reason === 'max_tokens') {
    // 응답이 잘린 경우 끝부분 일부를 로그에 남긴다 (API 키·문서 전문 미포함)
    const textBlock = data.content.find((b) => b.type === 'text');
    const rawTail = textBlock?.text?.slice(-200) ?? '';
    console.error(
      `[analyzeDocument] 응답이 잘림 — stop_reason=max_tokens, 응답 끝200: ${rawTail}`
    );
    throw new Error('응답이 길이 제한으로 잘렸습니다. (stop_reason: max_tokens)');
  }

  try {
    return parseAnalysisResponse(data.content);
  } catch (err) {
    // 파싱 실패 시 응답 원문의 앞 200자, 끝 200자를 로그로 남긴다 (API 키·문서 전문 미포함)
    const textBlock = data.content.find((b) => b.type === 'text');
    const raw = textBlock?.text ?? '';
    console.error(
      `[analyzeDocument] 파싱 실패 — 앞200: ${raw.slice(0, 200)} ... 끝200: ${raw.slice(-200)}`
    );
    throw err;
  }
}

export const analyzeDocumentText = analyzeDocument;
