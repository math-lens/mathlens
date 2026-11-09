// app/api/questions/[id]/route.ts
// 질문 상세 조회(GET) 및 질문 삭제(DELETE)

import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';

export async function GET(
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

    const qRes = await pool.query(
      `SELECT
        q.id,
        q.title,
        q.content,
        q.user_id,
        u.nickname AS user_nickname,
        q.accepted_answer_id,
        q.created_at
      FROM questions q
      JOIN users u ON u.id = q.user_id
      WHERE q.id = $1`,
      [questionId]
    );

    if (qRes.rows.length === 0) {
      return NextResponse.json({ message: '질문을 찾을 수 없습니다.' }, { status: 404 });
    }

    const question = qRes.rows[0];

    const conceptsRes = await pool.query(
      `SELECT concept_name
       FROM question_concepts
       WHERE question_id = $1
       ORDER BY concept_name ASC`,
      [questionId]
    );
    const concepts = conceptsRes.rows.map((r) => r.concept_name);

    const answersRes = await pool.query(
      `SELECT
        a.id,
        a.question_id,
        a.user_id,
        u.nickname AS user_nickname,
        a.content,
        a.is_accepted,
        a.created_at
      FROM answers a
      JOIN users u ON u.id = a.user_id
      WHERE a.question_id = $1
      ORDER BY a.is_accepted DESC, a.created_at ASC`,
      [questionId]
    );

    return NextResponse.json({
      question: {
        ...question,
        concepts,
        answers: answersRes.rows,
      },
    });
  } catch (error) {
    console.error('질문 상세 조회 오류:', error);
    return NextResponse.json({ message: '서버 오류가 발생했습니다.' }, { status: 500 });
  }
}

export async function DELETE(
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

    const qRes = await pool.query('SELECT id, user_id FROM questions WHERE id = $1', [questionId]);
    if (qRes.rows.length === 0) {
      return NextResponse.json({ message: '질문을 찾을 수 없습니다.' }, { status: 404 });
    }

    const question = qRes.rows[0];
    if (question.user_id !== user.userId) {
      return NextResponse.json({ message: '질문 작성자만 삭제할 수 있습니다.' }, { status: 403 });
    }

    // CASCADE로 인해 answers 및 question_concepts 자동 삭제
    await pool.query('DELETE FROM questions WHERE id = $1', [questionId]);

    return NextResponse.json({ message: '질문이 삭제되었습니다.' });
  } catch (error) {
    console.error('질문 삭제 오류:', error);
    return NextResponse.json({ message: '서버 오류가 발생했습니다.' }, { status: 500 });
  }
}
