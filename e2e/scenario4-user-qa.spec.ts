import { test, expect } from '@playwright/test';
import { createTestUser, loginViaUI } from './test-helpers';

test.describe('시나리오 4: 닉네임 변경 아바타 연동 및 Q&A 작성/답변/채택 협업', () => {
  test('닉네임 변경 시 사이드바 아바타 이니셜 변경 및 질문 작성 -> 타 계정 답변 -> 질문자 채택 흐름', async ({
    page,
    browser,
  }) => {
    const timestamp = Date.now();

    // 1. 질문자(User A) 계정 생성 및 로그인
    const userA = await createTestUser(
      `user_a_${timestamp}@mathlens.test`,
      'Password123!',
      `Alice_${timestamp.toString().slice(-4)}`
    );
    await loginViaUI(page, userA.email, userA.password);

    // 2. 마이페이지 접속 및 닉네임 변경
    await page.goto('/mypage');
    await page.locator('button', { hasText: '프로필 수정' }).click();

    const newNickname = `홍길동_${timestamp.toString().slice(-4)}`;
    const nicknameInput = page.locator('input[maxLength="20"]');
    await expect(nicknameInput).toBeVisible();
    await nicknameInput.fill(newNickname);
    await page.locator('button', { hasText: '저장' }).click();

    // 닉네임 변경 성공 메시지 확인
    await expect(page.locator('text=닉네임이 변경되었습니다.')).toBeVisible();

    // 사이드바 아바타 이니셜 '홍' 즉시 반영 검증
    const sidebarAvatar = page.locator('aside a[href="/mypage"] span.text-white');
    await expect(sidebarAvatar).toHaveText('홍');

    // 3. Q&A 게시판 이동 및 새 질문 작성
    await page.goto('/qa');
    await expect(page.locator('h1', { hasText: '개념 Q&A 게시판' })).toBeVisible();
    await page.locator('button', { hasText: '질문 작성하기' }).click();

    // 질문 모달 입력 폼
    const questionTitle = `미적분학 기본정리 증명 질문_${timestamp}`;
    const questionContent = '미적분학 제1기본정리의 엄밀한 증명 과정과 평균값 정리 적용법이 궁금합니다.';

    await page.locator('input[placeholder*="조건명제"]').fill(questionTitle);
    await page.locator('input[placeholder*="개념 이름 입력"]').fill('미적분');
    await page.locator('button', { hasText: '추가' }).click();
    await page.locator('textarea[placeholder*="자세하게 질문"]').fill(questionContent);

    await page.locator('button', { hasText: '등록하기' }).click();

    // 질문 목록에 새로 작성된 질문 표시 확인
    const questionLink = page.locator(`text=${questionTitle}`).first();
    await expect(questionLink).toBeVisible();

    // 질문 상세 페이지로 이동하여 URL 확보
    await questionLink.click();
    await page.waitForURL((url) => url.pathname.startsWith('/qa/'));
    const questionUrl = page.url();

    // 4. 답변자(User B) 별도 세션 생성 및 로그인
    const userB = await createTestUser(
      `user_b_${timestamp}@mathlens.test`,
      'Password123!',
      `멘토_${timestamp.toString().slice(-4)}`
    );

    const contextB = await browser.newContext();
    const pageB = await contextB.newPage();
    await loginViaUI(pageB, userB.email, userB.password);

    // User B가 질문 상세 페이지로 이동
    await pageB.goto(questionUrl);
    await expect(pageB.locator(`text=${questionTitle}`)).toBeVisible();

    // User B가 답변 작성 및 제출
    const answerContent = '적분의 평균값 정리를 적용하여 극한을 취하면 연속성에 의해 f(x)로 수렴함을 증명할 수 있습니다.';
    await pageB.locator('textarea[placeholder*="명확하고 친절한 답변"]').fill(answerContent);
    await pageB.locator('button', { hasText: '답변 등록' }).click();

    // 답변 목록에 등록된 내용 및 답변자 닉네임 노출 확인
    await expect(pageB.locator(`text=${answerContent}`)).toBeVisible();
    await expect(pageB.locator(`text=${userB.nickname}`)).toBeVisible();

    // User B 세션 종료
    await contextB.close();

    // 5. 질문자(User A) 화면으로 돌아와 답변 채택 수행
    await page.goto(questionUrl);
    await expect(page.locator(`text=${answerContent}`)).toBeVisible();

    // 채택 확인 팝업 자동 승인 리스너 등록
    page.on('dialog', async (dialog) => {
      await dialog.accept();
    });

    // 질문자 전용 '✓ 답변 채택하기' 버튼 클릭
    const acceptButton = page.locator('button', { hasText: '✓ 답변 채택하기' });
    await expect(acceptButton).toBeVisible();
    await acceptButton.click();

    // '✅ 채택된 답변' 배지 표시 검증
    await expect(page.locator('span', { hasText: '✅ 채택된 답변' })).toBeVisible();
  });
});
