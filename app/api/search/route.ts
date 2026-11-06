import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get('q');
    const type = searchParams.get('type');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = 10;
    const offset = (page - 1) * limit;

    if (!q || !type) {
      return NextResponse.json(
        { message: 'q와 type은 필수입니다.' },
        { status: 400 }
      );
    }

    if (!['concept', 'document', 'question'].includes(type)) {
      return NextResponse.json(
        { message: 'type은 concept, document, question 중 하나여야 합니다.' },
        { status: 400 }
      );
    }

    // 검색 기록 저장
    await pool.query(
      'INSERT INTO search_logs (user_id, query, search_type) VALUES ($1, $2, $3)',
      [user.userId, q, type]
    );

    let results: {
      id: string;
      type: string;
      name: string;
      tags: string[];
      document_id?: string;
    }[] = [];

    if (type === 'concept') {
      // 개념 검색
      const result = await pool.query(
        `SELECT mc.id, mc.name, mc.category, mc.document_id
         FROM math_concepts mc
         JOIN documents d ON d.id = mc.document_id
         WHERE d.user_id = $1 
         AND (mc.name ILIKE $2 OR mc.category ILIKE $2 OR mc.description ILIKE $2)
         LIMIT $3 OFFSET $4`,
        [user.userId, `%${q}%`, limit, offset]
      );

      results = result.rows.map((row: {
        id: string;
        name: string;
        category: string;
        document_id: string;
      }) => ({
        id: row.id,
        type: 'concept',
        name: row.name,
        tags: [row.category].filter(Boolean),
        document_id: row.document_id,
      }));

    } else if (type === 'document') {
      // 문서 검색
      const result = await pool.query(
        `SELECT id, title, file_type, status
         FROM documents
         WHERE user_id = $1 AND title ILIKE $2
         LIMIT $3 OFFSET $4`,
        [user.userId, `%${q}%`, limit, offset]
      );

      results = result.rows.map((row: {
        id: string;
        title: string;
        file_type: string;
        status: string;
      }) => ({
        id: row.id,
        type: 'document',
        name: row.title,
        tags: [row.file_type, row.status].filter(Boolean),
      }));

    } else if (type === 'question') {
      // 질문 검색 — 개념명으로 검색
      const result = await pool.query(
        `SELECT mc.id, mc.name, mc.category, mc.document_id
         FROM math_concepts mc
         JOIN documents d ON d.id = mc.document_id
         WHERE d.user_id = $1
         AND mc.name ILIKE $2
         LIMIT $3 OFFSET $4`,
        [user.userId, `%${q}%`, limit, offset]
      );

      results = result.rows.map((row: {
        id: string;
        name: string;
        category: string;
        document_id: string;
      }) => ({
        id: row.id,
        type: 'concept',
        name: row.name,
        tags: [row.category].filter(Boolean),
        document_id: row.document_id,
      }));
    }

    return NextResponse.json({
      results,
      total: results.length,
    });
  } catch (error) {
    console.error('검색 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}