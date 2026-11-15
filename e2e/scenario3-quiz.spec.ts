import { test, expect } from '@playwright/test';
import { createTestUser, seedDocumentWithConceptsAndQuiz, loginViaUI } from './test-helpers';

test.describe('시나리오 3: 퀴즈 제출 및 개념 정복 달성', () => {
  test('시드된 퀴즈에서 2개 이상 정답 제출 시 정복 표시 및 상태 갱신', async ({ page }) => {
    // 1. 테스트 사용자 및 문서, 개념, 퀴즈 데이터 시드
    const user = await createTestUser();
    const seeded = await seedDocumentWithConceptsAndQuiz(user.id);

    // 2. Claude API 직접 호출을 방지하기 위해 퀴즈 생성 엔드포인트에 시드된 퀴즈 ID 및 문제 반환
    await page.route('**/api/quizzes', async (route) => {
      if (route.request().method() === 'POST') {
        const clientQuestions = seeded.questions.map((q, idx) => ({
          id: idx,
          question: q.question,
          options: q.options,
        }));
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            quiz_id: seeded.quizId,
            concept_name: seeded.concepts[0].name,
            questions: clientQuestions,
          }),
        });
      } else {
        await route.continue();
      }
    });

    // 3. 로그인 후 분석 화면 접속
    await loginViaUI(page, user.email, user.password);
    await page.goto(`/analysis?id=${seeded.documentId}`);

    // 4. '미적분학 기본정리' 노드 클릭하여 선택
    const targetNodeCircle = page
      .locator('svg title', { hasText: '미적분학 기본정리' })
      .locator('..')
      .locator('circle');
    await expect(targetNodeCircle).toBeVisible();
    await targetNodeCircle.click({ force: true });

    // 선택 패널 표시 확인
    await expect(page.locator('text=📍 미적분학 기본정리 선택됨')).toBeVisible();

    // 5. '📝 퀴즈 시작' 버튼 클릭
    const startQuizButton = page.locator('button', { hasText: '📝 퀴즈 시작' });
    await expect(startQuizButton).toBeVisible();
    await startQuizButton.click();

    // 퀴즈 모달 헤더 확인
    await expect(page.locator('h2', { hasText: '📝 개념 퀴즈' })).toBeVisible();

    // 6. 문제 3개에 대해 정답 선택 (2개 이상 맞추면 정복 판정)
    // 1번 문제 정답: A (index 0)
    await page.locator('button', { hasText: 'A. 정적분으로 정의된 함수의 도함수' }).click();
    // 2번 문제 정답: B (index 1)
    await page.locator('button', { hasText: 'B. F(b) - F(a)' }).click();
    // 3번 문제 정답: B (index 1)
    await page.locator('button', { hasText: 'B. 정적분' }).click();

    // 7. '제출하기' 클릭 (실제 서버 DB 채점 API 호출)
    const submitButton = page.locator('button', { hasText: '제출하기' });
    await expect(submitButton).toBeEnabled();
    await submitButton.click();

    // 8. 퀴즈 결과 화면의 정복 축하 문구 검증
    await expect(page.locator('text=🎉 정복! 이 개념을 마스터했습니다!')).toBeVisible();
    await expect(page.locator('text=3 / 3')).toBeVisible();

    // 9. 모달 닫기 버튼 클릭
    const closeButton = page.locator('button', { hasText: '닫기' });
    await expect(closeButton).toBeVisible();
    await closeButton.click();

    // 10. 분석 화면의 선택된 노드 패널에 '✅ 정복' 배지 노출 검증
    await expect(page.locator('span', { hasText: '✅ 정복' })).toBeVisible();
  });
});
