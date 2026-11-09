// __tests__/unit/analyzeDocument.test.ts
// analyzeDocument 함수의 stop_reason 처리 단위 테스트
// 실제 Claude API는 호출하지 않는다 (fetch를 mock으로 대체)

// jest.setup 이전에 global.fetch를 mock으로 등록
const mockFetch = jest.fn();
global.fetch = mockFetch;

import { analyzeDocument, QuizParseError } from '@/lib/claude';

describe('analyzeDocument - stop_reason 처리 단위 테스트', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.CLAUDE_API_KEY = 'test-api-key-do-not-log';
  });

  afterEach(() => {
    delete process.env.CLAUDE_API_KEY;
  });

  it('stop_reason이 max_tokens이면 "응답이 길이 제한으로 잘렸습니다" 에러를 throw해야 함', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        stop_reason: 'max_tokens',
        content: [
          {
            type: 'text',
            text: '{"summary": ["이산수학 개요 문장 1"], "concepts": [{"name": "명제", "category": "논리", "description": "참 또는 거짓", "page_number": 1}], "relations": []',
          },
        ],
      }),
    });

    await expect(analyzeDocument('이산수학 텍스트 샘플')).rejects.toThrow(
      '응답이 길이 제한으로 잘렸습니다.'
    );
  });

  it('stop_reason이 max_tokens이면 QuizParseError가 아니라 일반 Error를 throw해야 함', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        stop_reason: 'max_tokens',
        content: [{ type: 'text', text: '{"summary": ["문장"]' }],
      }),
    });

    const err = await analyzeDocument('샘플 텍스트').catch((e) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err).not.toBeInstanceOf(QuizParseError);
    expect(err.message).toContain('max_tokens');
  });

  it('stop_reason이 end_turn이고 JSON이 정상이면 파싱 결과를 반환해야 함', async () => {
    const payload = {
      summary: ['이산수학은 셀 수 있는 대상을 다룹니다.', '명제논리와 집합론이 핵심입니다.'],
      concepts: [
        { name: '명제', category: '논리', description: '참 거짓 판별 가능한 문장', page_number: 1 },
        { name: '집합', category: '집합론', description: '원소들의 모임', page_number: 2 },
      ],
      relations: [{ from: '명제', to: '집합', relation_type: 'related', weight: 0.7 }],
    };

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        stop_reason: 'end_turn',
        content: [{ type: 'text', text: JSON.stringify(payload) }],
      }),
    });

    const result = await analyzeDocument('이산수학 텍스트');
    expect(result.concepts).toHaveLength(2);
    expect(result.relations).toHaveLength(1);
    expect(result.summary).toContain('이산수학은 셀 수 있는 대상을 다룹니다.');
  });

  it('stop_reason이 없어도(undefined) JSON 파싱이 정상이면 결과를 반환해야 함', async () => {
    const payload = {
      summary: ['요약 문장'],
      concepts: [{ name: '극한', category: '미적분', description: '함수의 수렴', page_number: 1 }],
      relations: [],
    };

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        // stop_reason 없음
        content: [{ type: 'text', text: JSON.stringify(payload) }],
      }),
    });

    const result = await analyzeDocument('미적분 텍스트');
    expect(result.concepts[0].name).toBe('극한');
  });

  it('stop_reason이 end_turn이지만 JSON이 깨진 경우 파싱 에러를 throw하고 원문 앞/끝을 로그해야 함', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        stop_reason: 'end_turn',
        content: [{ type: 'text', text: '{"summary": ["잘린 JSON...' }],
      }),
    });

    await expect(analyzeDocument('샘플 텍스트')).rejects.toThrow(QuizParseError);

    // 파싱 실패 시 로그에 앞200 / 끝200이 기록되어야 함
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('파싱 실패')
    );

    consoleSpy.mockRestore();
  });

  it('API 응답이 !ok이면 "Claude API 오류" 에러를 throw해야 함', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 503,
      json: async () => ({ error: 'overloaded' }),
    });

    await expect(analyzeDocument('텍스트')).rejects.toThrow('Claude API 오류: 503');
  });
});
