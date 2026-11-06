import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const { document_id, query, top_k = 5 } = await req.json();

    if (!document_id || !query) {
      return NextResponse.json(
        { message: 'document_id와 query는 필수입니다.' },
        { status: 400 }
      );
    }

    // 문서 존재 확인
    const docResult = await pool.query(
      'SELECT id, status FROM documents WHERE id = $1 AND user_id = $2',
      [document_id, user.userId]
    );

    if (docResult.rows.length === 0) {
      return NextResponse.json(
        { message: '문서를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    if (docResult.rows[0].status !== 'done') {
      return NextResponse.json(
        { message: '분석이 완료되지 않은 문서입니다.' },
        { status: 422 }
      );
    }

    // 모든 노드 조회
    const nodesResult = await pool.query(
      'SELECT id, name, category FROM math_concepts WHERE document_id = $1',
      [document_id]
    );

    const nodes = nodesResult.rows;

    if (nodes.length === 0) {
      return NextResponse.json({
        highlight_nodes: [],
        bridge_nodes: [],
        path: [],
        dim_nodes: [],
      });
    }

    // 키워드 매칭으로 관련 노드 찾기 (임베딩 없을 때 fallback)
    const queryLower = query.toLowerCase();
    const scored = nodes.map((node: { id: string; name: string; category: string }) => {
      let score = 0;
      if (node.name.toLowerCase().includes(queryLower)) score += 3;
      if (queryLower.includes(node.name.toLowerCase())) score += 2;
      if (node.category?.toLowerCase().includes(queryLower)) score += 1;
      return { ...node, score };
    }).sort((a: { score: number }, b: { score: number }) => b.score - a.score);

    const topNodes = scored.slice(0, top_k).filter((n: { score: number }) => n.score > 0);
    const highlightIds = topNodes.map((n: { id: string }) => n.id);
    const dimIds = nodes
      .filter((n: { id: string }) => !highlightIds.includes(n.id))
      .map((n: { id: string }) => n.id);

    // 엣지 조회로 경로 계산 (BFS)
    const edgesResult = await pool.query(
      `SELECT cr.from_concept_id as "from", cr.to_concept_id as "to"
       FROM concept_relations cr
       JOIN math_concepts mc ON mc.id = cr.from_concept_id
       WHERE mc.document_id = $1`,
      [document_id]
    );

    const edges = edgesResult.rows;

    // BFS로 최단 경로 계산
    const bfs = (startId: string, endId: string): string[] => {
    const adj: { [key: string]: string[] } = {};
    edges.forEach((e: { from: string; to: string }) => {
        if (!adj[e.from]) adj[e.from] = [];
        if (!adj[e.to]) adj[e.to] = [];
        adj[e.from].push(e.to);
        adj[e.to].push(e.from);
    });

    const visited: { [key: string]: string | null } = { [startId]: null };
    const queue = [startId];

    while (queue.length) {
        const cur = queue.shift()!;
        if (cur === endId) {
        const path: string[] = [];
        let c: string | null = endId;
        while (c !== null) {
            path.unshift(c);
            c = visited[c];
        }
        return path;
        }
        for (const nb of (adj[cur] || [])) {
        if (!(nb in visited)) {
            visited[nb] = cur;
            queue.push(nb);
        }
        }
    }
    return [];
    };

    // 상위 2개 노드 간 경로 계산
    let path: string[] = [];
    if (highlightIds.length >= 2) {
      path = bfs(highlightIds[0], highlightIds[1]);
      path.forEach((id: string) => {
        if (!highlightIds.includes(id)) highlightIds.push(id);
      });
    }

    // 브릿지 노드 (경로 중간 노드)
    const bridgeNodes = path.slice(1, -1);

    return NextResponse.json({
      highlight_nodes: highlightIds,
      bridge_nodes: bridgeNodes,
      path,
      dim_nodes: dimIds,
    });
  } catch (error) {
    console.error('질문 렌즈 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}