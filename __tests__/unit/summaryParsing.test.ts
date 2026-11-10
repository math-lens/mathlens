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

    it('summary가 문자열 배열인 경우 줄바꿈(\\n)으로 연결하여 하나의 문자열로 반환해야 함', () => {
      const payload = {
        summary: ['이산수학은 이산적인 대상을 다룹니다.', '그래프와 명제논리가 중요합니다.'],
        concepts: [{ name: '그래프', category: '이산수학', description: '정점과 간선의 집합' }],
        relations: [],
      };
      const content = [{ type: 'text', text: JSON.stringify(payload) }];

      const result = parseAnalysisResponse(content);
      expect(result.summary).toBe('이산수학은 이산적인 대상을 다룹니다.\n그래프와 명제논리가 중요합니다.');
    });

    it('thinking 블록이 포함되어 있어도 text 블록만 찾아 정상 파싱해야 함', () => {
      const payload = {
        summary: '생각 블록 무시 테스트',
        concepts: [{ name: '극한', category: '미적분', description: '함수의 수렴' }],
        relations: [],
      };
      const content = [
        { type: 'thinking', text: '이 문서는 미적분학의 극한에 대해 논의하고 있습니다...' },
        { type: 'text', text: JSON.stringify(payload) },
      ];

      const result = parseAnalysisResponse(content);
      expect(result.summary).toBe('생각 블록 무시 테스트');
      expect(result.concepts).toHaveLength(1);
      expect(result.concepts[0].name).toBe('극한');
    });

    it('개념 이름 기준 중복을 제거해야 함', () => {
      const payload = {
        summary: '중복 제거 테스트',
        concepts: [
          { name: '행렬', category: '선형대수', description: '첫번째 정의' },
          { name: '행렬', category: '선형대수', description: '두번째 정의 (중복)' },
          { name: '벡터', category: '선형대수', description: '벡터' },
        ],
        relations: [],
      };
      const content = [{ type: 'text', text: JSON.stringify(payload) }];

      const result = parseAnalysisResponse(content);
      expect(result.concepts).toHaveLength(2);
      expect(result.concepts.map((c) => c.name)).toEqual(['행렬', '벡터']);
      expect(result.concepts[0].description).toBe('첫번째 정의');
    });

    it('개념 name이 빈 문자열이거나 20자를 초과하면 20자로 잘라내어 저장해야 함 (빈 문자열은 버림)', () => {
      const longName = 'A'.repeat(25); // 25자 → 20자로 잘림
      const payload = {
        summary: '이름 유효성 테스트',
        concepts: [
          { name: '', category: '수학', description: '이름이 빈 개념' },
          { name: '   ', category: '수학', description: '공백 이름 개념' },
          { name: longName, category: '수학', description: '25자 이름 → 20자로 잘림' },
          { name: '유효한 개념', category: '수학', description: '정상 개념' },
        ],
        relations: [],
      };
      const content = [{ type: 'text', text: JSON.stringify(payload) }];

      const result = parseAnalysisResponse(content);
      expect(result.concepts).toHaveLength(2);
      expect(result.concepts[0].name).toBe('A'.repeat(20)); // 잘라낸 결과
      expect(result.concepts[1].name).toBe('유효한 개념');
    });

    it('개념 description이 60자를 초과하면 60자로 잘라내어 저장해야 함', () => {
      const longDesc = 'D'.repeat(80); // 80자 → 60자로 잘림
      const payload = {
        summary: '설명 유효성 테스트',
        concepts: [
          { name: '초과설명개념', category: '수학', description: longDesc },
          { name: '정상설명개념', category: '수학', description: '60자 이하의 정상 설명' },
        ],
        relations: [],
      };
      const content = [{ type: 'text', text: JSON.stringify(payload) }];

      const result = parseAnalysisResponse(content);
      expect(result.concepts).toHaveLength(2);
      expect(result.concepts[0].description).toBe('D'.repeat(60)); // 잘라낸 결과
      expect(result.concepts[0].name).toBe('초과설명개념');
      expect(result.concepts[1].name).toBe('정상설명개념');
    });

    it('개념이 15개를 초과하면 상위 15개까지만 자르고 유지해야 함', () => {
      const conceptsList = Array.from({ length: 20 }, (_, i) => ({
        name: `개념${i + 1}`,
        category: '수학',
        description: `설명${i + 1}`,
      }));
      const payload = {
        summary: '15개 제한 테스트',
        concepts: conceptsList,
        relations: [],
      };
      const content = [{ type: 'text', text: JSON.stringify(payload) }];

      const result = parseAnalysisResponse(content);
      expect(result.concepts).toHaveLength(15);
      expect(result.concepts[0].name).toBe('개념1');
      expect(result.concepts[14].name).toBe('개념15');
    });

    it('from 또는 to가 유효한 개념 목록에 없거나 자기 루프(from === to)인 관계는 버려야 함', () => {
      const payload = {
        summary: '관계 필터링 테스트',
        concepts: [
          { name: '미분', category: '미적분', description: '미분 정의' },
          { name: '적분', category: '미적분', description: '적분 정의' },
        ],
        relations: [
          { from: '미분', to: '적분', relation_type: 'related', weight: 0.9 },
          { from: '미분', to: '미분', relation_type: 'prerequisite', weight: 0.5 }, // 자기 루프
          { from: '미분', to: '존재하지않는개념', relation_type: 'related', weight: 0.5 }, // to 부존재
          { from: '유령개념', to: '적분', relation_type: 'related', weight: 0.5 }, // from 부존재
        ],
      };
      const content = [{ type: 'text', text: JSON.stringify(payload) }];

      const result = parseAnalysisResponse(content);
      expect(result.relations).toHaveLength(1);
      expect(result.relations[0].from).toBe('미분');
      expect(result.relations[0].to).toBe('적분');
    });

    it('relation의 weight가 0 미만이거나 1 초과이면 0~1 범위로 clamp되어야 함', () => {
      const payload = {
        summary: '가중치 정규화 테스트',
        concepts: [
          { name: 'A', category: '수학', description: 'A설명' },
          { name: 'B', category: '수학', description: 'B설명' },
          { name: 'C', category: '수학', description: 'C설명' },
        ],
        relations: [
          { from: 'A', to: 'B', relation_type: 'related', weight: -0.5 },
          { from: 'B', to: 'C', relation_type: 'prerequisite', weight: 1.5 },
        ],
      };
      const content = [{ type: 'text', text: JSON.stringify(payload) }];

      const result = parseAnalysisResponse(content);
      expect(result.relations).toHaveLength(2);
      expect(result.relations[0].weight).toBe(0);
      expect(result.relations[1].weight).toBe(1);
    });
  });
});
