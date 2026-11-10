// __tests__/unit/pdfTextWarning.test.ts
// PDF 이미지 위주 경고 로직 단위 테스트
// - MIN_PDF_TEXT_LENGTH(500자) 미만이면 경고 메시지 반환
// - 500자 이상이면 경고 없음
// - txt/md 파일은 텍스트 길이와 상관없이 경고 없음

import { MIN_PDF_TEXT_LENGTH } from '@/lib/documentConstants';

/** route.ts의 pdfTextWarning 계산 로직을 추출한 순수 함수 (테스트용) */
function computePdfTextWarning(
  fileType: string | undefined,
  extractedText: string
): string | undefined {
  if (fileType === 'pdf' && extractedText.trim().length < MIN_PDF_TEXT_LENGTH) {
    return '이미지 위주 PDF라 일부만 분석될 수 있음';
  }
  return undefined;
}

describe('PDF 텍스트 길이 경고 — MIN_PDF_TEXT_LENGTH 상수 및 로직', () => {
  it('MIN_PDF_TEXT_LENGTH 상수가 500이어야 함', () => {
    expect(MIN_PDF_TEXT_LENGTH).toBe(500);
  });

  it('PDF이고 텍스트가 499자이면 경고 메시지를 반환해야 함', () => {
    const shortText = '가'.repeat(499);
    expect(computePdfTextWarning('pdf', shortText)).toBe(
      '이미지 위주 PDF라 일부만 분석될 수 있음'
    );
  });

  it('PDF이고 텍스트가 1자이면 경고 메시지를 반환해야 함', () => {
    expect(computePdfTextWarning('pdf', 'A')).toBe(
      '이미지 위주 PDF라 일부만 분석될 수 있음'
    );
  });

  it('PDF이고 텍스트가 정확히 500자이면 경고 없음(undefined)을 반환해야 함', () => {
    const text500 = 'B'.repeat(500);
    expect(computePdfTextWarning('pdf', text500)).toBeUndefined();
  });

  it('PDF이고 텍스트가 1000자이면 경고 없음(undefined)을 반환해야 함', () => {
    const longText = '나'.repeat(1000);
    expect(computePdfTextWarning('pdf', longText)).toBeUndefined();
  });

  it('txt 파일은 텍스트가 짧아도 경고를 반환하지 않아야 함', () => {
    expect(computePdfTextWarning('txt', '짧은 텍스트')).toBeUndefined();
  });

  it('md 파일은 텍스트가 짧아도 경고를 반환하지 않아야 함', () => {
    expect(computePdfTextWarning('md', '짧은 마크다운')).toBeUndefined();
  });

  it('fileType이 undefined이면 경고를 반환하지 않아야 함', () => {
    expect(computePdfTextWarning(undefined, '짧은 텍스트')).toBeUndefined();
  });

  it('PDF이지만 텍스트가 공백으로만 구성된 경우 trim 후 0자이므로 경고를 반환해야 함', () => {
    // 공백만 있는 경우 — trim 후 0자
    expect(computePdfTextWarning('pdf', '   ')).toBe(
      '이미지 위주 PDF라 일부만 분석될 수 있음'
    );
  });
});
