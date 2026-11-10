// lib/documentUtils.ts
// 문서 목록 처리 및 최적 진입 문서 선택 순수 함수

export interface DocumentSummaryItem {
  id: number | string;
  status: string;
  title?: string;
  uploaded_at?: string | Date;
  created_at?: string | Date;
}

/**
 * 사용자 문서 목록 중에서 진입할 최적의 'done' 문서를 선택한다.
 * 
 * 규칙:
 * 1. status === 'done' 인 문서들만 대상.
 * 2. lastViewedId가 주어졌고, 해당 문서가 목록에 존재하며 status === 'done'이면 최우선 반환.
 * 3. 그 외의 경우 created_at (또는 uploaded_at) 최신순(내림차순)으로 가장 최근 문서를 반환.
 * 4. done 상태인 문서가 없으면 null 반환.
 */
export function selectDefaultDoneDocument<T extends DocumentSummaryItem>(
  documents: T[],
  lastViewedId?: string | number | null
): T | null {
  if (!Array.isArray(documents) || documents.length === 0) return null;

  const doneDocs = documents.filter((d) => d && d.status === 'done');
  if (doneDocs.length === 0) return null;

  // 마지막으로 본 문서가 존재하고 done 상태인지 확인
  if (lastViewedId !== undefined && lastViewedId !== null && String(lastViewedId).trim() !== '') {
    const matched = doneDocs.find((d) => String(d.id) === String(lastViewedId));
    if (matched) return matched;
  }

  // 최신순 정렬 (created_at 또는 uploaded_at 기준 내림차순)
  const sorted = [...doneDocs].sort((a, b) => {
    const timeA = new Date(a.created_at || a.uploaded_at || 0).getTime();
    const timeB = new Date(b.created_at || b.uploaded_at || 0).getTime();
    return timeB - timeA;
  });

  return sorted[0] || null;
}

/**
 * done 문서가 없을 때, analyzing 또는 pending 상태의 문서가 존재하는지 확인한다.
 */
export function hasInProgressDocuments<T extends DocumentSummaryItem>(
  documents: T[]
): boolean {
  if (!Array.isArray(documents) || documents.length === 0) return false;
  return documents.some(
    (d) => d && (d.status === 'analyzing' || d.status === 'pending')
  );
}
