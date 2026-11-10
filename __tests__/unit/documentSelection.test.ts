// __tests__/unit/documentSelection.test.ts
import { selectDefaultDoneDocument, hasInProgressDocuments, DocumentSummaryItem } from '@/lib/documentUtils';

describe('selectDefaultDoneDocument - 최근 done 문서 선택 순수 함수 단위 테스트', () => {
  it('문서 목록이 비어 있으면 null을 반환해야 함', () => {
    expect(selectDefaultDoneDocument([])).toBeNull();
    expect(selectDefaultDoneDocument([] as DocumentSummaryItem[])).toBeNull();
  });

  it('done 상태의 문서가 없으면 null을 반환해야 함 (pending, analyzing, failed만 있는 경우)', () => {
    const docs: DocumentSummaryItem[] = [
      { id: 1, status: 'pending', created_at: '2026-11-01T10:00:00Z' },
      { id: 2, status: 'analyzing', created_at: '2026-11-02T10:00:00Z' },
      { id: 3, status: 'failed', created_at: '2026-11-03T10:00:00Z' },
    ];
    expect(selectDefaultDoneDocument(docs)).toBeNull();
  });

  it('done 문서들 중 created_at/uploaded_at이 가장 최근인 문서를 선택해야 함', () => {
    const docs: DocumentSummaryItem[] = [
      { id: 10, status: 'done', created_at: '2026-11-01T09:00:00Z' },
      { id: 20, status: 'done', created_at: '2026-11-05T12:00:00Z' }, // 가장 최신
      { id: 30, status: 'done', created_at: '2026-11-03T15:00:00Z' },
    ];
    const selected = selectDefaultDoneDocument(docs);
    expect(selected?.id).toBe(20);
  });

  it('uploaded_at 필드를 사용한 경우에도 최신순으로 올바르게 정렬하여 선택해야 함', () => {
    const docs: DocumentSummaryItem[] = [
      { id: 'a', status: 'done', uploaded_at: '2026-10-10T10:00:00Z' },
      { id: 'b', status: 'done', uploaded_at: '2026-10-25T10:00:00Z' }, // 최신
      { id: 'c', status: 'done', uploaded_at: '2026-10-15T10:00:00Z' },
    ];
    const selected = selectDefaultDoneDocument(docs);
    expect(selected?.id).toBe('b');
  });

  it('마지막 본 문서 id(lastViewedId)가 존재하고 done 상태이면 최신 문서보다 우선 선택해야 함', () => {
    const docs: DocumentSummaryItem[] = [
      { id: 101, status: 'done', created_at: '2026-11-01T10:00:00Z' }, // 마지막 본 문서
      { id: 102, status: 'done', created_at: '2026-11-08T10:00:00Z' }, // 더 최신 문서
    ];
    const selected = selectDefaultDoneDocument(docs, 101);
    expect(selected?.id).toBe(101);
  });

  it('lastViewedId가 문자열 또는 숫자 형태로 전달되어도 일치하는 문서를 찾아야 함', () => {
    const docs: DocumentSummaryItem[] = [
      { id: 50, status: 'done', created_at: '2026-11-01T10:00:00Z' },
      { id: 60, status: 'done', created_at: '2026-11-02T10:00:00Z' },
    ];
    const selected = selectDefaultDoneDocument(docs, '50');
    expect(selected?.id).toBe(50);
  });

  it('lastViewedId의 문서가 failed나 analyzing 상태이면 무시하고 가장 최근 done 문서를 선택해야 함', () => {
    const docs: DocumentSummaryItem[] = [
      { id: 201, status: 'failed', created_at: '2026-11-05T10:00:00Z' }, // lastViewedId이지만 failed
      { id: 202, status: 'done', created_at: '2026-11-01T10:00:00Z' }, // 가장 최근 done
    ];
    const selected = selectDefaultDoneDocument(docs, 201);
    expect(selected?.id).toBe(202);
  });

  it('lastViewedId의 문서가 목록에 없으면 가장 최근 done 문서를 선택해야 함', () => {
    const docs: DocumentSummaryItem[] = [
      { id: 301, status: 'done', created_at: '2026-11-02T10:00:00Z' },
      { id: 302, status: 'done', created_at: '2026-11-06T10:00:00Z' }, // 최신
    ];
    const selected = selectDefaultDoneDocument(docs, 9999);
    expect(selected?.id).toBe(302);
  });
});

describe('hasInProgressDocuments - 분석 중/대기 중 문서 판별 단위 테스트', () => {
  it('analyzing 문서가 있으면 true를 반환해야 함', () => {
    const docs: DocumentSummaryItem[] = [
      { id: 1, status: 'failed' },
      { id: 2, status: 'analyzing' },
    ];
    expect(hasInProgressDocuments(docs)).toBe(true);
  });

  it('pending 문서가 있으면 true를 반환해야 함', () => {
    const docs: DocumentSummaryItem[] = [
      { id: 1, status: 'pending' },
    ];
    expect(hasInProgressDocuments(docs)).toBe(true);
  });

  it('done 또는 failed만 있거나 목록이 비어 있으면 false를 반환해야 함', () => {
    expect(hasInProgressDocuments([])).toBe(false);
    expect(hasInProgressDocuments([{ id: 1, status: 'done' }, { id: 2, status: 'failed' }])).toBe(false);
  });
});
