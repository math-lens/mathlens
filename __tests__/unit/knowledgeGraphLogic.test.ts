// __tests__/unit/knowledgeGraphLogic.test.ts
import { getNodeRadius, formatNodeName } from '@/lib/graph';

describe('KnowledgeGraph - 노드 반지름 계산 (getNodeRadius)', () => {
  it('짧은 이름(1~2자)의 노드 반지름은 최소 30 이상이어야 함', () => {
    expect(getNodeRadius('함수')).toBe(30);
    expect(getNodeRadius('점')).toBe(30);
  });

  it('이름이 길어질수록 반지름이 점진적으로 커져야 함', () => {
    const rShort = getNodeRadius('미적분');
    const rMedium = getNodeRadius('수학적 귀납법');
    const rLong = getNodeRadius('이산수학자료구조알고리즘');

    expect(rMedium).toBeGreaterThan(rShort);
    expect(rLong).toBeGreaterThan(rMedium);
  });

  it('가장 긴 이름이어도 최대 반지름은 46을 넘지 않아야 함', () => {
    const rVeryLong = getNodeRadius('아주길고긴이름의수학적개념명칭', true, true);
    expect(rVeryLong).toBeLessThanOrEqual(46);
  });

  it('bridge 및 highlight 상태에 따라 적절한 가산 반경이 부여되어야 함', () => {
    const rNormal = getNodeRadius('명제논리', false, false);
    const rHighlight = getNodeRadius('명제논리', false, true);
    const rBridge = getNodeRadius('명제논리', true, false);

    expect(rHighlight).toBeGreaterThan(rNormal);
    expect(rBridge).toBeGreaterThan(rNormal);
  });
});

describe('KnowledgeGraph - 노드 이름 포맷팅 및 줄바꿈 (formatNodeName)', () => {
  it('9자 이하 이름은 말줄임표 없이 전체 이름이 그대로 유지되어야 함', () => {
    const res = formatNodeName('명제논리');
    expect(res.displayName).toBe('명제논리');
    expect(res.displayName).not.toContain('…');

    const res9 = formatNodeName('일이삼사오육칠팔구');
    expect(res9.displayName).toBe('일이삼사오육칠팔구');
    expect(res9.displayName).not.toContain('…');
  });

  it('9자를 초과하는 이름은 9자까지 자르고 …을 붙여야 함', () => {
    const res10 = formatNodeName('일이삼사오육칠팔구십');
    expect(res10.displayName).toBe('일이삼사오육칠팔구…');

    // '수학적귀납법과트리구조탐색' -> 9자: '수학적귀납법과트리' + '…'
    const resLong = formatNodeName('수학적귀납법과트리구조탐색');
    expect(resLong.displayName).toBe('수학적귀납법과트리…');
  });

  it('공백이 있는 이름은 공백을 우선 기준으로 줄바꿈해야 함', () => {
    const res = formatNodeName('수학적 귀납법');
    expect(res.lines).toEqual(['수학적', '귀납법']);

    const res2 = formatNodeName('부울 대수');
    expect(res2.lines).toEqual(['부울', '대수']);
  });

  it('공백이 없는 긴 단어(6~8자)는 2줄로 균형있게 분할되어야 함', () => {
    // '다변수미적분' (6글자)
    const res6 = formatNodeName('다변수미적분');
    expect(res6.lines.length).toBe(2);
    expect(res6.lines.join('')).toBe('다변수미적분');

    // '수학적귀납법' (7글자)
    const res7 = formatNodeName('수학적귀납법');
    expect(res7.lines.length).toBe(2);
    expect(res7.lines.join('')).toBe('수학적귀납법');
  });

  it('최대 3줄을 초과하지 않아야 함', () => {
    const res = formatNodeName('이산 수학 그래프 트리 탐색');
    expect(res.lines.length).toBeLessThanOrEqual(3);
  });
});
