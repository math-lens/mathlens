import { test, expect } from '@playwright/test';
import { createTestUser, seedDocumentWithConceptsAndQuiz, loginViaUI } from './test-helpers';

test.describe('시나리오 2: 라이브러리 및 지식 그래프 분석', () => {
  test('시드된 완료 문서가 /library에 용량과 함께 표시되고, /analysis?id= 에서 그래프 노드가 렌더링됨', async ({ page }) => {
    // 1. 고유 사용자 및 완료 문서/개념 데이터 시드
    const user = await createTestUser();
    const seeded = await seedDocumentWithConceptsAndQuiz(user.id);

    // 2. 로그인 수행
    await loginViaUI(page, user.email, user.password);

    // 3. /library 페이지 이동
    await page.goto('/library');

    // 4. 문서명, 분석 완료 상태 배지, 파일 용량(2.3 MB) 표시 검증
    await expect(page.locator(`text=${seeded.documentTitle}`)).toBeVisible();
    await expect(page.locator('span', { hasText: '분석 완료' }).first()).toBeVisible();
    await expect(page.locator('text=2.3 MB').first()).toBeVisible();

    // 5. "분석 보기" 클릭하여 분석 페이지로 이동
    const analysisLink = page.locator(`a[href="/analysis?id=${seeded.documentId}"]`);
    await expect(analysisLink).toBeVisible();
    await analysisLink.click();

    await page.waitForURL((url) =>
      url.pathname.includes('/analysis') && url.searchParams.get('id') === String(seeded.documentId)
    );

    // 6. SVG 지식 그래프 내 다수의 노드 렌더링 검증
    const circles = page.locator('svg circle');
    await expect(circles.first()).toBeVisible();
    await expect(circles).toHaveCount(seeded.concepts.length);

    // 각 개념 노드가 SVG 내 title 태그 및 text/tspan으로 렌더링되었는지 검증
    for (const concept of seeded.concepts) {
      await expect(page.locator('svg title', { hasText: concept.name })).toHaveCount(1);
    }
    await expect(page.locator('svg text', { hasText: '기본정리' })).toBeVisible();
    await expect(page.locator('svg text', { hasText: '도함수' })).toBeVisible();
    await expect(page.locator('svg text', { hasText: '정적분' })).toBeVisible();

    // 7. 주요 문장 요약 섹션 표시 검증
    await expect(
      page.locator('text=미적분학 기본정리는 미분과 적분의 관계를 규명하는 핵심 정리입니다.')
    ).toBeVisible();
  });
});
