export type UploadRecentViewState = 'loading' | 'error' | 'empty' | 'success';

export interface UploadRecentStateInput {
  loading: boolean;
  error: string | null;
  docs: unknown[];
}

export interface RecentDocItem {
  id: string | number;
  title: string;
  file_size?: number | null;
  uploaded_at?: string | null;
  status?: string | null;
}

export interface StatusBadgeInfo {
  label: string;
  color: string;
  bg: string;
}

/**
 * 최근 업로드 섹션의 뷰 상태(로딩, 오류, 빈 화면, 정상 목록)를 판별하는 순수 함수
 */
export function resolveUploadRecentViewState(input: UploadRecentStateInput): UploadRecentViewState {
  if (input.loading) return 'loading';
  if (input.error) return 'error';
  if (!input.docs || input.docs.length === 0) return 'empty';
  return 'success';
}

/**
 * 문서 업로드 일시를 한국어 날짜 형식으로 포맷팅하는 순수 함수
 */
export function formatUploadDate(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('ko-KR');
}

/**
 * 문서 처리 상태에 따른 배지 정보(텍스트, 텍스트 색상, 배경 색상)를 반환하는 순수 함수
 */
export function getUploadStatusBadge(status?: string | null): StatusBadgeInfo {
  switch (status) {
    case 'done':
      return { label: '분석 완료', color: '#0F6E56', bg: '#E1F5EE' };
    case 'analyzing':
      return { label: '분석 중', color: '#BA7517', bg: '#FAEEDA' };
    case 'failed':
      return { label: '실패', color: '#993C1D', bg: '#FAECE7' };
    case 'pending':
    case 'uploaded':
    default:
      return { label: '대기 중', color: '#888888', bg: '#F1EFE8' };
  }
}
