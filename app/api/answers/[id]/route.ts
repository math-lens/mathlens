// app/api/answers/[id]/route.ts
// 답변 삭제(DELETE)

import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const { id } = await params;
    const answerId = parseInt(id, 10);
    if (isNaN(answerId) || answerId <= 0) {
      return NextResponse.json({ message: '유효한 답변 ID가 아닙니다.' }, { status: 400 });
    }

    const aRes = await pool.query('SELECT id, user_id FROM answers WHERE id = $1', [answerId]);
    if (aRes.rows.length === 0) {
      return NextResponse.json({ message: '답변을 찾을 수 없습니다.' }, { status: 404 });
    }

    const answer = aRes.rows[0];
    if (answer.user_id !== user.userId) {
      return NextResponse.json({ message: '답변 작성자만 삭제할 수 있습니다.' }, { status: 403 });
    }

    // answers 삭제 시 questions.accepted_answer_id는 ON DELETE SET NULL에 의해 자동으로 NULL이 됨
    await pool.query('DELETE FROM answers WHERE id = $1', [answerId]);

    return NextResponse.json({ message: '답변이 삭제되었습니다.' });
  } catch (error) {
    console.error('답변 삭제 오류:', error);
    return NextResponse.json({ message: '서버 오류가 발생했습니다.' }, { status: 500 });
  }
}
