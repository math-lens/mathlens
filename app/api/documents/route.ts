import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';
import { writeFile } from 'fs/promises';
import path from 'path';

// 문서 목록 조회
export async function GET(req: NextRequest) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const status = searchParams.get('status');
    const offset = (page - 1) * limit;

    let query = 'SELECT * FROM documents WHERE user_id = $1';
    const params: (string | number)[] = [user.userId];

    if (status) {
      query += ' AND status = $2';
      params.push(status);
    }

    query += ` ORDER BY uploaded_at DESC LIMIT ${limit} OFFSET ${offset}`;

    const result = await pool.query(query, params);
    const countResult = await pool.query(
      'SELECT COUNT(*) FROM documents WHERE user_id = $1',
      [user.userId]
    );

    return NextResponse.json({
      documents: result.rows,
      total: parseInt(countResult.rows[0].count),
      page,
    });
  } catch (error) {
    console.error('문서 목록 조회 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}

// 문서 업로드
export async function POST(req: NextRequest) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;
    const title = formData.get('title') as string;

    if (!file) {
      return NextResponse.json(
        { message: '파일을 업로드해주세요.' },
        { status: 400 }
      );
    }

    // 파일 형식 확인
    const fileType = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'txt'].includes(fileType || '')) {
      return NextResponse.json(
        { message: 'PDF 또는 TXT 파일만 업로드 가능합니다.' },
        { status: 400 }
      );
    }

    // 파일 크기 확인 (20MB)
    if (file.size > 20 * 1024 * 1024) {
      return NextResponse.json(
        { message: '파일 크기는 20MB 이하여야 합니다.' },
        { status: 400 }
      );
    }

    // 파일 저장
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const fileName = `${Date.now()}_${file.name}`;
    const filePath = path.join(process.cwd(), 'uploads', fileName);
    await writeFile(filePath, buffer);

    // DB 저장
    const result = await pool.query(
      `INSERT INTO documents (user_id, title, file_path, file_type, domain, status)
       VALUES ($1, $2, $3, $4, 'math', 'pending')
       RETURNING id, title, file_type, status, uploaded_at`,
      [user.userId, title || file.name, filePath, fileType]
    );

    const document = result.rows[0];

    return NextResponse.json(
      {
        document_id: document.id,
        status: document.status,
        message: '파일이 업로드되었습니다. 분석을 시작합니다.',
      },
      { status: 202 }
    );
  } catch (error) {
    console.error('문서 업로드 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}