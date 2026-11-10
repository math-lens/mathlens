import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';
import bcrypt from 'bcryptjs';

// 비밀번호 변경
export async function PATCH(req: NextRequest) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const body = await req.json();
    const { current_password, new_password, confirm_password } = body;

    // 필수 필드 확인 (값은 로그에 남기지 않는다)
    if (!current_password || !new_password || !confirm_password) {
      return NextResponse.json(
        { message: '현재 비밀번호, 새 비밀번호, 확인 비밀번호를 모두 입력해주세요.' },
        { status: 400 }
      );
    }

    // 새 비밀번호 길이 검증
    if (new_password.length < 8) {
      return NextResponse.json(
        { message: '새 비밀번호는 8자 이상이어야 합니다.' },
        { status: 400 }
      );
    }

    // 새 비밀번호와 확인 불일치
    if (new_password !== confirm_password) {
      return NextResponse.json(
        { message: '새 비밀번호와 확인 비밀번호가 일치하지 않습니다.' },
        { status: 400 }
      );
    }

    // 현재 비밀번호와 동일한지 확인
    if (current_password === new_password) {
      return NextResponse.json(
        { message: '현재 비밀번호와 다른 새 비밀번호를 입력해주세요.' },
        { status: 400 }
      );
    }

    // DB에서 현재 비밀번호 해시 조회
    const userResult = await pool.query(
      'SELECT password_hash FROM users WHERE id = $1',
      [user.userId]
    );

    if (userResult.rows.length === 0) {
      return NextResponse.json(
        { message: '사용자를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    // 현재 비밀번호 검증 (bcrypt)
    const isValid = await bcrypt.compare(
      current_password,
      userResult.rows[0].password_hash
    );

    if (!isValid) {
      return NextResponse.json(
        { message: '현재 비밀번호가 올바르지 않습니다.' },
        { status: 400 }
      );
    }

    // 새 비밀번호 해시 후 저장
    const newHash = await bcrypt.hash(new_password, 10);
    await pool.query(
      'UPDATE users SET password_hash = $1 WHERE id = $2',
      [newHash, user.userId]
    );

    return NextResponse.json({ message: '비밀번호가 성공적으로 변경되었습니다.' });
  } catch (error) {
    console.error('비밀번호 변경 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
