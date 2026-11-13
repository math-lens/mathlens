export type LibraryViewState = 'loading' | 'error' | 'empty' | 'success';

export interface LibraryStateInput {
  loading: boolean;
  error: string | null;
  docs: unknown[];
}

/**
 * 라이브러리의 뷰 상태(로딩, 오류, 빈 화면, 정상 목록)를 판별하는 순수 함수
 */
export function resolveLibraryViewState(input: LibraryStateInput): LibraryViewState {
  if (input.loading) return 'loading';
  if (input.error) return 'error';
  if (!input.docs || input.docs.length === 0) return 'empty';
  return 'success';
}

/**
 * 라이브러리 문서 목록 검색 필터링 순수 함수
 */
export function filterLibraryDocs<T extends { title: string }>(
  docs: T[],
  query: string
): T[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return docs;
  return docs.filter(doc => doc.title.toLowerCase().includes(trimmed));
}

/**
 * Formats a file size in bytes to a human-readable string.
 * - null / undefined / <= 0  => "-"
 * - < 1024                   => "512 B"
 * - < 1024 * 1024            => "12.3 KB"  (1 decimal place)
 * - >= 1024 * 1024           => "1.2 MB"   (1 decimal place)
 */
export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes == null || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
