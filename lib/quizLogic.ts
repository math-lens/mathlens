// lib/quizLogic.ts
// 순수 로직 함수 — DB 의존 없이 테스트 가능하도록 분리
// 정복은 "한 번이라도 통과한 이력"으로 정의한다. 이후 실패해도 유지하고,
// 현재 숙련도는 best_score와 total_attempts로 보완한다.

import { PASS_THRESHOLD, DAILY_MASTERY_LIMIT } from './quizConstants';

export interface MasteryRecord {
  mastered: boolean;
  total_attempts: number;
  best_score: number;
  daily_mastery_count: number;
  last_attempt_date: string | null; // 'YYYY-MM-DD' 또는 null
}

export function todayString(now: Date = new Date()): string {
  // 'sv-SE' 로캘은 YYYY-MM-DD 형식으로 출력된다
  return now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
}

/**
 * 일일 정복 판정 횟수를 체크한다.
 * - last_attempt_date가 오늘이 아니면 daily_mastery_count를 0으로 리셋
 * - daily_mastery_count >= DAILY_MASTERY_LIMIT이면 false(스킵) 반환
 */
export function canIncrementMastery(
  record: MasteryRecord,
  today: string = todayString()
): boolean {
  const lastDate = record.last_attempt_date;
  const countToday = lastDate === today ? record.daily_mastery_count : 0;
  return countToday < DAILY_MASTERY_LIMIT;
}

/**
 * 채점 결과로 mastery 레코드를 업데이트한다.
 * 반환값은 DB에 upsert할 필드 집합이다.
 */
export function computeMasteryUpdate(
  record: MasteryRecord,
  score: number,
  today: string = todayString()
): {
  mastered: boolean;
  total_attempts: number;
  best_score: number;
  daily_mastery_count: number;
  last_attempt_date: string;
} {
  const lastDate = record.last_attempt_date;
  const dailyCount = lastDate === today ? record.daily_mastery_count : 0;

  const passed = score >= PASS_THRESHOLD;
  const canMastery = dailyCount < DAILY_MASTERY_LIMIT;

  // 정복 판정: 통과 AND 일일 한도 미초과 → mastered=true
  const newMastered = record.mastered || (passed && canMastery);
  const newDailyCount = passed && canMastery ? dailyCount + 1 : dailyCount;

  return {
    mastered: newMastered,
    total_attempts: record.total_attempts + 1,
    best_score: Math.max(record.best_score, score),
    daily_mastery_count: newDailyCount,
    last_attempt_date: today,
  };
}
