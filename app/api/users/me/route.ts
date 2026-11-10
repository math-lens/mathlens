import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';
import bcrypt from 'bcryptjs';
import { validateNickname } from '@/lib/userUtils';

// 프로필 조회
export async function GET(req: NextRequest) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const result = await pool.query(
      'SELECT id, email, nickname, created_at FROM users WHERE id = $1',
      [user.userId]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { message: '사용자를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    const profile = result.rows[0];

    // 통계 조회
    const docsCount = await pool.query(
      'SELECT COUNT(*) FROM documents WHERE user_id = $1',
      [user.userId]
    );
    const searchCount = await pool.query(
      'SELECT COUNT(*) FROM search_logs WHERE user_id = $1',
      [user.userId]
    );
    const bookmarkCount = await pool.query(
      'SELECT COUNT(*) FROM bookmarks WHERE user_id = $1',
      [user.userId]
    );
    const masteredCount = await pool.query(
      'SELECT COUNT(*) FROM concept_mastery WHERE user_id = $1 AND mastered = true',
      [user.userId]
    );

    return NextResponse.json({
      id: profile.id,
      email: profile.email,
      nickname: profile.nickname,
      created_at: profile.created_at,
      stats: {
        documents: parseInt(docsCount.rows[0].count),
        searches: parseInt(searchCount.rows[0].count),
        bookmarks: parseInt(bookmarkCount.rows[0].count),
        mastered_concepts: parseInt(masteredCount.rows[0].count),
      },
    });
  } catch (error) {
    console.error('프로필 조회 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}

// 닉네임 수정
export async function PATCH(req: NextRequest) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const body = await req.json();
    const { nickname } = body;

    // 닉네임 검증
    const validation = validateNickname(nickname);
    if (!validation.valid) {
      return NextResponse.json(
        { message: validation.error },
        { status: 400 }
      );
    }

    try {
      const result = await pool.query(
        'UPDATE users SET nickname = $1 WHERE id = $2 RETURNING id, email, nickname',
        [validation.trimmed, user.userId]
      );

      if (result.rows.length === 0) {
        return NextResponse.json(
          { message: '사용자를 찾을 수 없습니다.' },
          { status: 404 }
        );
      }

      return NextResponse.json(result.rows[0]);
    } catch (dbError: unknown) {
      // 닉네임 unique 제약 위반 처리
      if (
        dbError &&
        typeof dbError === 'object' &&
        'code' in dbError &&
        (dbError as { code: string }).code === '23505'
      ) {
        return NextResponse.json(
          { message: '이미 사용 중인 닉네임입니다.' },
          { status: 409 }
        );
      }
      throw dbError;
    }
  } catch (error) {
    console.error('닉네임 수정 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
