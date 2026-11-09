// lib/qaLogic.ts
// Q&A 도메인 비즈니스 로직 및 유효성 검증

export const MAX_TITLE_LENGTH = 100;
export const MAX_CONTENT_LENGTH = 3000;
export const MIN_CONCEPT_TAGS = 1;
export const MAX_CONCEPT_TAGS = 3;
export const MAX_CONCEPT_NAME_LENGTH = 30;

export interface ValidateQuestionInputResult {
  isValid: boolean;
  error?: string;
  sanitizedTitle?: string;
  sanitizedContent?: string;
  sanitizedConcepts?: string[];
}

export interface ValidateAnswerInputResult {
  isValid: boolean;
  error?: string;
  sanitizedContent?: string;
}

/**
 * 질문 생성 입력 검증
 * - 제목: 1~100자 (trim 후 빈 문자열 불가)
 * - 본문: 1~3000자 (trim 후 빈 문자열 불가)
 * - 개념 태그: 1~3개, 각 trim 후 1~30자, 중복 제거
 */
export function validateQuestionInput(input: {
  title?: unknown;
  content?: unknown;
  concepts?: unknown;
}): ValidateQuestionInputResult {
  if (typeof input.title !== 'string' || !input.title.trim()) {
    return { isValid: false, error: '제목을 입력해주세요.' };
  }
  const title = input.title.trim();
  if (title.length > MAX_TITLE_LENGTH) {
    return { isValid: false, error: `제목은 ${MAX_TITLE_LENGTH}자 이하로 입력해주세요.` };
  }

  if (typeof input.content !== 'string' || !input.content.trim()) {
    return { isValid: false, error: '본문을 입력해주세요.' };
  }
  const content = input.content.trim();
  if (content.length > MAX_CONTENT_LENGTH) {
    return { isValid: false, error: `본문은 ${MAX_CONTENT_LENGTH}자 이하로 입력해주세요.` };
  }

  if (!Array.isArray(input.concepts)) {
    return { isValid: false, error: '개념 태그 목록을 배열 형태로 제공해주세요.' };
  }

  // trim 및 중복 제거
  const conceptSet = new Set<string>();
  for (const item of input.concepts) {
    if (typeof item !== 'string') {
      return { isValid: false, error: '개념 태그는 문자열이어야 합니다.' };
    }
    const trimmed = item.trim();
    if (trimmed.length === 0 || trimmed.length > MAX_CONCEPT_NAME_LENGTH) {
      return {
        isValid: false,
        error: `각 개념 태그는 1~${MAX_CONCEPT_NAME_LENGTH}자 이내여야 합니다.`,
      };
    }
    conceptSet.add(trimmed);
  }

  const concepts = Array.from(conceptSet);
  if (concepts.length < MIN_CONCEPT_TAGS || concepts.length > MAX_CONCEPT_TAGS) {
    return {
      isValid: false,
      error: `개념 태그는 ${MIN_CONCEPT_TAGS}~${MAX_CONCEPT_TAGS}개 사이로 등록해야 합니다.`,
    };
  }

  return {
    isValid: true,
    sanitizedTitle: title,
    sanitizedContent: content,
    sanitizedConcepts: concepts,
  };
}

/**
 * 답변 생성 입력 검증
 * - 본문: 1~3000자 (trim 후 빈 문자열 불가)
 */
export function validateAnswerInput(input: { content?: unknown }): ValidateAnswerInputResult {
  if (typeof input.content !== 'string' || !input.content.trim()) {
    return { isValid: false, error: '답변 본문을 입력해주세요.' };
  }
  const content = input.content.trim();
  if (content.length > MAX_CONTENT_LENGTH) {
    return { isValid: false, error: `답변 본문은 ${MAX_CONTENT_LENGTH}자 이하로 입력해주세요.` };
  }

  return {
    isValid: true,
    sanitizedContent: content,
  };
}

export interface AcceptanceValidationResult {
  isValid: boolean;
  statusCode?: number;
  error?: string;
}

/**
 * 답변 채택 권한 및 상태 검증
 * - 질문 작성자만 채택 가능 (아니면 403)
 * - 이미 채택된 답변이 있는 질문은 중복 채택 불가 (409)
 * - 답변이 해당 질문의 답변이어야 함 (아니면 400)
 */
export function validateAcceptanceRules(params: {
  questionUserId: number;
  currentUserId: number;
  questionAcceptedAnswerId: number | null;
  answerQuestionId: number;
  questionId: number;
}): AcceptanceValidationResult {
  const { questionUserId, currentUserId, questionAcceptedAnswerId, answerQuestionId, questionId } = params;

  if (questionUserId !== currentUserId) {
    return {
      isValid: false,
      statusCode: 403,
      error: '질문 작성자만 답변을 채택할 수 있습니다.',
    };
  }

  if (questionAcceptedAnswerId !== null) {
    return {
      isValid: false,
      statusCode: 409,
      error: '이미 채택된 답변이 존재하는 질문입니다.',
    };
  }

  if (answerQuestionId !== questionId) {
    return {
      isValid: false,
      statusCode: 400,
      error: '해당 질문에 작성된 답변만 채택할 수 있습니다.',
    };
  }

  return { isValid: true };
}
