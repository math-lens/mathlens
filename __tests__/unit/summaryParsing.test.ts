// __tests__/unit/summaryParsing.test.ts
import { parseSummaryResponse, parseAnalysisResponse, QuizParseError } from '@/lib/claude';

describe('Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트', () => {
  describe('parseSummaryResponse (요약 파싱)', () => {
    it('정상 JSON 응답에서 summary 필드를 올바르게 추출해야 함', () => {
      const content = [
        {
          type: 'text',
          text: JSON.stringify({
            summary: '선형대수학은 벡터 공간과 선형 사상을 다루는 학문입니다. 기저와 차원은 중요한 개념입니다.',
          }),
        },
      ];

      const summary = parseSummaryResponse(content);
      expect(summary).toBe(
        '선형대수학은 벡터 공간과 선형 사상을 다루는 학문입니다. 기저와 차원은 중요한 개념입니다.'
      );
    });

    it('코드펜스(```json ... ```)로 감싸진 응답에서도 정상적으로 summary를 추출해야 함', () => {
      const rawText = `\`\`\`json
{
  "summary": "미적분학은 변화율과 면적을 연구하는 해석학의 기초입니다. 극한 개념이 핵심입니다."
}
\`\`\``;
      const content = [{ type: 'text', text: rawText }];

      const summary = parseSummaryResponse(content);
      expect(summary).toBe(
        '미적분학은 변화율과 면적을 연구하는 해석학의 기초입니다. 극한 개념이 핵심입니다.'
      );
    });

    it('일반 텍스트 코드펜스(``` ... ```)로 감싸진 경우에도 정상 파싱해야 함', () => {
      const rawText = `\`\`\`
{
  "summary": "확률과 통계는 불확실성을 수학적으로 모델링하고 데이터를 분석하는 도구입니다."
}
\`\`\``;
      const content = [{ type: 'text', text: rawText }];

      const summary = parseSummaryResponse(content);
      expect(summary).toBe(
        '확률과 통계는 불확실성을 수학적으로 모델링하고 데이터를 분석하는 도구입니다.'
      );
    });

    it('빈 응답(content 블록 없음)인 경우 QuizParseError를 throw해야 함', () => {
      const content: Array<{ type: string; text?: string }> = [];
      expect(() => parseSummaryResponse(content)).toThrow(QuizParseError);
      expect(() => parseSummaryResponse(content)).toThrow(/text 블록이 없습니다/);
    });

    it('text 필드가 빈 공백 문자열인 경우 QuizParseError를 throw해야 함', () => {
      const content = [{ type: 'text', text: '   ' }];
      expect(() => parseSummaryResponse(content)).toThrow(QuizParseError);
    });
  });

  describe('parseAnalysisResponse (문서 전체 분석 결과 파싱)', () => {
    it('정상 JSON 객체로부터 summary, concepts, relations를 온전하게 파싱해야 함', () => {
      const payload = {
        summary: '이산수학의 기초 명제논리와 집합론을 설명하는 문서입니다.',
        concepts: [
          { name: '명제', category: '논리', description: '참 거짓을 판별할 수 있는 문장' },
          { name: '진리표', category: '논리', description: '논리 연산의 결과를 표로 정리한 것' },
        ],
        relations: [
          { from: '명제', to: '진리표', relation_type: 'prerequisite', weight: 0.9 },
        ],
      };
      const content = [{ type: 'text', text: JSON.stringify(payload) }];

      const result = parseAnalysisResponse(content);
      expect(result.summary).toBe(payload.summary);
      expect(result.concepts).toHaveLength(2);
      expect(result.concepts[0].name).toBe('명제');
      expect(result.relations).toHaveLength(1);
      expect(result.relations[0].from).toBe('명제');
      expect(result.relations[0].to).toBe('진리표');
    });

    it('코드펜스로 감싸진 분석 결과도 안전하게 파싱해야 함', () => {
      const payload = {
        summary: '행렬과 벡터의 연산을 다룹니다.',
        concepts: [{ name: '행렬', category: '선형대수', description: '수의 직사각형 배열' }],
        relations: [],
      };
      const content = [{ type: 'text', text: `\`\`\`json\n${JSON.stringify(payload)}\n\`\`\`` }];

      const result = parseAnalysisResponse(content);
      expect(result.summary).toBe(payload.summary);
      expect(result.concepts).toHaveLength(1);
      expect(result.concepts[0].name).toBe('행렬');
    });

    it('JSON 형식이 깨진 경우 QuizParseError를 throw해야 함', () => {
      const content = [{ type: 'text', text: '{"summary": "잘린 JSON...' }];
      expect(() => parseAnalysisResponse(content)).toThrow(QuizParseError);
      expect(() => parseAnalysisResponse(content)).toThrow(/JSON 파싱 실패/);
    });
  });
});
