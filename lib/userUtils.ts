// lib/userUtils.ts

/** 닉네임 검증 결과 */
export interface NicknameValidationResult {
  valid: boolean;
  error?: string;
  trimmed: string;
}

/**
 * 닉네임 검증: trim 후 1~20자 허용
 * @param nickname 사용자 입력 닉네임
 */
export function validateNickname(nickname: unknown): NicknameValidationResult {
  if (typeof nickname !== 'string') {
    return { valid: false, error: '닉네임은 문자열이어야 합니다.', trimmed: '' };
  }
  const trimmed = nickname.trim();
  if (trimmed.length === 0) {
    return { valid: false, error: '닉네임을 입력해주세요.', trimmed };
  }
  if (trimmed.length > 20) {
    return { valid: false, error: '닉네임은 20자 이하여야 합니다.', trimmed };
  }
  return { valid: true, trimmed };
}

/**
 * 닉네임에서 아바타로 표시할 첫 글자를 추출한다.
 * 한글, 영문, 이모지(서로게이트 페어 등)가 깨지지 않도록 Array.from을 사용한다.
 * 앞뒤 공백을 제거한 후 첫 글자를 추출하며, 영문은 대문자로 변환한다.
 * 닉네임이 없거나 공백만 있는 경우 기본값 defaultChar (기본 '?')를 반환한다.
 */
export function getAvatarInitial(nickname?: string | null, defaultChar = '?'): string {
  if (!nickname || typeof nickname !== 'string') {
    return defaultChar;
  }
  const trimmed = nickname.trim();
  if (trimmed.length === 0) {
    return defaultChar;
  }
  const chars = Array.from(trimmed);
  const firstChar = chars[0];
  return firstChar.toUpperCase();
}

/** 비밀번호 변경 검증 결과 */
export interface PasswordValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * 비밀번호 변경 클라이언트 검증:
 * - 새 비밀번호 최소 8자
 * - 현재 비밀번호와 다를 것
 * - 확인 비밀번호 일치
 *
 * 주의: 이 함수는 비밀번호를 로그에 남기지 않는다.
 */
export function validatePasswordChange(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
): PasswordValidationResult {
  if (!currentPassword) {
    return { valid: false, error: '현재 비밀번호를 입력해주세요.' };
  }
  if (!newPassword) {
    return { valid: false, error: '새 비밀번호를 입력해주세요.' };
  }
  if (newPassword.length < 8) {
    return { valid: false, error: '새 비밀번호는 8자 이상이어야 합니다.' };
  }
  if (newPassword === currentPassword) {
    return { valid: false, error: '현재 비밀번호와 다른 새 비밀번호를 입력해주세요.' };
  }
  if (newPassword !== confirmPassword) {
    return { valid: false, error: '새 비밀번호와 확인 비밀번호가 일치하지 않습니다.' };
  }
  return { valid: true };
}
