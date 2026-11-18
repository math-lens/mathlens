// __tests__/unit/analysisUtils.test.ts

import { formatConceptList } from '@/lib/analysisUtils';

describe('formatConceptList', () => {
  it('빈 배열을 넣으면 빈 배열을 반환한다', () => {
    expect(formatConceptList([])).toEqual([]);
  });

  it('description이 있는 노드는 그대로 반환된다', () => {
    const nodes = [{ id: '1', name: '극한', description: '수열이 수렴하는 값' }];
    expect(formatConceptList(nodes)).toEqual([
      { id: '1', name: '극한', description: '수열이 수렴하는 값' },
    ]);
  });

  it('description이 undefined이면 빈 문자열로 변환된다', () => {
    const nodes = [{ id: '2', name: '미분', description: undefined }];
    expect(formatConceptList(nodes)).toEqual([
      { id: '2', name: '미분', description: '' },
    ]);
  });

  it('description이 빈 문자열이면 그대로 빈 문자열을 반환한다', () => {
    const nodes = [{ id: '3', name: '적분', description: '' }];
    expect(formatConceptList(nodes)).toEqual([
      { id: '3', name: '적분', description: '' },
    ]);
  });

  it('description의 앞뒤 공백을 trim한다', () => {
    const nodes = [{ id: '4', name: '집합', description: '  원소들의 모임  ' }];
    expect(formatConceptList(nodes)).toEqual([
      { id: '4', name: '집합', description: '원소들의 모임' },
    ]);
  });

  it('공백만 있는 description은 trim 후 빈 문자열이 된다', () => {
    const nodes = [{ id: '5', name: '함수', description: '   ' }];
    expect(formatConceptList(nodes)).toEqual([
      { id: '5', name: '함수', description: '' },
    ]);
  });

  it('여러 노드가 입력 순서 그대로 반환된다', () => {
    const nodes = [
      { id: '1', name: '극한', description: 'A' },
      { id: '2', name: '미분', description: 'B' },
      { id: '3', name: '적분', description: 'C' },
    ];
    const result = formatConceptList(nodes);
    expect(result.map((c) => c.name)).toEqual(['극한', '미분', '적분']);
  });

  it('노드 순서가 역순이면 역순 그대로 반환된다 (별도 정렬 없음)', () => {
    const nodes = [
      { id: '3', name: '적분', description: 'C' },
      { id: '1', name: '극한', description: 'A' },
    ];
    const result = formatConceptList(nodes);
    expect(result.map((c) => c.id)).toEqual(['3', '1']);
  });
});
