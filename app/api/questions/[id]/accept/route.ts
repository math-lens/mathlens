// app/api/questions/[id]/accept/route.ts
// 답변 채택(POST)

import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';
import { validateAcceptanceRules } from '@/lib/qaLogic';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const { id } = await params;
    const questionId = parseInt(id, 10);
    if (isNaN(questionId) || questionId <= 0) {
      return NextResponse.json({ message: '유효한 질문 ID가 아닙니다.' }, { status: 400 });
    }

    let body: { answer_id?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ message: '잘못된 JSON 형식입니다.' }, { status: 400 });
    }

    const { answer_id } = body;
    const answerId = parseInt(String(answer_id), 10);
    if (!answer_id || isNaN(answerId) || answerId <= 0) {
      return NextResponse.json({ message: '유효한 answer_id가 필요합니다.' }, { status: 400 });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const qRes = await client.query(
        'SELECT id, user_id, accepted_answer_id FROM questions WHERE id = $1 FOR UPDATE',
        [questionId]
      );
      if (qRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ message: '질문을 찾을 수 없습니다.' }, { status: 404 });
      }
      const question = qRes.rows[0];

      const aRes = await client.query(
        'SELECT id, question_id, user_id, is_accepted FROM answers WHERE id = $1 FOR UPDATE',
        [answerId]
      );
      if (aRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ message: '답변을 찾을 수 없습니다.' }, { status: 404 });
      }
      const answer = aRes.rows[0];

      const ruleCheck = validateAcceptanceRules({
        questionUserId: question.user_id,
        currentUserId: user.userId,
        questionAcceptedAnswerId: question.accepted_answer_id,
        answerQuestionId: answer.question_id,
        questionId: question.id,
      });

      if (!ruleCheck.isValid) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { message: ruleCheck.error || '채택 조건을 만족하지 않습니다.' },
          { status: ruleCheck.statusCode || 400 }
        );
      }

      await client.query(
        'UPDATE answers SET is_accepted = TRUE WHERE id = $1',
        [answerId]
      );

      await client.query(
        'UPDATE questions SET accepted_answer_id = $1 WHERE id = $2',
        [answerId, questionId]
      );

      await client.query('COMMIT');

      return NextResponse.json({
        message: '답변이 채택되었습니다.',
        accepted_answer_id: answerId,
      });
    } catch (err: unknown) {
      await client.query('ROLLBACK');

      // PostgreSQL 고유 제약 조건 위반 (unique_violation: 23505) -> 409 변환
      if (err && typeof err === 'object' && 'code' in err && err.code === '23505') {
        return NextResponse.json(
          { message: '이미 채택된 답변이 존재하는 질문입니다.' },
          { status: 409 }
        );
      }

      throw err;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('답변 채택 오류:', error);
    return NextResponse.json({ message: '서버 오류가 발생했습니다.' }, { status: 500 });
  }
}
