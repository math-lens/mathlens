import { PASS_THRESHOLD } from './quizConstants';

export interface ActivityItem {
  type: string;
  action: string;
  title: string;
  created_at: string | Date;
  link?: string | null;
}

/**
 * 퀴즈 정답 수(score)에 따라 '개념 정복' 또는 '퀴즈 제출' 액션을 반환한다.
 * quiz_attempts의 score는 정답 개수(0~3)이며, PASS_THRESHOLD(2) 이상 시 정복이다.
 */
export function getQuizAction(score: number): '개념 정복' | '퀴즈 제출' {
  return score >= PASS_THRESHOLD ? '개념 정복' : '퀴즈 제출';
}

/**
 * 여러 활동 목록을 합치고, created_at 내림차순(최신순)으로 정렬한 뒤, 상한(기본 10건)으로 자른다.
 */
export function mergeActivities(
  sources: (ActivityItem[] | undefined | null)[],
  limit = 10
): ActivityItem[] {
  const flattened: ActivityItem[] = [];

  for (const list of sources) {
    if (Array.isArray(list)) {
      for (const item of list) {
        if (item && item.created_at) {
          flattened.push(item);
        }
      }
    }
  }

  flattened.sort((a, b) => {
    const timeA = new Date(a.created_at).getTime();
    const timeB = new Date(b.created_at).getTime();
    return timeB - timeA;
  });

  return flattened.slice(0, limit);
}

/**
 * 활동 일시를 "방금 전 / n분 전 / n시간 전 / YYYY.MM.DD" 형태로 변환한다.
 */
export function formatRelativeTime(
  dateInput: string | Date,
  now: Date = new Date()
): string {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '-';

  const diffMs = now.getTime() - d.getTime();
  if (diffMs < 0) return '방금 전';

  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return '방금 전';

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}분 전`;

  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}시간 전`;

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}.${month}.${day}`;
}

/**
 * 활동 유형/액션에 맞는 아이콘 반환
 */
export function getActivityIcon(actionOrType: string): string {
  switch (actionOrType) {
    case '분석 완료':
    case 'document_done':
      return '✅';
    case '분석 실패':
    case 'document_failed':
      return '❌';
    case '문서 업로드':
    case '업로드':
    case 'document_upload':
      return '📤';
    case '즐겨찾기':
    case '즐겨찾기 추가':
    case 'bookmark':
      return '⭐';
    case '검색':
    case '개념 검색':
    case 'search':
      return '🔍';
    case '개념 정복':
    case 'mastery':
      return '🎓';
    case '퀴즈 제출':
    case '퀴즈':
    case 'quiz':
      return '📝';
    case '질문 작성':
    case 'question':
      return '❓';
    case '답변 작성':
    case 'answer':
      return '💬';
    default:
      return '📌';
  }
}
