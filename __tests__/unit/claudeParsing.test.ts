// __tests__/unit/claudeParsing.test.ts
import { extractTextAndParse, QuizParseError } from '@/lib/claude';

describe('Claude 응답 파싱 - 단위 테스트', () => {
  it('정상 JSON 배열인 경우 문제 객체 리스트로 올바르게 파싱', () => {
    const content = [
      {
        type: 'text',
        text: JSON.stringify([
          {
            question: '행렬 A의 고유값을 구하는 특성방정식은?',
            options: ['det(A - λI) = 0', 'tr(A) = 0', 'A * x = 0', 'rank(A) = 0'],
            answer_index: 0,
            explanation: '고유값 λ는 특성방정식 det(A - λI) = 0의 해입니다.',
          },
          {
            question: '2x2 단위행렬의 행렬식 값은?',
            options: ['0', '1', '2', '-1'],
            answer_index: 1,
            explanation: '단위행렬의 행렬식은 항상 1입니다.',
          },
          {
            question: '역행렬이 존재하기 위한 필요충분조건은?',
            options: ['det(A) = 0', 'det(A) != 0', 'tr(A) = 1', 'rank(A) = 0'],
            answer_index: 1,
            explanation: '행렬식이 0이 아닐 때 역행렬이 존재합니다.',
          },
        ]),
      },
    ];

    const result = extractTextAndParse(content);
    expect(result).toHaveLength(3);
    expect(result[0].question).toBe('행렬 A의 고유값을 구하는 특성방정식은?');
    expect(result[0].options).toHaveLength(4);
    expect(result[0].answer_index).toBe(0);
    expect(result[0].explanation).toBeDefined();
  });

  it('응답이 코드펜스(```json ... ```)로 감싸진 경우 코드펜스를 제거하고 파싱', () => {
    const rawJson = `\`\`\`json
[
  {
    "question": "벡터의 내적이 0일 때 두 벡터의 기하학적 관계는?",
    "options": ["평행", "수직", "일치", "반대"],
    "answer_index": 1,
    "explanation": "내적이 0이면 두 벡터는 서로 직교(수직)합니다."
  }
]
\`\`\``;

    const content = [
      {
        type: 'text',
        text: rawJson,
      },
    ];

    const result = extractTextAndParse(content);
    expect(result).toHaveLength(1);
    expect(result[0].question).toContain('벡터의 내적');
    expect(result[0].answer_index).toBe(1);
  });

  it('일반 코드펜스(``` ... ```)로 감싸진 경우에도 정상 파싱', () => {
    const rawJson = `\`\`\`
[
  {
    "question": "기저(Basis)의 정의는?",
    "options": ["선형독립이며 공간을 생성", "선형종속", "영벡터 포함", "원소 1개"],
    "answer_index": 0,
    "explanation": "기저는 선형독립이면서 해당 벡터공간을 span하는 집합입니다."
  }
]
\`\`\``;

    const content = [{ type: 'text', text: rawJson }];
    const result = extractTextAndParse(content);
    expect(result).toHaveLength(1);
    expect(result[0].answer_index).toBe(0);
  });

  it('thinking 블록이 포함되어 있어도 type=text 블록만 찾아 정상 파싱', () => {
    const content = [
      {
        type: 'thinking',
        text: '사용자가 선형대수 문제를 요구하고 있으므로 고유값과 기저 관련 문제를 생성해야겠다...',
      },
      {
        type: 'text',
        text: JSON.stringify([
          {
            question: '영공간(Null Space)의 차원을 무엇이라 부르는가?',
            options: ['Rank', 'Nullity', 'Trace', 'Determinant'],
            answer_index: 1,
            explanation: '영공간의 차원은 nullity입니다.',
          },
        ]),
      },
    ];

    const result = extractTextAndParse(content);
    expect(result).toHaveLength(1);
    expect(result[0].question).toContain('영공간');
    expect(result[0].answer_index).toBe(1);
  });

  it('JSON이 중간에 잘린 경우 QuizParseError를 throw', () => {
    const truncatedJson = `[
  {
    "question": "행렬의 대각합(Trace)은 무엇인가?",
    "options": ["주대각성분의 합", "행렬식", "역행렬`;

    const content = [{ type: 'text', text: truncatedJson }];

    expect(() => extractTextAndParse(content)).toThrow(QuizParseError);
    expect(() => extractTextAndParse(content)).toThrow(/JSON 파싱 실패/);
  });

  it('content 배열에 text 블록이 없는 경우 QuizParseError를 throw', () => {
    const content = [
      {
        type: 'thinking',
        text: '사고 과정만 있고 출력 텍스트가 없는 경우',
      },
    ];

    expect(() => extractTextAndParse(content)).toThrow(QuizParseError);
    expect(() => extractTextAndParse(content)).toThrow(/text 블록이 없습니다/);
  });

  it('문제 형식이 올바르지 않은 경우 (예: options가 4개가 아닌 경우) QuizParseError를 throw', () => {
    const invalidJson = JSON.stringify([
      {
        question: '선택지가 2개뿐인 불완전 문제',
        options: ['선택1', '선택2'],
        answer_index: 0,
        explanation: '설명',
      },
    ]);

    const content = [{ type: 'text', text: invalidJson }];

    expect(() => extractTextAndParse(content)).toThrow(QuizParseError);
    expect(() => extractTextAndParse(content)).toThrow(/문제 형식이 올바르지 않습니다/);
  });

  it('배열 내 요소가 null 또는 원시값인 경우 QuizParseError를 throw', () => {
    const invalidJson = JSON.stringify([null]);
    const content = [{ type: 'text', text: invalidJson }];
    expect(() => extractTextAndParse(content)).toThrow(QuizParseError);
    expect(() => extractTextAndParse(content)).toThrow(/문제 형식이 올바르지 않습니다/);
  });

  it('answer_index가 0~3 범위를 벗어난 경우 QuizParseError를 throw', () => {
    const invalidJson = JSON.stringify([
      {
        question: '정상 질문',
        options: ['1', '2', '3', '4'],
        answer_index: 5,
        explanation: '설명',
      },
    ]);
    const content = [{ type: 'text', text: invalidJson }];
    expect(() => extractTextAndParse(content)).toThrow(QuizParseError);
    expect(() => extractTextAndParse(content)).toThrow(/문제 형식이 올바르지 않습니다/);
  });
});