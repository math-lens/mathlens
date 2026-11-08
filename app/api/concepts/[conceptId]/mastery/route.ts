// app/api/concepts/[conceptId]/mastery/route.ts
// GET /api/concepts/[conceptId]/mastery — 사용자별·개념별 숙련도 조회

import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ conceptId: string }> }
) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const { conceptId } = await params;
    const parsedConceptId = parseInt(conceptId, 10);
    if (isNaN(parsedConceptId) || parsedConceptId <= 0) {
      return NextResponse.json(
        { message: '개념을 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    // 개념 존재 확인 (본인 문서 또는 공개 개념 모두 허용)
    const conceptResult = await pool.query(
      'SELECT id FROM math_concepts WHERE id = $1',
      [parsedConceptId]
    );

    if (conceptResult.rows.length === 0) {
      return NextResponse.json(
        { message: '개념을 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    // 숙련도 조회
    const masteryResult = await pool.query(
      `SELECT mastered, best_score, total_attempts
       FROM concept_mastery
       WHERE user_id = $1 AND concept_id = $2`,
      [user.userId, parsedConceptId]
    );

    if (masteryResult.rows.length === 0) {
      return NextResponse.json({
        mastered: false,
        best_score: 0,
        total_attempts: 0,
      });
    }

    const m = masteryResult.rows[0];
    return NextResponse.json({
      mastered: m.mastered,
      best_score: m.best_score,
      total_attempts: m.total_attempts,
    });
  } catch (error) {
    console.error('숙련도 조회 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
