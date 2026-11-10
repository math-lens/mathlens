import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';

/**
 * GET /api/dashboard
 *
 * 대시보드에 필요한 모든 데이터를 단일 요청으로 반환한다.
 * - latestDoneGraph: 가장 최근 status='done' 문서의 그래프 (노드/엣지)
 * - allDoneGraphs:   모든 done 문서의 그래프 (키워드 합산용)
 * - stats:           총 문서 수, 총 검색 수, 즐겨찾기 수
 *
 * 본인 데이터만 반환. 비로그인 시 401.
 */
export async function GET(req: NextRequest) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    // 1. 가장 최근 done 문서 1건 조회
    const latestDoneResult = await pool.query(
      `SELECT id, title
       FROM documents
       WHERE user_id = $1 AND status = 'done'
       ORDER BY uploaded_at DESC
       LIMIT 1`,
      [user.userId]
    );

    let latestDoneDocId: number | null = null;
    let latestDoneDocTitle: string | null = null;
    let latestDoneGraph: { nodes: unknown[]; edges: unknown[] } = { nodes: [], edges: [] };

    if (latestDoneResult.rows.length > 0) {
      latestDoneDocId = latestDoneResult.rows[0].id;
      latestDoneDocTitle = latestDoneResult.rows[0].title;

      const [nodesRes, edgesRes] = await Promise.all([
        pool.query(
          'SELECT id, name, category, description FROM math_concepts WHERE document_id = $1',
          [latestDoneDocId]
        ),
        pool.query(
          `SELECT cr.from_concept_id AS "from", cr.to_concept_id AS "to",
                  cr.relation_type AS relation, cr.weight
           FROM concept_relations cr
           JOIN math_concepts mc ON mc.id = cr.from_concept_id
           WHERE mc.document_id = $1`,
          [latestDoneDocId]
        ),
      ]);

      latestDoneGraph = {
        nodes: nodesRes.rows,
        edges: edgesRes.rows,
      };
    }

    // 2. 모든 done 문서의 그래프 (키워드 합산용) — N+1 방지: 단일 쿼리
    const allDoneDocsResult = await pool.query(
      `SELECT id FROM documents WHERE user_id = $1 AND status = 'done'`,
      [user.userId]
    );

    const allDoneDocIds: number[] = allDoneDocsResult.rows.map((r: { id: number }) => r.id);

    let allDoneGraphs: { nodes: { id: number; name: string }[]; edges: { from: number; to: number }[] }[] = [];

    if (allDoneDocIds.length > 0) {
      const [allNodesRes, allEdgesRes] = await Promise.all([
        pool.query(
          `SELECT document_id, id, name
           FROM math_concepts
           WHERE document_id = ANY($1::int[])`,
          [allDoneDocIds]
        ),
        pool.query(
          `SELECT mc.document_id, cr.from_concept_id AS "from", cr.to_concept_id AS "to"
           FROM concept_relations cr
           JOIN math_concepts mc ON mc.id = cr.from_concept_id
           WHERE mc.document_id = ANY($1::int[])`,
          [allDoneDocIds]
        ),
      ]);

      // 문서별로 노드/엣지 그룹핑
      const nodesByDoc = new Map<number, { id: number; name: string }[]>();
      const edgesByDoc = new Map<number, { from: number; to: number }[]>();

      for (const docId of allDoneDocIds) {
        nodesByDoc.set(docId, []);
        edgesByDoc.set(docId, []);
      }

      for (const row of allNodesRes.rows) {
        nodesByDoc.get(row.document_id)?.push({ id: row.id, name: row.name });
      }
      for (const row of allEdgesRes.rows) {
        edgesByDoc.get(row.document_id)?.push({ from: row.from, to: row.to });
      }

      allDoneGraphs = allDoneDocIds.map((docId) => ({
        nodes: nodesByDoc.get(docId) ?? [],
        edges: edgesByDoc.get(docId) ?? [],
      }));
    }

    return NextResponse.json({
      latestDoneDoc: latestDoneDocId
        ? { id: latestDoneDocId, title: latestDoneDocTitle }
        : null,
      latestDoneGraph,
      allDoneGraphs,
    });
  } catch (error) {
    console.error('대시보드 조회 오류:', error);
    return NextResponse.json({ message: '서버 오류가 발생했습니다.' }, { status: 500 });
  }
}
