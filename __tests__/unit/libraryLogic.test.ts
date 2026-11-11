import {
  resolveLibraryViewState,
  filterLibraryDocs,
  LibraryViewState,
} from '@/lib/libraryUtils';

describe('Library Logic Unit Tests', () => {
  describe('resolveLibraryViewState', () => {
    it('loading이 true이면 error나 docs 상태와 무관하게 "loading"을 반환한다', () => {
      expect(
        resolveLibraryViewState({ loading: true, error: null, docs: [] })
      ).toBe<LibraryViewState>('loading');

      expect(
        resolveLibraryViewState({
          loading: true,
          error: '에러 발생',
          docs: [{ id: '1', title: '문서1' }],
        })
      ).toBe<LibraryViewState>('loading');
    });

    it('loading이 false이고 error가 존재하면 "error"를 반환한다 (샘플이나 빈 화면 노출 방지)', () => {
      expect(
        resolveLibraryViewState({
          loading: false,
          error: '목록을 불러오지 못했습니다. 다시 시도',
          docs: [],
        })
      ).toBe<LibraryViewState>('error');

      expect(
        resolveLibraryViewState({
          loading: false,
          error: '네트워크 장애',
          docs: [{ id: '1', title: '문서1' }],
        })
      ).toBe<LibraryViewState>('error');
    });

    it('loading이 false이고 error가 없으며 문서가 0개이면 "empty"를 반환한다', () => {
      expect(
        resolveLibraryViewState({
          loading: false,
          error: null,
          docs: [],
        })
      ).toBe<LibraryViewState>('empty');
    });

    it('loading이 false이고 error가 없으며 문서가 1개 이상이면 "success"를 반환한다', () => {
      expect(
        resolveLibraryViewState({
          loading: false,
          error: null,
          docs: [{ id: '1', title: '미적분학.pdf' }],
        })
      ).toBe<LibraryViewState>('success');
    });
  });

  describe('filterLibraryDocs', () => {
    const sampleDocs = [
      { id: '1', title: '미적분학 기본정리.pdf' },
      { id: '2', title: '선형대수와 벡터공간.pdf' },
      { id: '3', title: 'Calculus Advanced.pdf' },
    ];

    it('검색어가 비어있거나 공백이면 전체 목록을 반환한다', () => {
      expect(filterLibraryDocs(sampleDocs, '')).toEqual(sampleDocs);
      expect(filterLibraryDocs(sampleDocs, '   ')).toEqual(sampleDocs);
    });

    it('대소문자 구분 없이 검색어와 일치하는 문서를 필터링한다', () => {
      const result = filterLibraryDocs(sampleDocs, 'calculus');
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('3');

      const resultKorean = filterLibraryDocs(sampleDocs, '벡터');
      expect(resultKorean).toHaveLength(1);
      expect(resultKorean[0].id).toBe('2');
    });

    it('일치하는 결과가 없으면 빈 배열을 반환한다', () => {
      expect(filterLibraryDocs(sampleDocs, '존재하지않는키워드')).toEqual([]);
    });
  });
});
