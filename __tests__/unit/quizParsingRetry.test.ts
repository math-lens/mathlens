// __tests__/unit/quizParsingRetry.test.ts
// 퀴즈 생성 파싱 및 재시도 방어 코드 단위 테스트

const mockFetch = jest.fn();
global.fetch = mockFetch;

import { generateQuizQuestions, extractTextAndParse, QuizParseError } from '@/lib/claude';

describe('Quiz Generation & Parsing - 단위 테스트 (Mock Claude API)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.CLAUDE_API_KEY = 'test-claude-api-key-do-not-log';
  });

  afterEach(() => {
    delete process.env.CLAUDE_API_KEY;
  });

  const validQuestions = [
    {
      question: '행렬 A의 고유값을 구하는 특성방정식은?',
      options: ['det(A - lambda*I) = 0', 'tr(A) = 0', 'A * x = 0', 'rank(A) = 0'],
      answer_index: 0,
      explanation: '고유값은 특성방정식의 해입니다.',
    },
    {
      question: '단위행렬의 행렬식 값은?',
      options: ['0', '1', '2', '-1'],
      answer_index: 1,
      explanation: '단위행렬의 det는 1입니다.',
    },
    {
      question: '역행렬 존재 조건은?',
      options: ['det != 0', 'det == 0', 'tr == 1', 'rank == 0'],
      answer_index: 0,
      explanation: '행렬식이 0이 아니어야 합니다.',
    },
  ];

  it('1) 정상 JSON: 문제 배열을 올바르게 파싱해야 함', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        stop_reason: 'end_turn',
        content: [{ type: 'text', text: JSON.stringify(validQuestions) }],
      }),
    });

    const res = await generateQuizQuestions('행렬', '선형대수 기초');
    expect(res).toHaveLength(3);
    expect(res[0].question).toContain('고유값');
    expect(res[0].options).toHaveLength(4);
    expect(res[0].answer_index).toBe(0);
    expect(res[0].explanation).toBeDefined();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('2) 코드펜스로 감싼 JSON: ```json ... ```을 안전하게 제거하고 파싱해야 함', async () => {
    const wrapped = `\`\`\`json\n${JSON.stringify(validQuestions)}\n\`\`\``;
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        stop_reason: 'end_turn',
        content: [{ type: 'text', text: wrapped }],
      }),
    });

    const res = await generateQuizQuestions('행렬', '선형대수');
    expect(res).toHaveLength(3);
    expect(res[1].question).toContain('단위행렬');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('3) 앞뒤에 설명문이 붙은 JSON: 첫 [ 부터 마지막 ] 사이만 추출하여 성공해야 함', async () => {
    const prefixedAndSuffixed = `안녕하세요! 요청하신 수학 퀴즈 3문항입니다.\n\n${JSON.stringify(
      validQuestions
    )}\n\n학습에 큰 도움이 되길 바랍니다. 궁금한 점이 있으면 언제든 질문하세요!`;

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        stop_reason: 'end_turn',
        content: [{ type: 'text', text: prefixedAndSuffixed }],
      }),
    });

    const res = await generateQuizQuestions('행렬', '선형대수');
    expect(res).toHaveLength(3);
    expect(res[2].question).toContain('역행렬');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('4) 중간에 잘린 JSON (stop_reason=max_tokens): "응답이 잘림"으로 분류하고 로그에 stop_reason, 앞/끝 200자를 남겨야 함', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const truncatedPart = '[{"question": "잘려버린 문제 앞부분...' + 'A'.repeat(300);

    // 2회 시도 모두 max_tokens로 잘린 경우
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          stop_reason: 'max_tokens',
          content: [{ type: 'text', text: truncatedPart }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          stop_reason: 'max_tokens',
          content: [{ type: 'text', text: truncatedPart }],
        }),
      });

    await expect(generateQuizQuestions('수학', '설명')).rejects.toThrow(
      '응답이 길이 제한으로 잘렸습니다. (stop_reason: max_tokens)'
    );

    // 에러 로그에 stop_reason과 응답 앞/끝 200자 로깅 확인
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('stop_reason: max_tokens (응답이 잘림)')
    );
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('앞200:')
    );
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('끝200:')
    );

    consoleErrorSpy.mockRestore();
    consoleWarnSpy.mockRestore();
  });

  it('5) 첫 시도 실패, 두 번째 성공: 재시도(총 2회) 동작을 통해 성공해야 함', async () => {
    const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    // 1회차: JSON 깨짐 (파싱 실패)
    // 2회차: 정상 JSON 반환
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          stop_reason: 'end_turn',
          content: [{ type: 'text', text: '여기는 깨진 JSON [ { question: ...' }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          stop_reason: 'end_turn',
          content: [{ type: 'text', text: JSON.stringify(validQuestions) }],
        }),
      });

    const res = await generateQuizQuestions('행렬', '개념설명');
    expect(res).toHaveLength(3);
    expect(mockFetch).toHaveBeenCalledTimes(2);

    // 1차 실패 후 재시도 로그 남김 확인
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      expect.stringContaining('1차 시도 실패')
    );

    consoleWarnSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  it('6) 두 번 모두 실패 시 명확한 오류 반환: QuizParseError를 throw해야 함', async () => {
    const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          stop_reason: 'end_turn',
          content: [{ type: 'text', text: '1차 실패 파싱 불가 텍스트' }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          stop_reason: 'end_turn',
          content: [{ type: 'text', text: '2차 실패 파싱 불가 텍스트' }],
        }),
      });

    await expect(generateQuizQuestions('개념', '설명')).rejects.toThrow(QuizParseError);
    expect(mockFetch).toHaveBeenCalledTimes(2);

    consoleWarnSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  it('7) 필수 필드가 빠진 문항: question, options, answer_index, explanation 누락 시 QuizParseError를 throw해야 함', () => {
    // 1. question 누락
    expect(() =>
      extractTextAndParse([
        {
          type: 'text',
          text: JSON.stringify([
            { options: ['A', 'B', 'C', 'D'], answer_index: 0, explanation: '해설' },
          ]),
        },
      ])
    ).toThrow(QuizParseError);

    // 2. options가 3개만 있는 경우
    expect(() =>
      extractTextAndParse([
        {
          type: 'text',
          text: JSON.stringify([
            { question: '문제', options: ['A', 'B', 'C'], answer_index: 0, explanation: '해설' },
          ]),
        },
      ])
    ).toThrow(QuizParseError);

    // 3. explanation 누락
    expect(() =>
      extractTextAndParse([
        {
          type: 'text',
          text: JSON.stringify([
            { question: '문제', options: ['A', 'B', 'C', 'D'], answer_index: 0 },
          ]),
        },
      ])
    ).toThrow(QuizParseError);

    // 4. answer_index가 정수가 아니거나 범위를 벗어남
    expect(() =>
      extractTextAndParse([
        {
          type: 'text',
          text: JSON.stringify([
            { question: '문제', options: ['A', 'B', 'C', 'D'], answer_index: 4, explanation: '해설' },
          ]),
        },
      ])
    ).toThrow(QuizParseError);
  });
});
