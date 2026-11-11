// __tests__/unit/userValidation.test.ts
import { validateNickname, validatePasswordChange, getAvatarInitial } from '@/lib/userUtils';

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

// ─────────────────────────── getAvatarInitial ───────────────────────────

describe('getAvatarInitial - 첫 글자 추출 순수 함수', () => {
  test('한글: 첫 글자를 정확히 반환', () => {
    expect(getAvatarInitial('홍길동')).toBe('홍');
    expect(getAvatarInitial('김철수')).toBe('김');
    expect(getAvatarInitial('수학자')).toBe('수');
  });

  test('영문: 첫 글자를 대문자로 변환하여 반환', () => {
    expect(getAvatarInitial('alice')).toBe('A');
    expect(getAvatarInitial('Bob')).toBe('B');
    expect(getAvatarInitial('mathLens')).toBe('M');
  });

  test('이모지: 서로게이트 페어가 깨지지 않고 온전한 첫 이모지 문자 반환', () => {
    expect(getAvatarInitial('🚀로켓')).toBe('🚀');
    expect(getAvatarInitial('🎉축하')).toBe('🎉');
    expect(getAvatarInitial('✨Math')).toBe('✨');
    expect(getAvatarInitial('😀smile')).toBe('😀');
  });

  test('앞뒤 공백: 공백을 trim한 후 첫 글자 반환', () => {
    expect(getAvatarInitial('   홍길동   ')).toBe('홍');
    expect(getAvatarInitial('  alice  ')).toBe('A');
    expect(getAvatarInitial('   🚀로켓   ')).toBe('🚀');
  });

  test('빈 문자열 및 공백만 있는 경우: 중립 표시(?) 반환', () => {
    expect(getAvatarInitial('')).toBe('?');
    expect(getAvatarInitial('   ')).toBe('?');
  });

  test('null 또는 undefined인 경우: 중립 표시(?) 반환', () => {
    expect(getAvatarInitial(null)).toBe('?');
    expect(getAvatarInitial(undefined)).toBe('?');
  });

  test('커스텀 defaultChar 지정 시 빈 입력에 해당 문자 반환', () => {
    expect(getAvatarInitial('', '')).toBe('');
    expect(getAvatarInitial(null, '-')).toBe('-');
  });
});
