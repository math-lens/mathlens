// __tests__/unit/graph.test.ts
import {
  computeKeywords,
  computeDegreeCentrality,
  GraphNode,
  GraphEdge,
} from '@/lib/graph';

describe('Graph Centrality & Keywords - 단위 테스트', () => {
  describe('중심성 및 키워드 순수 함수 테스트 (test.each)', () => {
    // 1. 연결 수 기준 정렬 및 상위 키워드 산출
    test.each([
      {
        scenario: '연결 수(degree) 기준 내림차순 정렬',
        nodes: [
          { id: '1', name: '행렬' },
          { id: '2', name: '벡터' },
          { id: '3', name: '고유값' },
        ],
        edges: [
          { from: '1', to: '2' },
          { from: '1', to: '3' },
        ],
        limit: 3,
        expectedTopWord: '행렬',
        expectedTopDegree: 2,
      },
      {
        scenario: '동점 처리: 연결 수가 같을 때 한국어 가나다 오름차순 정렬',
        nodes: [
          { id: '1', name: '행렬' },
          { id: '2', name: '벡터' },
          { id: '3', name: '기저' },
        ],
        edges: [
          { from: '1', to: '2' },
          { from: '1', to: '3' },
          { from: '2', to: '3' }, // 세 노드 모두 degree = 2
        ],
        limit: 3,
        expectedTopWord: '기저', // '기저' < '벡터' < '행렬'
        expectedTopDegree: 2,
      },
      {
        scenario: '고립 노드: 연결선이 없는 노드는 degree 0 처리',
        nodes: [
          { id: '1', name: '미분' },
          { id: '2', name: '적분' },
          { id: '3', name: '동떨어진개념' },
        ],
        edges: [{ from: '1', to: '2' }],
        limit: 3,
        expectedTopWord: '미분',
        expectedTopDegree: 1,
      },
      {
        scenario: '자기 루프(Self-loop) 무시: from === to 인 엣지는 연결 수에 가산하지 않음',
        nodes: [
          { id: '1', name: '노드A' },
          { id: '2', name: '노드B' },
        ],
        edges: [
          { from: '1', to: '1' }, // 자기 루프
          { from: '1', to: '1' },
          { from: '2', to: '2' },
        ],
        limit: 2,
        expectedTopWord: '노드A',
        expectedTopDegree: 0,
      },
      {
        scenario: '중복 엣지 처리: 동일 두 노드 간의 여러 엣지는 1회만 계산',
        nodes: [
          { id: '1', name: '연속' },
          { id: '2', name: '미분가능' },
        ],
        edges: [
          { from: '1', to: '2' },
          { from: '1', to: '2' },
          { from: '2', to: '1' },
        ],
        limit: 2,
        expectedTopWord: '미분가능',
        expectedTopDegree: 1, // 3개 엣지가 있어도 이웃은 1개
      },
    ])(
      '$scenario',
      ({ nodes, edges, limit, expectedTopWord, expectedTopDegree }) => {
        const keywords = computeKeywords(nodes, edges, limit);
        expect(keywords.length).toBeGreaterThan(0);
        expect(keywords[0].word).toBe(expectedTopWord);
        expect(keywords[0].degree).toBe(expectedTopDegree);
      }
    );

    // 2. 상위 N개 제한 (limit) 테스트
    test.each([
      [10, 3, 3],
      [10, 5, 5],
      [10, 8, 8],
      [5, 8, 5], // 노드 수가 limit보다 적으면 노드 수만큼 반환
    ])(
      '총 %i개 노드에서 limit=%i 설정 시 반환 개수는 %i개여야 함',
      (totalNodes, limit, expectedCount) => {
        const nodes: GraphNode[] = Array.from({ length: totalNodes }, (_, i) => ({
          id: String(i + 1),
          name: `개념${String(i + 1).padStart(2, '0')}`,
        }));
        // 노드들을 체인 형태로 연결 (1-2-3-...)
        const edges: GraphEdge[] = Array.from({ length: totalNodes - 1 }, (_, i) => ({
          from: String(i + 1),
          to: String(i + 2),
        }));

        const result = computeKeywords(nodes, edges, limit);
        expect(result).toHaveLength(expectedCount);
      }
    );

    // 3. 빈 그래프 및 비정상 입력 경계값 테스트
    test.each([
      { desc: '노드와 엣지 모두 빈 배열인 경우', nodes: [], edges: [] },
      { desc: '노드는 있고 엣지는 빈 배열인 경우', nodes: [{ id: '1', name: '고립' }], edges: [] },
    ])('$desc', ({ nodes, edges }) => {
      const result = computeKeywords(nodes, edges);
      if (nodes.length === 0) {
        expect(result).toEqual([]);
      } else {
        expect(result).toHaveLength(nodes.length);
        expect(result[0].degree).toBe(0);
      }
    });

    // 4. degreeCentrality 세부 계산 검증
    it('computeDegreeCentrality 함수가 노드별 정확한 이웃 수를 반환해야 함', () => {
      const nodes: GraphNode[] = [
        { id: '1', name: '중심' },
        { id: '2', name: '주변1' },
        { id: '3', name: '주변2' },
        { id: '4', name: '주변3' },
      ];
      const edges: GraphEdge[] = [
        { from: '1', to: '2' },
        { from: '1', to: '3' },
        { from: '1', to: '4' },
      ];

      const degrees = computeDegreeCentrality(nodes, edges);
      expect(degrees.get('1')).toBe(3);
      expect(degrees.get('2')).toBe(1);
      expect(degrees.get('3')).toBe(1);
      expect(degrees.get('4')).toBe(1);
    });
  });
});
