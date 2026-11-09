// lib/graph.ts
// 그래프 연결 중심성 및 핵심 키워드 계산 순수 함수 (DB 및 React 의존 없음)

export interface GraphNode {
  id: number | string;
  name: string;
}

export interface GraphEdge {
  from: number | string;
  to: number | string;
}

export interface KeywordResult {
  word: string;
  degree: number;
  size: string;
}

export const KEYWORD_SIZES = ['text-3xl', 'text-2xl', 'text-xl', 'text-lg', 'text-base', 'text-sm'];

/**
 * 노드별 연결 중심성(연결된 서로 다른 이웃 노드 수)을 계산한다.
 * - 자기 루프(from === to) 무시
 * - 중복 엣지는 한 번만 카운트
 * - 존재하지 않는 노드를 가리키는 엣지 무시
 */
export function computeDegreeCentrality(
  nodes: GraphNode[],
  edges: GraphEdge[]
): Map<string, number> {
  const neighbors = new Map<string, Set<string>>();
  for (const n of nodes) {
    neighbors.set(String(n.id), new Set());
  }

  for (const e of edges) {
    const a = String(e.from);
    const b = String(e.to);
    if (a === b || !neighbors.has(a) || !neighbors.has(b)) continue;
    neighbors.get(a)!.add(b);
    neighbors.get(b)!.add(a);
  }

  const result = new Map<string, number>();
  for (const [nodeId, neighborSet] of neighbors.entries()) {
    result.set(nodeId, neighborSet.size);
  }
  return result;
}

/**
 * 노드별 연결 중심성(차수) 기준 상위 limit개를 글자 크기 가중치와 함께 반환한다.
 * - 1순위: 연결 수(degree) 내림차순
 * - 2순위 (동점 처리): 한국어 가나다(사전) 오름차순
 */
export function computeKeywords(
  nodes: GraphNode[],
  edges: GraphEdge[],
  limit = 8
): KeywordResult[] {
  if (nodes.length === 0) return [];

  const degrees = computeDegreeCentrality(nodes, edges);

  const scored = nodes.map((n) => ({
    word: n.name,
    degree: degrees.get(String(n.id)) ?? 0,
  }));

  scored.sort((x, y) => y.degree - x.degree || x.word.localeCompare(y.word, 'ko'));

  const top = scored.slice(0, Math.max(0, limit));
  const maxDegree = top.length > 0 ? top[0].degree : 0;

  return top.map(({ word, degree }) => {
    const ratio = maxDegree === 0 ? 0 : degree / maxDegree;
    const idx = maxDegree === 0 ? 4 : Math.min(KEYWORD_SIZES.length - 1, Math.floor((1 - ratio) * KEYWORD_SIZES.length));
    return {
      word,
      degree,
      size: KEYWORD_SIZES[idx],
    };
  });
}
