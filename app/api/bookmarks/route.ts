import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const result = await pool.query(
      `SELECT b.id, b.created_at, json_build_object('id', d.id, 'title', d.title) as document
       FROM bookmarks b
       JOIN documents d ON d.id = b.document_id
       WHERE b.user_id = $1`,
      [user.userId]
    );

    return NextResponse.json({ bookmarks: result.rows });
  } catch (error) {
    console.error('즐겨찾기 목록 조회 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const { document_id } = await req.json();
    if (!document_id) {
      return NextResponse.json({ message: 'document_id가 필요합니다.' }, { status: 400 });
    }

    const result = await pool.query(
      'INSERT INTO bookmarks (user_id, document_id) VALUES ($1, $2) RETURNING id',
      [user.userId, document_id]
    );

    return NextResponse.json({ message: '즐겨찾기에 추가되었습니다.', bookmarkId: result.rows[0].id });
  } catch (error) {
    console.error('즐겨찾기 추가 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}