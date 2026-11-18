// lib/analysisUtils.ts
// 분석 화면 개념 목록 렌더링을 위한 순수 유틸리티

export interface ConceptItem {
  id: string;
  name: string;
  description: string;
}

/**
 * graphNodes 배열을 ConceptItem 목록으로 변환한다.
 * - description이 비어 있으면 빈 문자열('')을 그대로 반환 (UI 쪽에서 "설명이 없습니다" 표시).
 * - 순서는 그래프 노드 순서와 동일하게 유지한다 (별도 정렬 없음).
 */
export function formatConceptList(
  nodes: Array<{ id: string; name: string; description?: string }>
): ConceptItem[] {
  return nodes.map((n) => ({
    id: n.id,
    name: n.name,
    description: (n.description ?? '').trim(),
  }));
}
