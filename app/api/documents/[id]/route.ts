import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';

// 문서 상세 조회
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const { id } = await params;

    // 문서 조회
    const docResult = await pool.query(
      'SELECT * FROM documents WHERE id = $1 AND user_id = $2',
      [id, user.userId]
    );

    if (docResult.rows.length === 0) {
      return NextResponse.json(
        { message: '문서를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    const document = docResult.rows[0];

    // 분석 중이면 202 반환
    if (document.status === 'pending' || document.status === 'analyzing') {
      return NextResponse.json(
        {
          message: '분석이 진행 중입니다.',
          status: document.status,
          document: {
            id: document.id,
            title: document.title,
            status: document.status,
            summary: document.summary ?? null,
            uploaded_at: document.uploaded_at,
          },
        },
        { status: 202 }
      );
    }

    // 노드 조회
    const nodesResult = await pool.query(
      'SELECT id, name, category, description, page_number FROM math_concepts WHERE document_id = $1',
      [id]
    );

    // 엣지 조회
    const edgesResult = await pool.query(
      `SELECT cr.id, cr.from_concept_id as "from", cr.to_concept_id as "to", 
              cr.relation_type as relation, cr.weight
       FROM concept_relations cr
       JOIN math_concepts mc ON mc.id = cr.from_concept_id
       WHERE mc.document_id = $1`,
      [id]
    );

    return NextResponse.json({
      document: {
        id: document.id,
        title: document.title,
        status: document.status,
        summary: document.summary ?? null,
        uploaded_at: document.uploaded_at,
      },
      graph: {
        nodes: nodesResult.rows,
        edges: edgesResult.rows,
      },
    });
  } catch (error) {
    console.error('문서 상세 조회 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}

// 문서 삭제
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const { id } = await params;

    const result = await pool.query(
      'DELETE FROM documents WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, user.userId]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { message: '문서를 찾을 수 없거나 삭제 권한이 없습니다.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ message: '문서가 삭제되었습니다.' });
  } catch (error) {
    console.error('문서 삭제 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
