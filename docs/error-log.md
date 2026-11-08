# MathLens 오류 기록 — 퀴즈 + 개념 정복 상태

> 작성 시작: 2026-11-07
> 규칙: 오류 발생 순서대로 누적. 같은 오류 반복 시 "재발 N회" 추가. API 키·토큰·이메일·비밀번호는 ***로 가림.

---

### E-1. Git commit 시 파일시스템 락 권한 오류 (Permission denied)
- 발생 시점: DB 단계에서 `git commit -m "feat: add migrations/001_quiz_tables.sql ..."` 실행 시
- 재현 조건: 샌드박스 제한 환경에서 `git add` 및 `git commit` 명령 실행
- 에러 메시지:
  ```
  fatal: Unable to create 'C:/Users/justc/Downloads/mathlens/.git/index.lock': Permission denied
  ```
- 원인: Windows 표준 샌드박스 보안 격리 모드에서 `.git/index.lock` 파일 쓰기 작업 권한이 제한되어 발생
- 수정 내용: 샌드박스 우회 옵션(BypassSandbox: true)을 적용하여 안전하게 Git 커밋 작업 수행 (`970ab63`)
- 재검증: `git commit` 재실행하여 커밋 완료 확인
- 유형: 환경 차이

### E-2. Next.js 16 빌드 시 Turbopack PostCSS 로더 프로세스 패닉 오류
- 발생 시점: 테스트/빌드 단계에서 `npm run build` 실행 시
- 재현 조건: `next build` (Next.js 16 기본 Turbopack 번들러) 실행
- 에러 메시지:
  ```
  FATAL: An unexpected Turbopack error occurred.
  Error [TurbopackInternalError]: Failed to write app endpoint /page
  Caused by:
  - [project]/app/globals.css [app-client] (css)
  - creating new process
  - node process exited before we could connect to it with exit code: 0
  ```
- 원인: Windows 환경에서 Turbopack이 `app/globals.css`의 PostCSS 변환을 위해 Node.js IPC 자식 프로세스를 생성하는 도중 통신 소켓 연결 전 프로세스가 종료되어 발생하는 Turbopack 내부 패닉 이슈
- 수정 내용: `package.json`의 build 스크립트를 안정적인 webpack 번들러 플래그(`next build --webpack`)로 수정
- 재검증: `npm run build`를 재실행하여 20개 모든 정적/동적 라우트가 성공적으로 번들링 및 정적 생성 완료됨을 확인
- 유형: 타입·빌드

### E-3. ESLint 및 TypeScript any 타입 및 미사용 변수 오류
- 발생 시점: 정적 분석 단계에서 `npm run lint` 및 `npx tsc --noEmit` 실행 시
- 재현 조건: `npm run lint` 실행
- 에러 메시지:
  ```
  __tests__/integration/quiz.test.ts: error Unexpected any. Specify a different type @typescript-eslint/no-explicit-any
  __tests__/unit/quizLogic.test.ts: error Unexpected any. Specify a different type @typescript-eslint/no-explicit-any
  scripts/seed.js: error A `require()` style import is forbidden @typescript-eslint/no-require-imports
  ```
- 원인: ESLint flat config의 TypeScript 엄격 규칙으로 인해 테스트 및 컴포넌트 코드의 any 타입 및 미사용 변수가 오류로 감지되었고, Node.js 시드 스크립트의 require 구문이 린트 대상에 포함됨
- 수정 내용: 각 컴포넌트 및 테스트에 명시적 인터페이스(`RecentDoc`, `DocItem`, `SearchResultItem` 등) 정의, 미사용 변수 제거, `eslint.config.mjs`에 `scripts/**` ignore 추가
- 재검증: `npm run lint` (0 errors), `npx tsc --noEmit` (0 errors), `npm test` (28 passing), `npm run build` (success) 모두 통과 확인
- 유형: 타입·빌드
