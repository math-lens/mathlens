import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';
import bcrypt from 'bcryptjs';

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

// 프로필 수정
export async function PATCH(req: NextRequest) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const { nickname, current_password, new_password } = await req.json();

    // 비밀번호 변경
    if (current_password && new_password) {
      if (new_password.length < 8) {
        return NextResponse.json(
          { message: '새 비밀번호는 8자 이상이어야 합니다.' },
          { status: 400 }
        );
      }

      const userResult = await pool.query(
        'SELECT password_hash FROM users WHERE id = $1',
        [user.userId]
      );

      const isValid = await bcrypt.compare(
        current_password,
        userResult.rows[0].password_hash
      );

      if (!isValid) {
        return NextResponse.json(
          { message: '현재 비밀번호가 올바르지 않습니다.' },
          { status: 401 }
        );
      }

      const new_hash = await bcrypt.hash(new_password, 10);
      await pool.query(
        'UPDATE users SET password_hash = $1 WHERE id = $2',
        [new_hash, user.userId]
      );

      return NextResponse.json({ message: '비밀번호가 변경되었습니다.' });
    }

    // 닉네임 수정
    if (nickname) {
      const result = await pool.query(
        'UPDATE users SET nickname = $1 WHERE id = $2 RETURNING id, nickname',
        [nickname, user.userId]
      );

      return NextResponse.json(result.rows[0]);
    }

    return NextResponse.json(
      { message: '수정할 내용이 없습니다.' },
      { status: 400 }
    );
  } catch (error) {
    console.error('프로필 수정 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}