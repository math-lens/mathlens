// __tests__/unit/formatFileSize.test.ts
import { formatFileSize } from '@/lib/libraryUtils';

describe('formatFileSize', () => {
  it('returns "-" for null', () => {
    expect(formatFileSize(null)).toBe('-');
  });

  it('returns "-" for undefined', () => {
    expect(formatFileSize(undefined)).toBe('-');
  });

  it('returns "-" for 0', () => {
    expect(formatFileSize(0)).toBe('-');
  });

  it('returns "-" for negative values', () => {
    expect(formatFileSize(-1)).toBe('-');
  });

  it('returns byte string for values below 1024 (boundary: 1023)', () => {
    expect(formatFileSize(1023)).toBe('1023 B');
  });

  it('returns "1.0 KB" for exactly 1024 bytes', () => {
    expect(formatFileSize(1024)).toBe('1.0 KB');
  });

  it('returns KB string for values below 1 MB (boundary: 1048575)', () => {
    // 1048575 bytes = 1024 * 1024 - 1 = 1023.9990... KB => "1024.0 KB"
    expect(formatFileSize(1048575)).toBe('1024.0 KB');
  });

  it('returns "1.0 MB" for exactly 1 MB (1048576 bytes)', () => {
    expect(formatFileSize(1048576)).toBe('1.0 MB');
  });

  it('returns formatted KB with one decimal place', () => {
    // 12300 bytes => 12300 / 1024 = 12.011... => "12.0 KB"
    expect(formatFileSize(12300)).toBe('12.0 KB');
    // 12596 bytes => 12596 / 1024 = 12.300... => "12.3 KB"
    expect(formatFileSize(12596)).toBe('12.3 KB');
  });

  it('returns formatted MB with one decimal place', () => {
    // 1258291 bytes => 1258291 / 1048576 = 1.199... => "1.2 MB"
    expect(formatFileSize(1258291)).toBe('1.2 MB');
  });

  it('returns byte string for 1 byte', () => {
    expect(formatFileSize(1)).toBe('1 B');
  });

  it('returns byte string for 512 bytes', () => {
    expect(formatFileSize(512)).toBe('512 B');
  });
});
