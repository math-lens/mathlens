// app/api/quizzes/[parsedQuizId]/submit/route.ts
// POST /api/quizzes/[quizId]/submit — 채점
// 정답과 해설은 제출 후에만 클라이언트에 반환한다.

import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';
import { computeMasteryUpdate } from '@/lib/quizLogic';
import { QUIZ_QUESTION_COUNT, PASS_THRESHOLD } from '@/lib/quizConstants';
import type { QuizQuestion } from '@/lib/claude';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ quizId: string }> }
) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const { quizId } = await params;
    const parsedQuizId = parseInt(quizId, 10);
    if (isNaN(parsedQuizId) || parsedQuizId <= 0) {
      return NextResponse.json(
        { message: '퀴즈를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    let body: { answers?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { message: '잘못된 JSON 형식입니다.' },
        { status: 400 }
      );
    }
    const { answers } = body;

    // 입력 검증 (3개의 0~3 범위 정수 배열)
    if (
      !Array.isArray(answers) ||
      answers.length !== QUIZ_QUESTION_COUNT ||
      answers.some((a) => typeof a !== 'number' || !Number.isInteger(a) || a < 0 || a > 3)
    ) {
      return NextResponse.json(
        { message: `answers는 ${QUIZ_QUESTION_COUNT}개의 숫자 배열이어야 합니다.` },
        { status: 400 }
      );
    }

    // 퀴즈 조회
    const quizResult = await pool.query(
      'SELECT id, user_id, concept_id, questions FROM quizzes WHERE id = $1',
      [quizId]
    );

    if (quizResult.rows.length === 0) {
      return NextResponse.json(
        { message: '퀴즈를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    const quiz = quizResult.rows[0];

    // 본인 퀴즈인지 확인
    if (quiz.user_id !== user.userId) {
      return NextResponse.json(
        { message: '이 퀴즈에 대한 접근 권한이 없습니다.' },
        { status: 403 }
      );
    }

    // 채점
    const questions: QuizQuestion[] = quiz.questions;
    let score = 0;
    const explanations = questions.map((q, idx) => {
      const isCorrect = answers[idx] === q.answer_index;
      if (isCorrect) score++;
      return {
        question: q.question,
        your_answer: answers[idx],
        correct_answer: q.answer_index,
        explanation: q.explanation,
      };
    });

    // 제출 기록 저장 (UNIQUE 위반 시 409)
    try {
      await pool.query(
        'INSERT INTO quiz_attempts (quiz_id, user_id, answers, score) VALUES ($1, $2, $3, $4)',
        [parsedQuizId, user.userId, answers, score]
      );
    } catch (dbError: unknown) {
      const pgError = dbError as { code?: string };
      if (pgError.code === '23505') {
        // unique_violation
        return NextResponse.json(
          { message: '이미 제출한 퀴즈입니다.' },
          { status: 409 }
        );
      }
      throw dbError;
    }

    // 숙련도 갱신
    const passed = score >= PASS_THRESHOLD;

    // 현재 mastery 레코드 조회
    const masteryResult = await pool.query(
      'SELECT * FROM concept_mastery WHERE user_id = $1 AND concept_id = $2',
      [user.userId, quiz.concept_id]
    );

    let mastered = false;

    if (masteryResult.rows.length === 0) {
      // 최초 — 기본값으로 레코드 생성
      const initRecord = {
        mastered: false,
        total_attempts: 0,
        best_score: 0,
        daily_mastery_count: 0,
        last_attempt_date: null,
      };
      const update = computeMasteryUpdate(initRecord, score);
      mastered = update.mastered;

      await pool.query(
        `INSERT INTO concept_mastery
           (user_id, concept_id, mastered, total_attempts, best_score,
            daily_mastery_count, last_attempt_date, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())`,
        [
          user.userId,
          quiz.concept_id,
          update.mastered,
          update.total_attempts,
          update.best_score,
          update.daily_mastery_count,
          update.last_attempt_date,
        ]
      );
    } else {
      const existing = masteryResult.rows[0];
      let lastAttemptDateStr: string | null = null;
      if (existing.last_attempt_date) {
        if (existing.last_attempt_date instanceof Date) {
          lastAttemptDateStr = existing.last_attempt_date.toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
        } else {
          lastAttemptDateStr = String(existing.last_attempt_date).slice(0, 10);
        }
      }

      const record = {
        mastered: existing.mastered,
        total_attempts: existing.total_attempts,
        best_score: existing.best_score,
        daily_mastery_count: existing.daily_mastery_count,
        last_attempt_date: lastAttemptDateStr,
      };
      const update = computeMasteryUpdate(record, score);
      mastered = update.mastered;

      await pool.query(
        `UPDATE concept_mastery
         SET mastered=$1, total_attempts=$2, best_score=$3,
             daily_mastery_count=$4, last_attempt_date=$5, updated_at=NOW()
         WHERE user_id=$6 AND concept_id=$7`,
        [
          update.mastered,
          update.total_attempts,
          update.best_score,
          update.daily_mastery_count,
          update.last_attempt_date,
          user.userId,
          quiz.concept_id,
        ]
      );
    }

    return NextResponse.json({
      score,
      total: QUIZ_QUESTION_COUNT,
      passed,
      mastered,
      explanations,
    });
  } catch (error) {
    console.error('퀴즈 제출 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
