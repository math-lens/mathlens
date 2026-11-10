// __tests__/unit/conceptValidation.test.ts
// 개념명/설명 길이 검증·정리 규칙 단위 테스트
// - name: 20자 초과이면 20자로 잘라내기 (빈 문자열은 버림)
// - description: 60자 초과이면 60자로 잘라내기
// - stop_reason=max_tokens → Error("응답이 잘림") throw

import { parseAnalysisResponse, QuizParseError } from '@/lib/claude';
import { MAX_CONCEPT_NAME_LENGTH, MAX_CONCEPT_DESC_LENGTH } from '@/lib/documentConstants';

describe('개념명(name) 길이 규칙 — 20자 slice', () => {
  it('MAX_CONCEPT_NAME_LENGTH 상수가 20이어야 함', () => {
    expect(MAX_CONCEPT_NAME_LENGTH).toBe(20);
  });

  it('name이 정확히 20자이면 그대로 유지되어야 함', () => {
    const name20 = '가'.repeat(20);
    const payload = {
      summary: '20자 경계 테스트',
      concepts: [{ name: name20, category: '수학', description: '정상 설명' }],
      relations: [],
    };
    const result = parseAnalysisResponse([{ type: 'text', text: JSON.stringify(payload) }]);
    expect(result.concepts[0].name).toBe(name20);
  });

  it('name이 21자이면 20자로 잘라내어 저장해야 함', () => {
    const name21 = '나'.repeat(21);
    const payload = {
      summary: '21자 → 20자 slice 테스트',
      concepts: [{ name: name21, category: '수학', description: '정상 설명' }],
      relations: [],
    };
    const result = parseAnalysisResponse([{ type: 'text', text: JSON.stringify(payload) }]);
    expect(result.concepts).toHaveLength(1);
    expect(result.concepts[0].name).toBe('나'.repeat(20));
  });

  it('name이 50자이면 앞 20자만 남아야 함', () => {
    const name50 = 'ABC'.repeat(17).slice(0, 50); // 50자
    const payload = {
      summary: '50자 slice 테스트',
      concepts: [{ name: name50, category: '수학', description: '정상 설명' }],
      relations: [],
    };
    const result = parseAnalysisResponse([{ type: 'text', text: JSON.stringify(payload) }]);
    expect(result.concepts[0].name).toBe(name50.slice(0, 20));
  });

  it('name이 빈 문자열이면 해당 개념을 버려야 함', () => {
    const payload = {
      summary: '빈 이름 버림 테스트',
      concepts: [
        { name: '', category: '수학', description: '빈 이름' },
        { name: '정상', category: '수학', description: '정상 개념' },
      ],
      relations: [],
    };
    const result = parseAnalysisResponse([{ type: 'text', text: JSON.stringify(payload) }]);
    expect(result.concepts).toHaveLength(1);
    expect(result.concepts[0].name).toBe('정상');
  });

  it('공백만으로 이루어진 name은 trim 후 버려야 함', () => {
    const payload = {
      summary: '공백 이름 테스트',
      concepts: [{ name: '   ', category: '수학', description: '공백 이름' }],
      relations: [],
    };
    const result = parseAnalysisResponse([{ type: 'text', text: JSON.stringify(payload) }]);
    expect(result.concepts).toHaveLength(0);
  });
});

describe('개념 설명(description) 길이 규칙 — 60자 slice', () => {
  it('MAX_CONCEPT_DESC_LENGTH 상수가 60이어야 함', () => {
    expect(MAX_CONCEPT_DESC_LENGTH).toBe(60);
  });

  it('description이 정확히 60자이면 그대로 유지되어야 함', () => {
    const desc60 = '설'.repeat(60);
    const payload = {
      summary: '60자 경계 테스트',
      concepts: [{ name: '개념', category: '수학', description: desc60 }],
      relations: [],
    };
    const result = parseAnalysisResponse([{ type: 'text', text: JSON.stringify(payload) }]);
    expect(result.concepts[0].description).toBe(desc60);
  });

  it('description이 61자이면 60자로 잘라내어 저장해야 함', () => {
    const desc61 = '명'.repeat(61);
    const payload = {
      summary: '61자 → 60자 slice 테스트',
      concepts: [{ name: '개념A', category: '수학', description: desc61 }],
      relations: [],
    };
    const result = parseAnalysisResponse([{ type: 'text', text: JSON.stringify(payload) }]);
    expect(result.concepts).toHaveLength(1);
    expect(result.concepts[0].description).toBe('명'.repeat(60));
  });

  it('description이 100자이면 앞 60자만 남아야 함', () => {
    const desc100 = 'Z'.repeat(100);
    const payload = {
      summary: '100자 description slice 테스트',
      concepts: [{ name: '개념B', category: '수학', description: desc100 }],
      relations: [],
    };
    const result = parseAnalysisResponse([{ type: 'text', text: JSON.stringify(payload) }]);
    expect(result.concepts[0].description).toBe('Z'.repeat(60));
  });

  it('description이 없으면(undefined) 빈 문자열로 처리해야 함', () => {
    const payload = {
      summary: 'description 없는 개념 테스트',
      concepts: [{ name: '개념C', category: '수학' }],
      relations: [],
    };
    const result = parseAnalysisResponse([{ type: 'text', text: JSON.stringify(payload) }]);
    expect(result.concepts).toHaveLength(1);
    expect(result.concepts[0].description).toBe('');
  });
});

describe('analyzeDocument — stop_reason=max_tokens → Error throw (단위)', () => {
  const mockFetch = jest.fn();
  beforeAll(() => { global.fetch = mockFetch; });

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.CLAUDE_API_KEY = 'test-key-do-not-log';
  });

  afterEach(() => { delete process.env.CLAUDE_API_KEY; });

  it('stop_reason이 max_tokens이면 "응답이 잘림"을 포함한 Error를 throw해야 함', async () => {
    const { analyzeDocument } = await import('@/lib/claude');
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        stop_reason: 'max_tokens',
        content: [{ type: 'text', text: '{"summary": ["잘린 응답"' }],
      }),
    });

    const err = await analyzeDocument('샘플 텍스트').catch((e) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err).not.toBeInstanceOf(QuizParseError);
    expect(err.message).toContain('응답이 길이 제한으로 잘렸습니다');
    expect(err.message).toContain('max_tokens');
  });

  it('stop_reason=max_tokens일 때 console.error에 stop_reason과 응답 끝부분이 기록되어야 함', async () => {
    const { analyzeDocument } = await import('@/lib/claude');
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const tailText = '...잘린 응답 끝부분';
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        stop_reason: 'max_tokens',
        content: [{ type: 'text', text: `{"summary": ["내용"]${tailText}` }],
      }),
    });

    await analyzeDocument('샘플 텍스트').catch(() => {});

    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('max_tokens')
    );
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining(tailText)
    );

    consoleSpy.mockRestore();
  });

  it('max_tokens 처리 후 pipeline이 status=failed로 갱신되어야 함 (Error가 전파됨을 확인)', async () => {
    const { analyzeDocument } = await import('@/lib/claude');
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        stop_reason: 'max_tokens',
        content: [{ type: 'text', text: '{잘림' }],
      }),
    });

    // analyzeDocument가 Error를 throw하므로 pipeline의 catch 블록이 처리해야 함
    await expect(analyzeDocument('텍스트')).rejects.toThrow('응답이 길이 제한으로 잘렸습니다');
  });
});
