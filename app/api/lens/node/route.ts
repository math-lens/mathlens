import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const { document_id, node_id, top_k = 4 } = await req.json();

    if (!document_id || !node_id) {
      return NextResponse.json(
        { message: 'document_id와 node_id는 필수입니다.' },
        { status: 400 }
      );
    }

    // 문서 확인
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

    // 클릭한 노드 조회
    const centerResult = await pool.query(
      'SELECT id, name, category, page_number FROM math_concepts WHERE id = $1 AND document_id = $2',
      [node_id, document_id]
    );

    if (centerResult.rows.length === 0) {
      return NextResponse.json(
        { message: '노드를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    const centerNode = centerResult.rows[0];

    // 모든 노드 조회
    const allNodesResult = await pool.query(
      'SELECT id, name, category, page_number FROM math_concepts WHERE document_id = $1 AND id != $2',
      [document_id, node_id]
    );

    const allNodes = allNodesResult.rows;

    // 엣지 조회
    const edgesResult = await pool.query(
      `SELECT cr.from_concept_id as "from", cr.to_concept_id as "to"
       FROM concept_relations cr
       JOIN math_concepts mc ON mc.id = cr.from_concept_id
       WHERE mc.document_id = $1`,
      [document_id]
    );

    const edges = edgesResult.rows;

    // BFS 최단 경로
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

    // 유사 노드 — 직접 연결된 노드 우선
    const connectedIds = new Set<string>();
    edges.forEach((e: { from: string; to: string }) => {
      if (e.from === node_id) connectedIds.add(e.to);
      if (e.to === node_id) connectedIds.add(e.from);
    });

    const similarNodes = allNodes
      .map((n: { id: string; name: string; category: string; page_number: number }) => ({
        ...n,
        score: connectedIds.has(n.id) ? 2 : 1,
      }))
      .sort((a: { score: number }, b: { score: number }) => b.score - a.score)
      .slice(0, top_k);

    // 경로 계산
    const paths = similarNodes.map((n: { id: string }) => bfs(node_id, n.id)).filter((p: string[]) => p.length > 0);

    // 브릿지 노드
    const bridgeNodeIds = new Set<string>();
    paths.forEach((path: string[]) => {
      path.slice(1, -1).forEach((id: string) => bridgeNodeIds.add(id));
    });

    return NextResponse.json({
      center_node: {
        id: centerNode.id,
        name: centerNode.name,
        page_number: centerNode.page_number,
      },
      similar_nodes: similarNodes.map((n: { id: string; name: string; score: number }) => ({
        id: n.id,
        name: n.name,
        score: n.score / 2,
      })),
      paths,
      bridge_nodes: Array.from(bridgeNodeIds),
    });
  } catch (error) {
    console.error('노드 클릭 탐색 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}