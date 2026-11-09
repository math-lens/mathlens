// __tests__/unit/qaLogic.test.ts
import {
  validateQuestionInput,
  validateAnswerInput,
  validateAcceptanceRules,
  MAX_TITLE_LENGTH,
  MAX_CONTENT_LENGTH,
  MAX_CONCEPT_NAME_LENGTH,
} from '@/lib/qaLogic';

describe('Q&A Logic - 단위 테스트', () => {
  describe('질문 입력 유효성 검증 (validateQuestionInput)', () => {
    it('정상적인 제목, 본문, 개념 태그 입력 시 통과해야 함', () => {
      const res = validateQuestionInput({
        title: '명제논리의 조건명제 질문입니다',
        content: 'p가 거짓일 때 전체 조건명제가 참이 되는 이유가 궁금합니다.',
        concepts: ['명제논리', '부울 대수'],
      });

      expect(res.isValid).toBe(true);
      expect(res.sanitizedTitle).toBe('명제논리의 조건명제 질문입니다');
      expect(res.sanitizedConcepts).toEqual(['명제논리', '부울 대수']);
    });

    it('제목이 누락되거나 빈 문자열(공백 포함)인 경우 실패해야 함', () => {
      expect(validateQuestionInput({ title: '', content: '본문', concepts: ['명제'] }).isValid).toBe(false);
      expect(validateQuestionInput({ title: '   ', content: '본문', concepts: ['명제'] }).isValid).toBe(false);
      expect(validateQuestionInput({ title: undefined, content: '본문', concepts: ['명제'] }).isValid).toBe(false);
    });

    it(`제목이 ${MAX_TITLE_LENGTH}자를 초과하면 실패해야 함`, () => {
      const longTitle = 'a'.repeat(MAX_TITLE_LENGTH + 1);
      const res = validateQuestionInput({
        title: longTitle,
        content: '정상 본문',
        concepts: ['개념'],
      });
      expect(res.isValid).toBe(false);
      expect(res.error).toContain(`${MAX_TITLE_LENGTH}자 이하`);
    });

    it('본문이 누락되거나 빈 문자열(공백 포함)인 경우 실패해야 함', () => {
      expect(validateQuestionInput({ title: '제목', content: '', concepts: ['명제'] }).isValid).toBe(false);
      expect(validateQuestionInput({ title: '제목', content: '   ', concepts: ['명제'] }).isValid).toBe(false);
      expect(validateQuestionInput({ title: '제목', content: undefined, concepts: ['명제'] }).isValid).toBe(false);
    });

    it(`본문이 ${MAX_CONTENT_LENGTH}자를 초과하면 실패해야 함`, () => {
      const longContent = 'a'.repeat(MAX_CONTENT_LENGTH + 1);
      const res = validateQuestionInput({
        title: '정상 제목',
        content: longContent,
        concepts: ['개념'],
      });
      expect(res.isValid).toBe(false);
      expect(res.error).toContain(`${MAX_CONTENT_LENGTH}자 이하`);
    });

    // test.each를 활용한 개념 태그 개수 경계값 테스트 (0개, 1개, 2개, 3개, 4개)
    describe('개념 태그 개수 경계값 검증 (test.each)', () => {
      test.each([
        { tagCount: 0, tags: [], expectedValid: false, desc: '0개 태그 (하한 미달 - 실패)' },
        { tagCount: 1, tags: ['개념1'], expectedValid: true, desc: '1개 태그 (최소 경계값 - 통과)' },
        { tagCount: 2, tags: ['개념1', '개념2'], expectedValid: true, desc: '2개 태그 (중간값 - 통과)' },
        { tagCount: 3, tags: ['개념1', '개념2', '개념3'], expectedValid: true, desc: '3개 태그 (상한 경계값 - 통과)' },
        { tagCount: 4, tags: ['개념1', '개념2', '개념3', '개념4'], expectedValid: false, desc: '4개 태그 (최대 3개 초과 - 실패)' },
      ])('$desc', ({ tags, expectedValid }) => {
        const res = validateQuestionInput({
          title: '유효한 제목입니다',
          content: '유효한 본문 내용입니다.',
          concepts: tags,
        });
        expect(res.isValid).toBe(expectedValid);
        if (expectedValid) {
          expect(res.sanitizedConcepts).toEqual(tags);
        } else {
          expect(res.error).toBeDefined();
        }
      });
    });

    it('개념 태그에 중복된 이름이 있는 경우 중복을 제거하고 유효성을 판단해야 함', () => {
      // 4개 입력되었지만 중복 제거 후 2개 -> 통과
      const res = validateQuestionInput({
        title: '제목',
        content: '본문',
        concepts: ['명제논리', '부울 대수', '명제논리', ' 부울 대수 '],
      });
      expect(res.isValid).toBe(true);
      expect(res.sanitizedConcepts).toEqual(['명제논리', '부울 대수']);
    });

    it('개념 태그에 중복 제거 후 0개가 되면 실패해야 함', () => {
      const res = validateQuestionInput({
        title: '제목',
        content: '본문',
        concepts: ['   '],
      });
      expect(res.isValid).toBe(false);
    });

    it(`개념 태그 이름이 ${MAX_CONCEPT_NAME_LENGTH}자를 초과하면 실패해야 함`, () => {
      const longName = '가'.repeat(MAX_CONCEPT_NAME_LENGTH + 1);
      const res = validateQuestionInput({
        title: '제목',
        content: '본문',
        concepts: [longName],
      });
      expect(res.isValid).toBe(false);
      expect(res.error).toContain(`${MAX_CONCEPT_NAME_LENGTH}자 이내`);
    });
  });

  describe('답변 입력 유효성 검증 (validateAnswerInput)', () => {
    it('정상적인 답변 본문 입력 시 통과해야 함', () => {
      const res = validateAnswerInput({ content: '이것은 답변 내용입니다.' });
      expect(res.isValid).toBe(true);
      expect(res.sanitizedContent).toBe('이것은 답변 내용입니다.');
    });

    it('답변 본문이 빈 문자열이거나 공백만 있는 경우 실패해야 함', () => {
      expect(validateAnswerInput({ content: '' }).isValid).toBe(false);
      expect(validateAnswerInput({ content: '   ' }).isValid).toBe(false);
      expect(validateAnswerInput({ content: undefined }).isValid).toBe(false);
    });

    it(`답변 본문이 ${MAX_CONTENT_LENGTH}자를 초과하면 실패해야 함`, () => {
      const longContent = 'b'.repeat(MAX_CONTENT_LENGTH + 1);
      const res = validateAnswerInput({ content: longContent });
      expect(res.isValid).toBe(false);
      expect(res.error).toContain(`${MAX_CONTENT_LENGTH}자 이하`);
    });
  });

  describe('답변 채택 자격 및 규칙 검증 (validateAcceptanceRules)', () => {
    const baseParams = {
      questionUserId: 10,
      currentUserId: 10,
      questionAcceptedAnswerId: null,
      answerQuestionId: 100,
      questionId: 100,
    };

    it('질문 작성자가 해당 질문의 미채택 답변을 채택할 경우 정상 통과해야 함', () => {
      const res = validateAcceptanceRules(baseParams);
      expect(res.isValid).toBe(true);
      expect(res.statusCode).toBeUndefined();
    });

    it('질문 작성자가 아닌 다른 사용자가 채택을 시도하면 403 Forbidden을 반환해야 함', () => {
      const res = validateAcceptanceRules({
        ...baseParams,
        currentUserId: 999, // 다른 사용자
      });
      expect(res.isValid).toBe(false);
      expect(res.statusCode).toBe(403);
      expect(res.error).toContain('질문 작성자만');
    });

    it('이미 채택된 답변이 있는 질문에 다시 채택을 시도하면 409 Conflict를 반환해야 함', () => {
      const res = validateAcceptanceRules({
        ...baseParams,
        questionAcceptedAnswerId: 55, // 이미 채택된 답변 ID 존재
      });
      expect(res.isValid).toBe(false);
      expect(res.statusCode).toBe(409);
      expect(res.error).toContain('이미 채택된 답변');
    });

    it('다른 질문에 달린 답변을 채택하려고 하면 400 Bad Request를 반환해야 함', () => {
      const res = validateAcceptanceRules({
        ...baseParams,
        answerQuestionId: 999, // 다른 질문 번호
        questionId: 100,
      });
      expect(res.isValid).toBe(false);
      expect(res.statusCode).toBe(400);
      expect(res.error).toContain('해당 질문에 작성된 답변만');
    });
  });
});
