import {
  resolveUploadRecentViewState,
  formatUploadDate,
  getUploadStatusBadge,
  UploadRecentViewState,
} from '@/lib/uploadUtils';

describe('Upload Logic Unit Tests', () => {
  describe('resolveUploadRecentViewState', () => {
    it('loading이 true이면 error나 docs 상태와 무관하게 "loading"을 반환한다', () => {
      expect(
        resolveUploadRecentViewState({ loading: true, error: null, docs: [] })
      ).toBe<UploadRecentViewState>('loading');

      expect(
        resolveUploadRecentViewState({
          loading: true,
          error: '에러 발생',
          docs: [{ id: '1', title: '문서1' }],
        })
      ).toBe<UploadRecentViewState>('loading');
    });

    it('loading이 false이고 error가 존재하면 "error"를 반환한다', () => {
      expect(
        resolveUploadRecentViewState({
          loading: false,
          error: '최근 업로드 목록을 불러오지 못했습니다.',
          docs: [],
        })
      ).toBe<UploadRecentViewState>('error');

      expect(
        resolveUploadRecentViewState({
          loading: false,
          error: '네트워크 연결 오류',
          docs: [{ id: '1', title: '문서1' }],
        })
      ).toBe<UploadRecentViewState>('error');
    });

    it('loading이 false이고 error가 없으며 문서가 0개이면 "empty"를 반환한다', () => {
      expect(
        resolveUploadRecentViewState({
          loading: false,
          error: null,
          docs: [],
        })
      ).toBe<UploadRecentViewState>('empty');
    });

    it('loading이 false이고 error가 없으며 문서가 1개 이상이면 "success"를 반환한다', () => {
      expect(
        resolveUploadRecentViewState({
          loading: false,
          error: null,
          docs: [{ id: 1, title: '문서1.pdf' }],
        })
      ).toBe<UploadRecentViewState>('success');
    });
  });

  describe('formatUploadDate', () => {
    it('null, undefined, 빈 문자열이면 "-"를 반환한다', () => {
      expect(formatUploadDate(null)).toBe('-');
      expect(formatUploadDate(undefined)).toBe('-');
      expect(formatUploadDate('')).toBe('-');
    });

    it('유효하지 않은 날짜 문자열이면 "-"를 반환한다', () => {
      expect(formatUploadDate('invalid-date')).toBe('-');
    });

    it('유효한 날짜 문자열이면 한국어 날짜 형식으로 반환한다', () => {
      const iso = '2026-11-13T04:22:15.000Z';
      const expected = new Date(iso).toLocaleDateString('ko-KR');
      expect(formatUploadDate(iso)).toBe(expected);
    });
  });

  describe('getUploadStatusBadge', () => {
    it('"done" 상태에 대해 "분석 완료" 배지를 반환한다', () => {
      expect(getUploadStatusBadge('done')).toEqual({
        label: '분석 완료',
        color: '#0F6E56',
        bg: '#E1F5EE',
      });
    });

    it('"analyzing" 상태에 대해 "분석 중" 배지를 반환한다', () => {
      expect(getUploadStatusBadge('analyzing')).toEqual({
        label: '분석 중',
        color: '#BA7517',
        bg: '#FAEEDA',
      });
    });

    it('"failed" 상태에 대해 "실패" 배지를 반환한다', () => {
      expect(getUploadStatusBadge('failed')).toEqual({
        label: '실패',
        color: '#993C1D',
        bg: '#FAECE7',
      });
    });

    it('"pending", "uploaded", null, undefined, 기타 미정의 상태에 대해 "대기 중" 배지를 반환한다', () => {
      const pendingBadge = {
        label: '대기 중',
        color: '#888888',
        bg: '#F1EFE8',
      };
      expect(getUploadStatusBadge('pending')).toEqual(pendingBadge);
      expect(getUploadStatusBadge('uploaded')).toEqual(pendingBadge);
      expect(getUploadStatusBadge(null)).toEqual(pendingBadge);
      expect(getUploadStatusBadge(undefined)).toEqual(pendingBadge);
      expect(getUploadStatusBadge('unknown_status')).toEqual(pendingBadge);
    });
  });
});
