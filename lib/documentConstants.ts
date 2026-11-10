// lib/documentConstants.ts
// 문서 분석 파이프라인 상수 정의

export const DEFAULT_DAILY_ANALYSIS_LIMIT = 10;
export const MAX_CONCEPTS_COUNT = 15;
export const MAX_ANALYSIS_TEXT_LENGTH = 15000;
export const ANALYSIS_TIMEOUT_MINUTES = 10;
export const CLAUDE_TIMEOUT_MS = 60000;

/** 개념명(name) 최대 허용 글자 수 — 초과 시 slice로 잘라냄 */
export const MAX_CONCEPT_NAME_LENGTH = 20;
/** 개념 설명(description) 최대 허용 글자 수 — 초과 시 slice로 잘라냄 */
export const MAX_CONCEPT_DESC_LENGTH = 60;

/** PDF 텍스트 추출 최소 글자 수 — 미달 시 이미지 위주 PDF 경고 */
export const MIN_PDF_TEXT_LENGTH = 500;
