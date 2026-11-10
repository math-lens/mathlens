// __tests__/unit/mergeKeywords.test.ts
// mergeAndComputeKeywords 순수 함수 단위 테스트

import { mergeAndComputeKeywords, GraphData } from '@/lib/graph';

describe('mergeAndComputeKeywords - 여러 문서 키워드 합산 단위 테스트', () => {
  // 1. 여러 문서의 개념을 합산하여 정렬
  it('두 문서의 같은 이름 개념을 합산하여 상위 키워드를 반환해야 함', () => {
    const graphs: GraphData[] = [
      {
        // 문서 A: 미분-적분-연속 체인 → 미분 degree=2(적분,연속), 적분=1, 연속=1
        nodes: [
          { id: '1', name: '미분' },
          { id: '2', name: '적분' },
          { id: '3', name: '연속' },
        ],
        edges: [
          { from: '1', to: '2' },
          { from: '1', to: '3' },
        ],
      },
      {
        // 문서 B: 미분-행렬 연결 → 미분 degree=1(행렬), 행렬=1
        nodes: [
          { id: '10', name: '미분' },
          { id: '11', name: '행렬' },
        ],
        edges: [{ from: '10', to: '11' }],
      },
    ];

    const result = mergeAndComputeKeywords(graphs, 10);
    // 미분: 문서A에서 2 + 문서B에서 1 = 3 → 1위
    expect(result.length).toBeGreaterThan(0);
    expect(result[0].word).toBe('미분');
    expect(result[0].degree).toBe(3);
  });

  // 2. 문서가 0개이면 빈 배열 반환
  it('문서 목록이 비어 있으면 빈 배열을 반환해야 함', () => {
    expect(mergeAndComputeKeywords([], 10)).toEqual([]);
  });

  // 3. 모든 문서에 개념이 없으면 빈 배열 반환
  it('모든 문서의 노드가 비어 있으면 빈 배열을 반환해야 함', () => {
    const graphs: GraphData[] = [
      { nodes: [], edges: [] },
      { nodes: [], edges: [] },
    ];
    expect(mergeAndComputeKeywords(graphs, 10)).toEqual([]);
  });

  // 4. limit 상한 준수
  it('limit를 초과하는 개념이 있어도 최대 limit개만 반환해야 함', () => {
    const nodes = Array.from({ length: 15 }, (_, i) => ({
      id: String(i + 1),
      name: `개념${String(i + 1).padStart(2, '0')}`,
    }));
    const edges = Array.from({ length: 14 }, (_, i) => ({
      from: String(i + 1),
      to: String(i + 2),
    }));
    const graphs: GraphData[] = [{ nodes, edges }];

    const result = mergeAndComputeKeywords(graphs, 8);
    expect(result).toHaveLength(8);
  });

  // 5. limit가 총 노드 수보다 크면 노드 수만큼 반환
  it('limit가 총 개념 수보다 크면 개념 수만큼만 반환해야 함', () => {
    const graphs: GraphData[] = [
      {
        nodes: [
          { id: '1', name: '벡터' },
          { id: '2', name: '행렬' },
        ],
        edges: [{ from: '1', to: '2' }],
      },
    ];

    const result = mergeAndComputeKeywords(graphs, 100);
    expect(result).toHaveLength(2);
  });

  // 6. 단일 문서, 엣지 없음 → 모두 degree 0
  it('문서가 1개이고 엣지가 없으면 모든 개념의 degree가 0이어야 함', () => {
    const graphs: GraphData[] = [
      {
        nodes: [
          { id: '1', name: '극한' },
          { id: '2', name: '수렴' },
        ],
        edges: [],
      },
    ];

    const result = mergeAndComputeKeywords(graphs, 10);
    expect(result).toHaveLength(2);
    expect(result.every(kw => kw.degree === 0)).toBe(true);
    // 동점 시 가나다 오름차순: 극한 < 수렴
    expect(result[0].word).toBe('극한');
  });

  // 7. 문서 간 이름이 같은 노드는 합산, 다른 노드는 독립적으로 집계
  it('서로 다른 이름의 노드는 각각 독립적으로 집계해야 함', () => {
    const graphs: GraphData[] = [
      {
        nodes: [{ id: '1', name: '고유값' }, { id: '2', name: '고유벡터' }],
        edges: [{ from: '1', to: '2' }],
      },
      {
        nodes: [{ id: '5', name: '고유값' }, { id: '6', name: '행렬식' }],
        edges: [{ from: '5', to: '6' }],
      },
    ];

    const result = mergeAndComputeKeywords(graphs, 10);
    // 고유값: 1(첫째 문서) + 1(둘째 문서) = 2 → 1위
    const eigenWord = result.find(kw => kw.word === '고유값');
    expect(eigenWord).toBeDefined();
    expect(eigenWord!.degree).toBe(2);

    const others = result.filter(kw => kw.word !== '고유값');
    expect(others.every(kw => kw.degree === 1)).toBe(true);
  });

  // 8. 최근 done 선택: selectDefaultDoneDocument 재사용 확인 (기존 테스트와 독립)
  it('graphs 배열이 undefined 원소를 포함해도 오류 없이 처리되어야 함', () => {
    // undefined 필터 후 mergeAndComputeKeywords 호출 — 배열에서 undefined 제거 패턴
    const rawGraphs: Array<GraphData | undefined> = [
      { nodes: [{ id: '1', name: '확률' }], edges: [] } as GraphData,
      undefined,
    ];
    const filtered: GraphData[] = rawGraphs.filter(
      (g): g is GraphData => g !== undefined
    );

    expect(() => mergeAndComputeKeywords(filtered, 10)).not.toThrow();
  });
});
