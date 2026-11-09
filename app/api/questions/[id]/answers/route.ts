// app/api/questions/[id]/answers/route.ts
// 답변 작성(POST)

import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';
import { validateAnswerInput } from '@/lib/qaLogic';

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

    let body: { content?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ message: '잘못된 JSON 형식입니다.' }, { status: 400 });
    }

    const validation = validateAnswerInput(body);
    if (!validation.isValid || !validation.sanitizedContent) {
      return NextResponse.json({ message: validation.error || '유효하지 않은 입력입니다.' }, { status: 400 });
    }

    const qCheck = await pool.query('SELECT id FROM questions WHERE id = $1', [questionId]);
    if (qCheck.rows.length === 0) {
      return NextResponse.json({ message: '질문을 찾을 수 없습니다.' }, { status: 404 });
    }

    const userRes = await pool.query('SELECT nickname FROM users WHERE id = $1', [user.userId]);
    const userNickname = userRes.rows[0]?.nickname || '익명';

    const insertRes = await pool.query(
      `INSERT INTO answers (question_id, user_id, content, is_accepted)
       VALUES ($1, $2, $3, FALSE)
       RETURNING id, created_at`,
      [questionId, user.userId, validation.sanitizedContent]
    );

    const answer = insertRes.rows[0];

    return NextResponse.json(
      {
        answer: {
          id: answer.id,
          question_id: questionId,
          user_id: user.userId,
          user_nickname: userNickname,
          content: validation.sanitizedContent,
          is_accepted: false,
          created_at: answer.created_at,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('답변 작성 오류:', error);
    return NextResponse.json({ message: '서버 오류가 발생했습니다.' }, { status: 500 });
  }
}
