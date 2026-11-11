import {
  mergeActivities,
  formatRelativeTime,
  getActivityIcon,
  getQuizAction,
  ActivityItem,
} from '@/lib/activityUtils';

describe('Activity Logic Unit Tests', () => {
  describe('mergeActivities', () => {
    it('빈 목록들이 주어지면 빈 배열을 반환한다', () => {
      expect(mergeActivities([])).toEqual([]);
      expect(mergeActivities([[], [], []])).toEqual([]);
    });

    it('여러 출처의 활동을 합치고 created_at 최신순으로 정렬한다', () => {
      const docActivities: ActivityItem[] = [
        {
          type: 'document',
          action: '분석 완료',
          title: '문서1.pdf',
          created_at: '2026-11-10T10:00:00Z',
          link: '/analysis?id=1',
        },
      ];

      const searchActivities: ActivityItem[] = [
        {
          type: 'search',
          action: '검색',
          title: '선형대수',
          created_at: '2026-11-11T09:00:00Z',
          link: '/search?q=%EC%84%A0%ED%98%95%EB%8C%80%EC%88%98',
        },
      ];

      const quizActivities: ActivityItem[] = [
        {
          type: 'quiz',
          action: '개념 정복',
          title: '행렬식',
          created_at: '2026-11-10T15:00:00Z',
          link: '/analysis?id=1',
        },
      ];

      const merged = mergeActivities([docActivities, searchActivities, quizActivities]);

      expect(merged).toHaveLength(3);
      // 최신순: search (11일 09시) -> quiz (10일 15시) -> doc (10일 10시)
      expect(merged[0].title).toBe('선형대수');
      expect(merged[1].title).toBe('행렬식');
      expect(merged[2].title).toBe('문서1.pdf');
    });

    it('기본 상한 10건으로 자른다', () => {
      const manyActivities: ActivityItem[] = Array.from({ length: 15 }, (_, i) => ({
        type: 'search',
        action: '검색',
        title: `검색어 ${i}`,
        created_at: new Date(2026, 10, i + 1).toISOString(),
        link: `/search?q=${i}`,
      }));

      const merged = mergeActivities([manyActivities]);
      expect(merged).toHaveLength(10);
      // 가장 최근 날짜 (i=14 -> 11월 15일)가 맨 앞에 와야 함
      expect(merged[0].title).toBe('검색어 14');
    });

    it('커스텀 상한(limit)을 지정할 수 있다', () => {
      const activities: ActivityItem[] = Array.from({ length: 5 }, (_, i) => ({
        type: 'document',
        action: '문서 업로드',
        title: `문서 ${i}`,
        created_at: new Date(2026, 10, i + 1).toISOString(),
      }));

      const merged = mergeActivities([activities], 3);
      expect(merged).toHaveLength(3);
    });

    it('null/undefined가 포함되어 있어도 오류 없이 처리한다', () => {
      const valid: ActivityItem[] = [
        {
          type: 'bookmark',
          action: '즐겨찾기 추가',
          title: '북마크 문서',
          created_at: '2026-11-10T12:00:00Z',
        },
      ];
      const merged = mergeActivities([null, valid, undefined]);
      expect(merged).toHaveLength(1);
      expect(merged[0].title).toBe('북마크 문서');
    });
  });

  describe('formatRelativeTime', () => {
    const baseNow = new Date('2026-11-11T12:00:00Z');

    it('1분 미만은 "방금 전"으로 표시한다', () => {
      const date = new Date('2026-11-11T11:59:30Z');
      expect(formatRelativeTime(date, baseNow)).toBe('방금 전');
    });

    it('미래 시각(시계 오차)도 "방금 전"으로 표시한다', () => {
      const futureDate = new Date('2026-11-11T12:01:00Z');
      expect(formatRelativeTime(futureDate, baseNow)).toBe('방금 전');
    });

    it('60분 미만은 "n분 전"으로 표시한다', () => {
      const date = new Date('2026-11-11T11:45:00Z'); // 15분 전
      expect(formatRelativeTime(date, baseNow)).toBe('15분 전');
    });

    it('24시간 미만은 "n시간 전"으로 표시한다', () => {
      const date = new Date('2026-11-11T07:00:00Z'); // 5시간 전
      expect(formatRelativeTime(date, baseNow)).toBe('5시간 전');
    });

    it('24시간 이상은 "YYYY.MM.DD" 형태로 표시한다', () => {
      const date = new Date('2026-11-08T12:00:00Z');
      const formatted = formatRelativeTime(date, baseNow);
      expect(formatted).toMatch(/^\d{4}\.\d{2}\.\d{2}$/);
    });

    it('유효하지 않은 날짜는 "-"를 반환한다', () => {
      expect(formatRelativeTime('invalid-date', baseNow)).toBe('-');
    });
  });

  describe('getActivityIcon', () => {
    it('각 액션과 종류에 대응하는 적절한 아이콘을 반환한다', () => {
      expect(getActivityIcon('분석 완료')).toBe('✅');
      expect(getActivityIcon('분석 실패')).toBe('❌');
      expect(getActivityIcon('문서 업로드')).toBe('📤');
      expect(getActivityIcon('즐겨찾기 추가')).toBe('⭐');
      expect(getActivityIcon('검색')).toBe('🔍');
      expect(getActivityIcon('개념 정복')).toBe('🎓');
      expect(getActivityIcon('퀴즈 제출')).toBe('📝');
      expect(getActivityIcon('질문 작성')).toBe('❓');
      expect(getActivityIcon('답변 작성')).toBe('💬');
      expect(getActivityIcon('알수없는활동')).toBe('📌');
    });
  });

  describe('getQuizAction - 퀴즈 통과 규칙 및 경계값 테스트', () => {
    // 퀴즈 문제 수는 QUIZ_QUESTION_COUNT = 3
    // 통과 기준은 PASS_THRESHOLD = 2 (정답 개수 기준)

    it('경계값 미만 1/3 (score=1): 기준 미달이므로 "퀴즈 제출"로 판정한다', () => {
      expect(getQuizAction(1)).toBe('퀴즈 제출');
    });

    it('경계값 2/3 (score=2): PASS_THRESHOLD(2) 이상이므로 "개념 정복"으로 판정한다', () => {
      expect(getQuizAction(2)).toBe('개념 정복');
    });

    it('만점 3/3 (score=3): PASS_THRESHOLD(2) 이상이므로 "개념 정복"으로 판정한다', () => {
      expect(getQuizAction(3)).toBe('개념 정복');
    });

    it('0/3 (score=0): "퀴즈 제출"로 판정한다', () => {
      expect(getQuizAction(0)).toBe('퀴즈 제출');
    });
  });
});
