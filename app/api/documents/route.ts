import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';
import { writeFile } from 'fs/promises';
import path from 'path';
import { extractTextFromFileBuffer, runAnalysisPipeline } from '@/lib/pipeline';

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

    // 파일 메모리 버퍼 생성 및 텍스트 추출 (디스크 의존 배제)
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const fileName = `${Date.now()}_${file.name}`;
    const filePath = `uploads/${fileName}`;

    // 디스크 저장은 가능한 경우에만 수행 (배포 환경 디스크 무의존)
    try {
      await writeFile(path.join(process.cwd(), 'uploads', fileName), buffer);
    } catch {
      // 로컬 디스크 쓰기 실패해도 메모리 텍스트 추출로 정상 진행
    }

    // 인메모리 버퍼에서 텍스트 추출
    const text = await extractTextFromFileBuffer(buffer, fileType || 'txt');

    // DB 저장
    const result = await pool.query(
      `INSERT INTO documents (user_id, title, file_path, file_type, domain, status)
       VALUES ($1, $2, $3, $4, 'math', 'pending')
       RETURNING id, title, file_type, status, uploaded_at`,
      [user.userId, title || file.name, filePath, fileType]
    );

    const document = result.rows[0];

    // 백그라운드 분석 파이프라인 비동기 실행 (메모리 추출 텍스트 직접 전달)
    runAnalysisPipeline(document.id, text).catch((err) => {
      console.error(`백그라운드 파이프라인 오류 (${document.id}):`, err);
    });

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
