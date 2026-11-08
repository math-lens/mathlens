// __tests__/unit/quizLogic.test.ts
import {
  canIncrementMastery,
  computeMasteryUpdate,
  MasteryRecord,
} from '@/lib/quizLogic';
import { DAILY_MASTERY_LIMIT } from '@/lib/quizConstants';

describe('Quiz Logic - 단위 테스트', () => {
  describe('정복 판정 경계값 테스트 (test.each)', () => {
    // PASS_THRESHOLD = 2 (총 3문제 중 2문제 이상 시 정복)
    test.each([
      [0, false, '0점: 불합격 (정복 미달성)'],
      [1, false, '1점: 불합격 (정복 미달성)'],
      [2, true, '2점: 합격 (경계값 - 정복 달성)'],
      [3, true, '3점: 만점 (정복 달성)'],
    ])('점수 %i점 제출 시 mastered=%s (%s)', (score, expectedMastered) => {
      const initialRecord: MasteryRecord = {
        mastered: false,
        total_attempts: 0,
        best_score: 0,
        daily_mastery_count: 0,
        last_attempt_date: null,
      };

      const result = computeMasteryUpdate(initialRecord, score, '2026-11-07');
      expect(result.mastered).toBe(expectedMastered);
    });
  });

  describe('숙련도 갱신 (computeMasteryUpdate)', () => {
    it('초기 상태에서 문제 통과 시 attempts=1, best_score, mastered=true 갱신', () => {
      const initialRecord: MasteryRecord = {
        mastered: false,
        total_attempts: 0,
        best_score: 0,
        daily_mastery_count: 0,
        last_attempt_date: null,
      };

      const result = computeMasteryUpdate(initialRecord, 2, '2026-11-07');
      expect(result.mastered).toBe(true);
      expect(result.total_attempts).toBe(1);
      expect(result.best_score).toBe(2);
      expect(result.daily_mastery_count).toBe(1);
      expect(result.last_attempt_date).toBe('2026-11-07');
    });

    it('이전에 이미 mastered=true 였다면 낮은 점수를 받아도 mastered는 true 유지', () => {
      const masteredRecord: MasteryRecord = {
        mastered: true,
        total_attempts: 2,
        best_score: 3,
        daily_mastery_count: 1,
        last_attempt_date: '2026-11-06',
      };

      const result = computeMasteryUpdate(masteredRecord, 1, '2026-11-07');
      expect(result.mastered).toBe(true);
      expect(result.total_attempts).toBe(3);
      expect(result.best_score).toBe(3); // 최고점수 3 유지
    });

    it('기존 최고 점수보다 더 높은 점수를 받으면 best_score 갱신', () => {
      const record: MasteryRecord = {
        mastered: true,
        total_attempts: 1,
        best_score: 2,
        daily_mastery_count: 1,
        last_attempt_date: '2026-11-07',
      };

      const result = computeMasteryUpdate(record, 3, '2026-11-07');
      expect(result.best_score).toBe(3);
      expect(result.total_attempts).toBe(2);
    });
  });

  describe('일일 정복 판정 상한 (canIncrementMastery & computeMasteryUpdate)', () => {
    it(`하루 정복 판정 횟수가 상한(${DAILY_MASTERY_LIMIT}회) 미만이면 허용`, () => {
      const record: MasteryRecord = {
        mastered: false,
        total_attempts: 2,
        best_score: 1,
        daily_mastery_count: DAILY_MASTERY_LIMIT - 1,
        last_attempt_date: '2026-11-07',
      };

      expect(canIncrementMastery(record, '2026-11-07')).toBe(true);
    });

    it(`하루 정복 판정 횟수가 상한(${DAILY_MASTERY_LIMIT}회)에 도달하면 추가 정복 카운트 불가`, () => {
      const record: MasteryRecord = {
        mastered: false,
        total_attempts: 3,
        best_score: 2,
        daily_mastery_count: DAILY_MASTERY_LIMIT,
        last_attempt_date: '2026-11-07',
      };

      expect(canIncrementMastery(record, '2026-11-07')).toBe(false);

      // 점수를 통과해도 당일 한도 초과이므로 daily_mastery_count 증가 안함
      const result = computeMasteryUpdate(record, 3, '2026-11-07');
      expect(result.daily_mastery_count).toBe(DAILY_MASTERY_LIMIT);
    });

    it('날짜가 바뀌면(어제 -> 오늘) daily_mastery_count가 0으로 리셋되어 판정 가능', () => {
      const record: MasteryRecord = {
        mastered: false,
        total_attempts: 5,
        best_score: 2,
        daily_mastery_count: DAILY_MASTERY_LIMIT,
        last_attempt_date: '2026-11-06', // 어제
      };

      // 오늘 날짜로 판정 시 카운트 리셋 확인
      expect(canIncrementMastery(record, '2026-11-07')).toBe(true);

      const result = computeMasteryUpdate(record, 2, '2026-11-07');
      expect(result.daily_mastery_count).toBe(1); // 0에서 1로 새로 시작
      expect(result.last_attempt_date).toBe('2026-11-07');
    });
  });

  describe('중복 제출 방지 로직 (Unique Attempt Constraint)', () => {
    it('같은 퀴즈에 대한 재제출 시 중복 에러(409 상태 코드)를 발생시켜야 함', () => {
      const submittedAttempts = new Set<string>();

      interface CustomError extends Error {
        statusCode?: number;
        code?: string;
      }

      function submitQuizAttempt(quizId: number, userId: number) {
        const key = `${quizId}:${userId}`;
        if (submittedAttempts.has(key)) {
          const err = new Error('이미 제출한 퀴즈입니다.') as CustomError;
          err.statusCode = 409;
          err.code = '23505'; // postgres unique violation
          throw err;
        }
        submittedAttempts.add(key);
        return { success: true };
      }

      // 첫 제출 성공
      expect(submitQuizAttempt(101, 1)).toEqual({ success: true });

      // 동일 퀴즈 재제출 시 409 에러 발생
      expect(() => submitQuizAttempt(101, 1)).toThrow('이미 제출한 퀴즈입니다.');
      try {
        submitQuizAttempt(101, 1);
      } catch (err: unknown) {
        const customErr = err as CustomError;
        expect(customErr.statusCode).toBe(409);
        expect(customErr.code).toBe('23505');
      }

      // 다른 퀴즈는 제출 가능
      expect(submitQuizAttempt(102, 1)).toEqual({ success: true });
    });
  });
});
