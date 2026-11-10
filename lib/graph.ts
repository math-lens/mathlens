// lib/graph.ts
// 그래프 연결 중심성 및 핵심 키워드 계산 순수 함수 (DB 및 React 의존 없음)

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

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

/** 노드 반지름 계산: 최소 30, 이름 길이에 따라 최대 46까지 동적 조절 */
export function getNodeRadius(name: string, isBridge = false, isHighlight = false): number {
  const len = (name || '').trim().length;
  // 기본 최소 30, 글자 수에 따라 점진적으로 증가 (최대 43 + 하이라이트/브릿지 2~3 = 최대 46)
  let r = 30 + Math.min(13, Math.max(0, (len - 2) * 1.6));
  if (isBridge) r += 3;
  else if (isHighlight) r += 2;
  return Math.min(46, Math.max(30, Math.round(r)));
}

/**
 * 노드 이름 줄바꿈 포맷팅:
 * - 9자 초과 시 9자까지 자르고 '…' 추가
 * - 한 줄 5~6자 기준, 최대 3줄
 * - 공백이 있으면 공백 기준으로 먼저 분할
 */
export function formatNodeName(rawName: string): { displayName: string; lines: string[] } {
  const name = (rawName || '').trim();
  // 9자 넘는 이름만 말줄임(…) 처리
  const displayName = name.length > 9 ? name.slice(0, 9) + '…' : name;

  // 1. 공백이 있으면 공백 기준으로 먼저 나눈다 (한 줄 5~6자 기준, 최대 3줄)
  if (displayName.includes(' ')) {
    const words = displayName.split(/\s+/).filter(Boolean);
    if (words.length <= 3) {
      const lines: string[] = [];
      for (const w of words) {
        if (w.length > 6) {
          lines.push(w.slice(0, 6));
          if (lines.length < 3) lines.push(w.slice(6));
        } else {
          lines.push(w);
        }
        if (lines.length >= 3) break;
      }
      return { displayName, lines: lines.slice(0, 3) };
    } else {
      const lines: string[] = [];
      let cur = '';
      for (const w of words) {
        if (!cur) {
          cur = w;
        } else if ((cur + ' ' + w).length <= 6) {
          cur += ' ' + w;
        } else {
          lines.push(cur);
          cur = w;
        }
        if (lines.length === 2) break;
      }
      if (cur && lines.length < 3) lines.push(cur);
      return { displayName, lines: lines.slice(0, 3) };
    }
  }

  // 2. 공백이 없는 경우 (한 줄 5~6자 기준, 최대 3줄)
  const len = displayName.length;
  if (len <= 5) {
    return { displayName, lines: [displayName] };
  }
  if (len <= 8) {
    // 6~8자: 균형 있게 2줄 분할 (예: 6자 -> 3/3, 7자 -> 4/3, 8자 -> 4/4)
    const mid = Math.ceil(len / 2);
    return { displayName, lines: [displayName.slice(0, mid), displayName.slice(mid)] };
  }

  // 9자 이상 (말줄임 포함 9자 또는 10자): 5자 / 나머지 2줄
  return {
    displayName,
    lines: [displayName.slice(0, 5), displayName.slice(5)],
  };
}

/**
 * 여러 문서의 그래프 데이터를 병합하여 핵심 키워드를 계산한다.
 *
 * - 문서마다 고유한 노드 ID가 충돌하지 않도록 `doc_<index>_<id>` 접두어를 붙여 가상 ID 생성
 * - 같은 이름(name)의 노드는 하나로 합산: 각 문서에서의 연결 수(degree)를 모두 더함
 * - 최종 limit개를 degree 내림차순, 동점은 한국어 가나다 오름차순으로 반환
 */
export function mergeAndComputeKeywords(
  graphs: GraphData[],
  limit = 10
): KeywordResult[] {
  if (!Array.isArray(graphs) || graphs.length === 0) return [];

  // 이름별 총 degree 합산
  const nameToTotalDegree = new Map<string, number>();

  for (let gi = 0; gi < graphs.length; gi++) {
    const { nodes, edges } = graphs[gi];
    if (!nodes || nodes.length === 0) continue;

    // 각 문서 내에서 degree 계산 (노드 ID를 가상 접두어로 구분)
    const prefixedNodes: GraphNode[] = nodes.map((n) => ({
      id: `doc_${gi}_${n.id}`,
      name: n.name,
    }));
    const prefixedEdges: GraphEdge[] = edges
      ? edges.map((e) => ({
          from: `doc_${gi}_${e.from}`,
          to: `doc_${gi}_${e.to}`,
        }))
      : [];

    const degrees = computeDegreeCentrality(prefixedNodes, prefixedEdges);

    for (const n of prefixedNodes) {
      const deg = degrees.get(String(n.id)) ?? 0;
      nameToTotalDegree.set(n.name, (nameToTotalDegree.get(n.name) ?? 0) + deg);
    }
  }

  if (nameToTotalDegree.size === 0) return [];

  const scored = Array.from(nameToTotalDegree.entries()).map(([word, degree]) => ({
    word,
    degree,
  }));

  scored.sort((x, y) => y.degree - x.degree || x.word.localeCompare(y.word, 'ko'));

  const top = scored.slice(0, Math.max(0, limit));
  const maxDegree = top.length > 0 ? top[0].degree : 0;

  return top.map(({ word, degree }) => {
    const ratio = maxDegree === 0 ? 0 : degree / maxDegree;
    const idx =
      maxDegree === 0
        ? 4
        : Math.min(KEYWORD_SIZES.length - 1, Math.floor((1 - ratio) * KEYWORD_SIZES.length));
    return {
      word,
      degree,
      size: KEYWORD_SIZES[idx],
    };
  });
}
