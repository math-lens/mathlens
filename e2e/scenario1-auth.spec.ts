import { test, expect } from '@playwright/test';

test.describe('시나리오 1: 인증 (회원가입, 로그인 및 비밀번호 오류 검증)', () => {
  test('회원가입 후 잘못된 비밀번호 오류 표시 및 올바른 로그인 성공', async ({ page }) => {
    const timestamp = Date.now();
    const email = `test_auth_${timestamp}@mathlens.test`;
    const password = 'Password123!';
    const nickname = `수학러_${timestamp.toString().slice(-4)}`;

    // 1. 회원가입 페이지 이동 및 입력
    await page.goto('/register');
    await page.locator('input[placeholder="닉네임을 입력하세요"]').fill(nickname);
    await page.locator('input[placeholder="이메일을 입력하세요"]').fill(email);
    await page.locator('input[placeholder="비밀번호 (8자 이상)"]').fill(password);
    await page.locator('button', { hasText: '회원가입' }).click();

    // 회원가입 완료 후 로그인 페이지로 이동 확인
    await page.waitForURL((url) => url.pathname.includes('/login'));

    // 2. 잘못된 비밀번호로 로그인 시도 -> 오류 문구 검증
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill('WrongPassword999!');
    await page.locator('button', { hasText: '로그인' }).click();

    const errorMessage = page.locator('text=이메일 또는 비밀번호가 올바르지 않습니다.');
    await expect(errorMessage).toBeVisible();

    // 3. 올바른 비밀번호로 로그인 시도 -> 메인/대시보드 페이지 이동 확인
    await page.locator('input[type="password"]').fill(password);
    await page.locator('button', { hasText: '로그인' }).click();

    await page.waitForURL((url) => !url.pathname.includes('/login'));
    await expect(page.locator('text=MathLens').first()).toBeVisible();
  });
});
