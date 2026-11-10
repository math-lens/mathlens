// __tests__/unit/userValidation.test.ts
import { validateNickname, validatePasswordChange } from '@/lib/userUtils';

// ─────────────────────────── validateNickname ───────────────────────────

describe('validateNickname', () => {
  test('정상: 한글 닉네임', () => {
    const result = validateNickname('홍길동');
    expect(result.valid).toBe(true);
    expect(result.trimmed).toBe('홍길동');
    expect(result.error).toBeUndefined();
  });

  test('정상: 최대 20자', () => {
    const twentyChars = '가'.repeat(20);
    const result = validateNickname(twentyChars);
    expect(result.valid).toBe(true);
    expect(result.trimmed).toBe(twentyChars);
  });

  test('정상: 1자 (최소)', () => {
    const result = validateNickname('A');
    expect(result.valid).toBe(true);
    expect(result.trimmed).toBe('A');
  });

  test('정상: 앞뒤 공백 trim 후 유효', () => {
    const result = validateNickname('  테스트  ');
    expect(result.valid).toBe(true);
    expect(result.trimmed).toBe('테스트');
  });

  test('실패: 빈 문자열', () => {
    const result = validateNickname('');
    expect(result.valid).toBe(false);
    expect(result.error).toBeTruthy();
  });

  test('실패: 공백만 있는 문자열', () => {
    const result = validateNickname('   ');
    expect(result.valid).toBe(false);
    expect(result.error).toBeTruthy();
  });

  test('실패: 21자 이상', () => {
    const result = validateNickname('가'.repeat(21));
    expect(result.valid).toBe(false);
    expect(result.error).toBeTruthy();
  });

  test('실패: 문자열이 아닌 타입 (숫자)', () => {
    const result = validateNickname(123);
    expect(result.valid).toBe(false);
    expect(result.error).toBeTruthy();
  });

  test('실패: null', () => {
    const result = validateNickname(null);
    expect(result.valid).toBe(false);
    expect(result.error).toBeTruthy();
  });
});

// ─────────────────────── validatePasswordChange ─────────────────────────

describe('validatePasswordChange', () => {
  test('정상: 올바른 비밀번호 변경', () => {
    const result = validatePasswordChange('oldPass123', 'newPass456', 'newPass456');
    expect(result.valid).toBe(true);
    expect(result.error).toBeUndefined();
  });

  test('실패: 현재 비밀번호 빈 값', () => {
    const result = validatePasswordChange('', 'newPass456', 'newPass456');
    expect(result.valid).toBe(false);
    expect(result.error).toBeTruthy();
  });

  test('실패: 새 비밀번호 빈 값', () => {
    const result = validatePasswordChange('oldPass123', '', '');
    expect(result.valid).toBe(false);
    expect(result.error).toBeTruthy();
  });

  test('실패: 새 비밀번호 7자 (8자 미만)', () => {
    const result = validatePasswordChange('oldPass123', 'short7!', 'short7!');
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/8자/);
  });

  test('정상: 새 비밀번호 정확히 8자', () => {
    const result = validatePasswordChange('oldPass123', 'exactly8', 'exactly8');
    expect(result.valid).toBe(true);
  });

  test('실패: 현재 비밀번호와 새 비밀번호 동일', () => {
    const result = validatePasswordChange('samePass123', 'samePass123', 'samePass123');
    expect(result.valid).toBe(false);
    expect(result.error).toBeTruthy();
  });

  test('실패: 새 비밀번호와 확인 비밀번호 불일치', () => {
    const result = validatePasswordChange('oldPass123', 'newPass456', 'differentPass789');
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/일치/);
  });
});
