# MathLens 전체 테스트 목록

## 📊 전체 요약
- **총 테스트 스위트**: 25개 (단위: 18개, 통합: 7개)
- **총 테스트 케이스**: 286개 (단위: 208개, 통합: 78개)
- **실행 결과**: 286개 통과 / 0개 실패 (100% 통과)

---

## 📁 테스트 스위트별 상세 목록

### 1. __tests__/integration/analysisPipeline.test.ts
- **구분**: 통합 테스트
- **테스트 수**: 13개
- **테스트 목록**:
  1. Document Analysis Pipeline - 통합 테스트 문서 업로드 유효성 검사 (POST /api/documents) 인증 토큰 없이 요청 시 401 Unauthorized 반환
  2. Document Analysis Pipeline - 통합 테스트 문서 업로드 유효성 검사 (POST /api/documents) 파일 누락 시 400 Bad Request 반환
  3. Document Analysis Pipeline - 통합 테스트 문서 업로드 유효성 검사 (POST /api/documents) 지원하지 않는 확장자(.exe 등) 업로드 시 400 Bad Request 반환
  4. Document Analysis Pipeline - 통합 테스트 분석 파이프라인 정상 처리 및 DB 저장 (Claude Mock) Claude API mock을 거쳐 status=done, 개념/관계/요약이 DB에 정상 저장되어야 함
  5. Document Analysis Pipeline - 통합 테스트 Claude API 실패 시 failed 상태 전환 확인 Claude API 호출 중 에러 발생 시 documents.status가 failed로 갱신되어야 함
  6. Document Analysis Pipeline - 통합 테스트 Claude API 실패 시 failed 상태 전환 확인 Claude 응답이 max_tokens로 잘린 경우 구체적 오류와 함께 documents.status가 failed로 갱신되어야 함
  7. Document Analysis Pipeline - 통합 테스트 runAnalysisPipeline 직접 호출 검증 runAnalysisPipeline을 직접 호출하여 임의 텍스트 분석 및 DB 저장이 완결되는지 확인
  8. Document Analysis Pipeline - 통합 테스트 일일 분석 횟수 상한 (429 Too Many Requests) 하루 분석 횟수가 상한(5)에 도달하면 429를 반환해야 함
  9. Document Analysis Pipeline - 통합 테스트 빈 파일 업로드 시 400 Bad Request 텍스트가 추출되지 않거나 공백인 파일 업로드 시 400을 반환하고 DB에 저장하지 않아야 함
  10. Document Analysis Pipeline - 통합 테스트 빈 파일 업로드 시 400 Bad Request 공백만 포함된 txt 파일 업로드 시 400을 반환해야 함
  11. Document Analysis Pipeline - 통합 테스트 md 파일 업로드 지원 md (마크다운) 파일을 정상적으로 업로드하고 202를 반환해야 함
  12. Document Analysis Pipeline - 통합 테스트 analyzing 상태 10분 초과 시 failed 정리 (zombie cleanup) GET /api/documents 호출 시 analyzing 상태가 10분 이상 지속된 문서를 failed로 전환해야 함
  13. Document Analysis Pipeline - 통합 테스트 analyzing 상태 10분 초과 시 failed 정리 (zombie cleanup) analyzing 상태가 10분 미만이면 failed로 전환하지 않아야 함

### 2. __tests__/integration/dashboard.test.ts
- **구분**: 통합 테스트
- **테스트 수**: 5개
- **테스트 목록**:
  1. GET /api/dashboard - 대시보드 API 통합 테스트 비로그인 시 401을 반환해야 함
  2. GET /api/dashboard - 대시보드 API 통합 테스트 done 문서가 없으면 latestDoneDoc: null, 빈 그래프/allDoneGraphs를 반환해야 함
  3. GET /api/dashboard - 대시보드 API 통합 테스트 본인의 가장 최근 done 문서 그래프를 반환해야 함
  4. GET /api/dashboard - 대시보드 API 통합 테스트 본인 데이터만 반환하고 타인 문서는 포함되지 않아야 함
  5. GET /api/dashboard - 대시보드 API 통합 테스트 여러 done 문서가 있으면 allDoneGraphs에 모두 포함되어야 함

### 3. __tests__/integration/documentFileSize.test.ts
- **구분**: 통합 테스트
- **테스트 수**: 2개
- **테스트 목록**:
  1. Document upload: file_size persistence stores file_size in DB during upload and returns it in the GET list
  2. Document upload: file_size persistence stores different file sizes correctly

### 4. __tests__/integration/qa.test.ts
- **구분**: 통합 테스트
- **테스트 수**: 25개
- **테스트 목록**:
  1. Q&A System - 통합 테스트 인증 검사 (401 Unauthorized) 인증 토큰 없이 질문 작성 시 401 반환
  2. Q&A System - 통합 테스트 인증 검사 (401 Unauthorized) 인증 토큰 없이 질문 목록 조회 시 401 반환
  3. Q&A System - 통합 테스트 인증 검사 (401 Unauthorized) 인증 토큰 없이 질문 상세 조회 시 401 반환
  4. Q&A System - 통합 테스트 인증 검사 (401 Unauthorized) 인증 토큰 없이 질문 삭제 시 401 반환
  5. Q&A System - 통합 테스트 인증 검사 (401 Unauthorized) 인증 토큰 없이 답변 작성 시 401 반환
  6. Q&A System - 통합 테스트 인증 검사 (401 Unauthorized) 인증 토큰 없이 답변 채택 시 401 반환
  7. Q&A System - 통합 테스트 인증 검사 (401 Unauthorized) 인증 토큰 없이 답변 삭제 시 401 반환
  8. Q&A System - 통합 테스트 입력 유효성 검사 (400 Bad Request) 빈 제목이나 빈 본문으로 질문 작성 시 400 반환
  9. Q&A System - 통합 테스트 입력 유효성 검사 (400 Bad Request) 개념 태그가 0개이거나 3개를 초과하면 400 반환
  10. Q&A System - 통합 테스트 입력 유효성 검사 (400 Bad Request) 제목이 100자를 초과하거나 본문이 3000자를 초과하면 400 반환
  11. Q&A System - 통합 테스트 입력 유효성 검사 (400 Bad Request) 답변 작성 시 빈 본문이거나 3000자 초과 시 400 반환
  12. Q&A System - 통합 테스트 입력 유효성 검사 (400 Bad Request) 정수가 아닌 ID 요청 시 400 반환
  13. Q&A System - 통합 테스트 권한 및 리소스 검사 (403 Forbidden & 404 Not Found) 존재하지 않는 질문/답변 요청 시 404 반환
  14. Q&A System - 통합 테스트 권한 및 리소스 검사 (403 Forbidden & 404 Not Found) 남의 질문을 삭제하려고 시도하면 403 반환
  15. Q&A System - 통합 테스트 권한 및 리소스 검사 (403 Forbidden & 404 Not Found) 남의 답변을 삭제하려고 시도하면 403 반환
  16. Q&A System - 통합 테스트 권한 및 리소스 검사 (403 Forbidden & 404 Not Found) 질문 작성자가 아닌 사용자가 답변을 채택하려고 하면 403 반환
  17. Q&A System - 통합 테스트 채택 비즈니스 규칙 및 유니크 제약 (400, 409, 200) 다른 질문의 답변을 채택하려고 하면 400 반환
  18. Q&A System - 통합 테스트 채택 비즈니스 규칙 및 유니크 제약 (400, 409, 200) 정상 채택 시 200 반환 및 questions/answers 동시 갱신
  19. Q&A System - 통합 테스트 채택 비즈니스 규칙 및 유니크 제약 (400, 409, 200) 이미 채택된 질문에 다시 채택을 시도하면 409 Conflict 반환
  20. Q&A System - 통합 테스트 CASCADE 연쇄 삭제 및 SET NULL 검증 질문 삭제 시 연결된 모든 답변과 개념 태그가 CASCADE 삭제되어야 함
  21. Q&A System - 통합 테스트 CASCADE 연쇄 삭제 및 SET NULL 검증 채택된 답변 삭제 시 질문의 accepted_answer_id가 NULL로 초기화(SET NULL)되어야 함
  22. Q&A System - 통합 테스트 개념 필터링 (GET /api/questions?concept=...) 검증 개념 필터링 쿼리가 주어지면 해당 개념이 태그된 질문만 정확히 반환해야 함
  23. Q&A System - 통합 테스트 전체 시나리오 흐름 검증 질문 작성 → 답변 등록 → 채택 → 상세 및 목록 반영 완결 흐름
  24. Q&A System - 통합 테스트 보안 및 XSS 방지 검증 스크립트 태그가 포함된 본문도 원문 그대로 저장 및 반환되어야 함
  25. Q&A System - 통합 테스트 보안 및 XSS 방지 검증 프론트엔드 코드(app/qa)에 dangerouslySetInnerHTML이 사용되지 않아야 함

### 5. __tests__/integration/quiz.test.ts
- **구분**: 통합 테스트
- **테스트 수**: 12개
- **테스트 목록**:
  1. Quiz & Mastery API - 통합 테스트 퀴즈 생성 API (POST /api/quizzes) 인증 토큰 없이 요청 시 401 Unauthorized 반환
  2. Quiz & Mastery API - 통합 테스트 퀴즈 생성 API (POST /api/quizzes) concept_id 누락 시 400 Bad Request 반환
  3. Quiz & Mastery API - 통합 테스트 퀴즈 생성 API (POST /api/quizzes) 존재하지 않거나 남의 문서 개념 요청 시 404 Not Found 반환
  4. Quiz & Mastery API - 통합 테스트 퀴즈 생성 API (POST /api/quizzes) 정상 생성 시 200 반환 및 응답에 answer_index, explanation이 절대 포함되지 않아야 함
  5. Quiz & Mastery API - 통합 테스트 퀴즈 제출 API (POST /api/quizzes/[quizId]/submit) 인증 토큰 없이 제출 시 401 Unauthorized 반환
  6. Quiz & Mastery API - 통합 테스트 퀴즈 제출 API (POST /api/quizzes/[quizId]/submit) answers 항목 개수가 3개가 아니면 400 Bad Request 반환
  7. Quiz & Mastery API - 통합 테스트 퀴즈 제출 API (POST /api/quizzes/[quizId]/submit) 존재하지 않는 퀴즈 ID 제출 시 404 Not Found 반환
  8. Quiz & Mastery API - 통합 테스트 퀴즈 제출 API (POST /api/quizzes/[quizId]/submit) 남의 퀴즈를 제출하려고 시도하면 403 Forbidden 반환
  9. Quiz & Mastery API - 통합 테스트 퀴즈 제출 API (POST /api/quizzes/[quizId]/submit) 정상 제출 시 채점 결과와 해설이 반환되며, 같은 퀴즈 재제출 시 409 Conflict 반환
  10. Quiz & Mastery API - 통합 테스트 퀴즈 제출 API (POST /api/quizzes/[quizId]/submit) answers에 유효하지 않은 값(음수, 범위 초과) 포함 시 400 Bad Request 반환
  11. Quiz & Mastery API - 통합 테스트 퀴즈 제출 API (POST /api/quizzes/[quizId]/submit) 숫자가 아닌 quizId 제출 시 404 Not Found 반환
  12. Quiz & Mastery API - 통합 테스트 가입 → 로그인 → 퀴즈 생성 → 제출 → 정복 상태 확인 종합 시나리오 신규 사용자가 전체 학습 및 정복 흐름을 정상 수행할 수 있어야 함

### 6. __tests__/integration/userActivities.test.ts
- **구분**: 통합 테스트
- **테스트 수**: 5개
- **테스트 목록**:
  1. GET /api/users/me/activities - 최근 활동 조회 비로그인(토큰 없음) 요청 시 401 반환
  2. GET /api/users/me/activities - 최근 활동 조회 유효하지 않은 토큰 요청 시 401 반환
  3. GET /api/users/me/activities - 최근 활동 조회 로그인한 사용자의 본인 활동만 반환하고 타 사용자의 활동은 제외
  4. GET /api/users/me/activities - 최근 활동 조회 활동이 없는 경우 빈 배열 반환
  5. GET /api/users/me/activities - 최근 활동 조회 퀴즈 정복 판정 SQL이 80점이 아닌 PASS_THRESHOLD(2) 정답 개수 기준으로 작성되어야 함

### 7. __tests__/integration/userProfile.test.ts
- **구분**: 통합 테스트
- **테스트 수**: 16개
- **테스트 목록**:
  1. PATCH /api/users/me - 닉네임 수정 정상: 닉네임 변경 성공 (200)
  2. PATCH /api/users/me - 닉네임 수정 정상: 앞뒤 공백 trim 처리
  3. PATCH /api/users/me - 닉네임 수정 실패: 빈 문자열 닉네임 → 400
  4. PATCH /api/users/me - 닉네임 수정 실패: 공백만인 닉네임 → 400
  5. PATCH /api/users/me - 닉네임 수정 실패: 21자 이상 닉네임 → 400
  6. PATCH /api/users/me - 닉네임 수정 실패: 비로그인 → 401
  7. PATCH /api/users/me - 닉네임 수정 정상: 변경 후 GET /api/users/me에서 반영 확인
  8. PATCH /api/users/me - 닉네임 수정 정상: 타인 계정에 영향 없음
  9. PATCH /api/users/me/password - 비밀번호 변경 정상: 비밀번호 변경 성공 (200)
  10. PATCH /api/users/me/password - 비밀번호 변경 정상: 변경 후 새 비밀번호로 bcrypt 검증 성공
  11. PATCH /api/users/me/password - 비밀번호 변경 정상: 변경 후 이전 비밀번호로 bcrypt 검증 실패(이전 비번 사용 불가 확인)
  12. PATCH /api/users/me/password - 비밀번호 변경 실패: 현재 비밀번호 틀림 → 400
  13. PATCH /api/users/me/password - 비밀번호 변경 실패: 새 비밀번호 7자 (8자 미만) → 400
  14. PATCH /api/users/me/password - 비밀번호 변경 실패: 새 비밀번호와 확인 불일치 → 400
  15. PATCH /api/users/me/password - 비밀번호 변경 실패: 현재와 같은 새 비밀번호 → 400
  16. PATCH /api/users/me/password - 비밀번호 변경 실패: 비로그인 → 401

### 8. __tests__/unit/activityLogic.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 16개
- **테스트 목록**:
  1. Activity Logic Unit Tests mergeActivities 빈 목록들이 주어지면 빈 배열을 반환한다
  2. Activity Logic Unit Tests mergeActivities 여러 출처의 활동을 합치고 created_at 최신순으로 정렬한다
  3. Activity Logic Unit Tests mergeActivities 기본 상한 10건으로 자른다
  4. Activity Logic Unit Tests mergeActivities 커스텀 상한(limit)을 지정할 수 있다
  5. Activity Logic Unit Tests mergeActivities null/undefined가 포함되어 있어도 오류 없이 처리한다
  6. Activity Logic Unit Tests formatRelativeTime 1분 미만은 "방금 전"으로 표시한다
  7. Activity Logic Unit Tests formatRelativeTime 미래 시각(시계 오차)도 "방금 전"으로 표시한다
  8. Activity Logic Unit Tests formatRelativeTime 60분 미만은 "n분 전"으로 표시한다
  9. Activity Logic Unit Tests formatRelativeTime 24시간 미만은 "n시간 전"으로 표시한다
  10. Activity Logic Unit Tests formatRelativeTime 24시간 이상은 "YYYY.MM.DD" 형태로 표시한다
  11. Activity Logic Unit Tests formatRelativeTime 유효하지 않은 날짜는 "-"를 반환한다
  12. Activity Logic Unit Tests getActivityIcon 각 액션과 종류에 대응하는 적절한 아이콘을 반환한다
  13. Activity Logic Unit Tests getQuizAction - 퀴즈 통과 규칙 및 경계값 테스트 경계값 미만 1/3 (score=1): 기준 미달이므로 "퀴즈 제출"로 판정한다
  14. Activity Logic Unit Tests getQuizAction - 퀴즈 통과 규칙 및 경계값 테스트 경계값 2/3 (score=2): PASS_THRESHOLD(2) 이상이므로 "개념 정복"으로 판정한다
  15. Activity Logic Unit Tests getQuizAction - 퀴즈 통과 규칙 및 경계값 테스트 만점 3/3 (score=3): PASS_THRESHOLD(2) 이상이므로 "개념 정복"으로 판정한다
  16. Activity Logic Unit Tests getQuizAction - 퀴즈 통과 규칙 및 경계값 테스트 0/3 (score=0): "퀴즈 제출"로 판정한다

### 9. __tests__/unit/analyzeDocument.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 6개
- **테스트 목록**:
  1. analyzeDocument - stop_reason 처리 단위 테스트 stop_reason이 max_tokens이면 "응답이 길이 제한으로 잘렸습니다" 에러를 throw해야 함
  2. analyzeDocument - stop_reason 처리 단위 테스트 stop_reason이 max_tokens이면 QuizParseError가 아니라 일반 Error를 throw해야 함
  3. analyzeDocument - stop_reason 처리 단위 테스트 stop_reason이 end_turn이고 JSON이 정상이면 파싱 결과를 반환해야 함
  4. analyzeDocument - stop_reason 처리 단위 테스트 stop_reason이 없어도(undefined) JSON 파싱이 정상이면 결과를 반환해야 함
  5. analyzeDocument - stop_reason 처리 단위 테스트 stop_reason이 end_turn이지만 JSON이 깨진 경우 파싱 에러를 throw하고 원문 앞/끝을 로그해야 함
  6. analyzeDocument - stop_reason 처리 단위 테스트 API 응답이 !ok이면 "Claude API 오류" 에러를 throw해야 함

### 10. __tests__/unit/claudeParsing.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 9개
- **테스트 목록**:
  1. Claude 응답 파싱 - 단위 테스트 정상 JSON 배열인 경우 문제 객체 리스트로 올바르게 파싱
  2. Claude 응답 파싱 - 단위 테스트 응답이 코드펜스(```json ... ```)로 감싸진 경우 코드펜스를 제거하고 파싱
  3. Claude 응답 파싱 - 단위 테스트 일반 코드펜스(``` ... ```)로 감싸진 경우에도 정상 파싱
  4. Claude 응답 파싱 - 단위 테스트 thinking 블록이 포함되어 있어도 type=text 블록만 찾아 정상 파싱
  5. Claude 응답 파싱 - 단위 테스트 JSON이 중간에 잘린 경우 QuizParseError를 throw
  6. Claude 응답 파싱 - 단위 테스트 content 배열에 text 블록이 없는 경우 QuizParseError를 throw
  7. Claude 응답 파싱 - 단위 테스트 문제 형식이 올바르지 않은 경우 (예: options가 4개가 아닌 경우) QuizParseError를 throw
  8. Claude 응답 파싱 - 단위 테스트 배열 내 요소가 null 또는 원시값인 경우 QuizParseError를 throw
  9. Claude 응답 파싱 - 단위 테스트 answer_index가 0~3 범위를 벗어난 경우 QuizParseError를 throw

### 11. __tests__/unit/conceptValidation.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 14개
- **테스트 목록**:
  1. 개념명(name) 길이 규칙 — 20자 slice MAX_CONCEPT_NAME_LENGTH 상수가 20이어야 함
  2. 개념명(name) 길이 규칙 — 20자 slice name이 정확히 20자이면 그대로 유지되어야 함
  3. 개념명(name) 길이 규칙 — 20자 slice name이 21자이면 20자로 잘라내어 저장해야 함
  4. 개념명(name) 길이 규칙 — 20자 slice name이 50자이면 앞 20자만 남아야 함
  5. 개념명(name) 길이 규칙 — 20자 slice name이 빈 문자열이면 해당 개념을 버려야 함
  6. 개념명(name) 길이 규칙 — 20자 slice 공백만으로 이루어진 name은 trim 후 버려야 함
  7. 개념 설명(description) 길이 규칙 — 60자 slice MAX_CONCEPT_DESC_LENGTH 상수가 60이어야 함
  8. 개념 설명(description) 길이 규칙 — 60자 slice description이 정확히 60자이면 그대로 유지되어야 함
  9. 개념 설명(description) 길이 규칙 — 60자 slice description이 61자이면 60자로 잘라내어 저장해야 함
  10. 개념 설명(description) 길이 규칙 — 60자 slice description이 100자이면 앞 60자만 남아야 함
  11. 개념 설명(description) 길이 규칙 — 60자 slice description이 없으면(undefined) 빈 문자열로 처리해야 함
  12. analyzeDocument — stop_reason=max_tokens → Error throw (단위) stop_reason이 max_tokens이면 "응답이 잘림"을 포함한 Error를 throw해야 함
  13. analyzeDocument — stop_reason=max_tokens → Error throw (단위) stop_reason=max_tokens일 때 console.error에 stop_reason과 응답 끝부분이 기록되어야 함
  14. analyzeDocument — stop_reason=max_tokens → Error throw (단위) max_tokens 처리 후 pipeline이 status=failed로 갱신되어야 함 (Error가 전파됨을 확인)

### 12. __tests__/unit/documentSelection.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 11개
- **테스트 목록**:
  1. selectDefaultDoneDocument - 최근 done 문서 선택 순수 함수 단위 테스트 문서 목록이 비어 있으면 null을 반환해야 함
  2. selectDefaultDoneDocument - 최근 done 문서 선택 순수 함수 단위 테스트 done 상태의 문서가 없으면 null을 반환해야 함 (pending, analyzing, failed만 있는 경우)
  3. selectDefaultDoneDocument - 최근 done 문서 선택 순수 함수 단위 테스트 done 문서들 중 created_at/uploaded_at이 가장 최근인 문서를 선택해야 함
  4. selectDefaultDoneDocument - 최근 done 문서 선택 순수 함수 단위 테스트 uploaded_at 필드를 사용한 경우에도 최신순으로 올바르게 정렬하여 선택해야 함
  5. selectDefaultDoneDocument - 최근 done 문서 선택 순수 함수 단위 테스트 마지막 본 문서 id(lastViewedId)가 존재하고 done 상태이면 최신 문서보다 우선 선택해야 함
  6. selectDefaultDoneDocument - 최근 done 문서 선택 순수 함수 단위 테스트 lastViewedId가 문자열 또는 숫자 형태로 전달되어도 일치하는 문서를 찾아야 함
  7. selectDefaultDoneDocument - 최근 done 문서 선택 순수 함수 단위 테스트 lastViewedId의 문서가 failed나 analyzing 상태이면 무시하고 가장 최근 done 문서를 선택해야 함
  8. selectDefaultDoneDocument - 최근 done 문서 선택 순수 함수 단위 테스트 lastViewedId의 문서가 목록에 없으면 가장 최근 done 문서를 선택해야 함
  9. hasInProgressDocuments - 분석 중/대기 중 문서 판별 단위 테스트 analyzing 문서가 있으면 true를 반환해야 함
  10. hasInProgressDocuments - 분석 중/대기 중 문서 판별 단위 테스트 pending 문서가 있으면 true를 반환해야 함
  11. hasInProgressDocuments - 분석 중/대기 중 문서 판별 단위 테스트 done 또는 failed만 있거나 목록이 비어 있으면 false를 반환해야 함

### 13. __tests__/unit/formatFileSize.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 12개
- **테스트 목록**:
  1. formatFileSize returns "-" for null
  2. formatFileSize returns "-" for undefined
  3. formatFileSize returns "-" for 0
  4. formatFileSize returns "-" for negative values
  5. formatFileSize returns byte string for values below 1024 (boundary: 1023)
  6. formatFileSize returns "1.0 KB" for exactly 1024 bytes
  7. formatFileSize returns KB string for values below 1 MB (boundary: 1048575)
  8. formatFileSize returns "1.0 MB" for exactly 1 MB (1048576 bytes)
  9. formatFileSize returns formatted KB with one decimal place
  10. formatFileSize returns formatted MB with one decimal place
  11. formatFileSize returns byte string for 1 byte
  12. formatFileSize returns byte string for 512 bytes

### 14. __tests__/unit/graph.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 12개
- **테스트 목록**:
  1. Graph Centrality & Keywords - 단위 테스트 중심성 및 키워드 순수 함수 테스트 (test.each) 연결 수(degree) 기준 내림차순 정렬
  2. Graph Centrality & Keywords - 단위 테스트 중심성 및 키워드 순수 함수 테스트 (test.each) 동점 처리: 연결 수가 같을 때 한국어 가나다 오름차순 정렬
  3. Graph Centrality & Keywords - 단위 테스트 중심성 및 키워드 순수 함수 테스트 (test.each) 고립 노드: 연결선이 없는 노드는 degree 0 처리
  4. Graph Centrality & Keywords - 단위 테스트 중심성 및 키워드 순수 함수 테스트 (test.each) 자기 루프(Self-loop) 무시: from === to 인 엣지는 연결 수에 가산하지 않음
  5. Graph Centrality & Keywords - 단위 테스트 중심성 및 키워드 순수 함수 테스트 (test.each) 중복 엣지 처리: 동일 두 노드 간의 여러 엣지는 1회만 계산
  6. Graph Centrality & Keywords - 단위 테스트 중심성 및 키워드 순수 함수 테스트 (test.each) 총 10개 노드에서 limit=3 설정 시 반환 개수는 3개여야 함
  7. Graph Centrality & Keywords - 단위 테스트 중심성 및 키워드 순수 함수 테스트 (test.each) 총 10개 노드에서 limit=5 설정 시 반환 개수는 5개여야 함
  8. Graph Centrality & Keywords - 단위 테스트 중심성 및 키워드 순수 함수 테스트 (test.each) 총 10개 노드에서 limit=8 설정 시 반환 개수는 8개여야 함
  9. Graph Centrality & Keywords - 단위 테스트 중심성 및 키워드 순수 함수 테스트 (test.each) 총 5개 노드에서 limit=8 설정 시 반환 개수는 5개여야 함
  10. Graph Centrality & Keywords - 단위 테스트 중심성 및 키워드 순수 함수 테스트 (test.each) 노드와 엣지 모두 빈 배열인 경우
  11. Graph Centrality & Keywords - 단위 테스트 중심성 및 키워드 순수 함수 테스트 (test.each) 노드는 있고 엣지는 빈 배열인 경우
  12. Graph Centrality & Keywords - 단위 테스트 중심성 및 키워드 순수 함수 테스트 (test.each) computeDegreeCentrality 함수가 노드별 정확한 이웃 수를 반환해야 함

### 15. __tests__/unit/knowledgeGraphLogic.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 9개
- **테스트 목록**:
  1. KnowledgeGraph - 노드 반지름 계산 (getNodeRadius) 짧은 이름(1~2자)의 노드 반지름은 최소 30 이상이어야 함
  2. KnowledgeGraph - 노드 반지름 계산 (getNodeRadius) 이름이 길어질수록 반지름이 점진적으로 커져야 함
  3. KnowledgeGraph - 노드 반지름 계산 (getNodeRadius) 가장 긴 이름이어도 최대 반지름은 46을 넘지 않아야 함
  4. KnowledgeGraph - 노드 반지름 계산 (getNodeRadius) bridge 및 highlight 상태에 따라 적절한 가산 반경이 부여되어야 함
  5. KnowledgeGraph - 노드 이름 포맷팅 및 줄바꿈 (formatNodeName) 9자 이하 이름은 말줄임표 없이 전체 이름이 그대로 유지되어야 함
  6. KnowledgeGraph - 노드 이름 포맷팅 및 줄바꿈 (formatNodeName) 9자를 초과하는 이름은 9자까지 자르고 …을 붙여야 함
  7. KnowledgeGraph - 노드 이름 포맷팅 및 줄바꿈 (formatNodeName) 공백이 있는 이름은 공백을 우선 기준으로 줄바꿈해야 함
  8. KnowledgeGraph - 노드 이름 포맷팅 및 줄바꿈 (formatNodeName) 공백이 없는 긴 단어(6~8자)는 2줄로 균형있게 분할되어야 함
  9. KnowledgeGraph - 노드 이름 포맷팅 및 줄바꿈 (formatNodeName) 최대 3줄을 초과하지 않아야 함

### 16. __tests__/unit/libraryLogic.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 7개
- **테스트 목록**:
  1. Library Logic Unit Tests resolveLibraryViewState loading이 true이면 error나 docs 상태와 무관하게 "loading"을 반환한다
  2. Library Logic Unit Tests resolveLibraryViewState loading이 false이고 error가 존재하면 "error"를 반환한다 (샘플이나 빈 화면 노출 방지)
  3. Library Logic Unit Tests resolveLibraryViewState loading이 false이고 error가 없으며 문서가 0개이면 "empty"를 반환한다
  4. Library Logic Unit Tests resolveLibraryViewState loading이 false이고 error가 없으며 문서가 1개 이상이면 "success"를 반환한다
  5. Library Logic Unit Tests filterLibraryDocs 검색어가 비어있거나 공백이면 전체 목록을 반환한다
  6. Library Logic Unit Tests filterLibraryDocs 대소문자 구분 없이 검색어와 일치하는 문서를 필터링한다
  7. Library Logic Unit Tests filterLibraryDocs 일치하는 결과가 없으면 빈 배열을 반환한다

### 17. __tests__/unit/mergeKeywords.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 8개
- **테스트 목록**:
  1. mergeAndComputeKeywords - 여러 문서 키워드 합산 단위 테스트 두 문서의 같은 이름 개념을 합산하여 상위 키워드를 반환해야 함
  2. mergeAndComputeKeywords - 여러 문서 키워드 합산 단위 테스트 문서 목록이 비어 있으면 빈 배열을 반환해야 함
  3. mergeAndComputeKeywords - 여러 문서 키워드 합산 단위 테스트 모든 문서의 노드가 비어 있으면 빈 배열을 반환해야 함
  4. mergeAndComputeKeywords - 여러 문서 키워드 합산 단위 테스트 limit를 초과하는 개념이 있어도 최대 limit개만 반환해야 함
  5. mergeAndComputeKeywords - 여러 문서 키워드 합산 단위 테스트 limit가 총 개념 수보다 크면 개념 수만큼만 반환해야 함
  6. mergeAndComputeKeywords - 여러 문서 키워드 합산 단위 테스트 문서가 1개이고 엣지가 없으면 모든 개념의 degree가 0이어야 함
  7. mergeAndComputeKeywords - 여러 문서 키워드 합산 단위 테스트 서로 다른 이름의 노드는 각각 독립적으로 집계해야 함
  8. mergeAndComputeKeywords - 여러 문서 키워드 합산 단위 테스트 graphs 배열이 undefined 원소를 포함해도 오류 없이 처리되어야 함

### 18. __tests__/unit/pdfTextWarning.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 9개
- **테스트 목록**:
  1. PDF 텍스트 길이 경고 — MIN_PDF_TEXT_LENGTH 상수 및 로직 MIN_PDF_TEXT_LENGTH 상수가 500이어야 함
  2. PDF 텍스트 길이 경고 — MIN_PDF_TEXT_LENGTH 상수 및 로직 PDF이고 텍스트가 499자이면 경고 메시지를 반환해야 함
  3. PDF 텍스트 길이 경고 — MIN_PDF_TEXT_LENGTH 상수 및 로직 PDF이고 텍스트가 1자이면 경고 메시지를 반환해야 함
  4. PDF 텍스트 길이 경고 — MIN_PDF_TEXT_LENGTH 상수 및 로직 PDF이고 텍스트가 정확히 500자이면 경고 없음(undefined)을 반환해야 함
  5. PDF 텍스트 길이 경고 — MIN_PDF_TEXT_LENGTH 상수 및 로직 PDF이고 텍스트가 1000자이면 경고 없음(undefined)을 반환해야 함
  6. PDF 텍스트 길이 경고 — MIN_PDF_TEXT_LENGTH 상수 및 로직 txt 파일은 텍스트가 짧아도 경고를 반환하지 않아야 함
  7. PDF 텍스트 길이 경고 — MIN_PDF_TEXT_LENGTH 상수 및 로직 md 파일은 텍스트가 짧아도 경고를 반환하지 않아야 함
  8. PDF 텍스트 길이 경고 — MIN_PDF_TEXT_LENGTH 상수 및 로직 fileType이 undefined이면 경고를 반환하지 않아야 함
  9. PDF 텍스트 길이 경고 — MIN_PDF_TEXT_LENGTH 상수 및 로직 PDF이지만 텍스트가 공백으로만 구성된 경우 trim 후 0자이므로 경고를 반환해야 함

### 19. __tests__/unit/qaLogic.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 20개
- **테스트 목록**:
  1. Q&A Logic - 단위 테스트 질문 입력 유효성 검증 (validateQuestionInput) 정상적인 제목, 본문, 개념 태그 입력 시 통과해야 함
  2. Q&A Logic - 단위 테스트 질문 입력 유효성 검증 (validateQuestionInput) 제목이 누락되거나 빈 문자열(공백 포함)인 경우 실패해야 함
  3. Q&A Logic - 단위 테스트 질문 입력 유효성 검증 (validateQuestionInput) 제목이 100자를 초과하면 실패해야 함
  4. Q&A Logic - 단위 테스트 질문 입력 유효성 검증 (validateQuestionInput) 본문이 누락되거나 빈 문자열(공백 포함)인 경우 실패해야 함
  5. Q&A Logic - 단위 테스트 질문 입력 유효성 검증 (validateQuestionInput) 본문이 3000자를 초과하면 실패해야 함
  6. Q&A Logic - 단위 테스트 질문 입력 유효성 검증 (validateQuestionInput) 개념 태그 개수 경계값 검증 (test.each) 0개 태그 (하한 미달 - 실패)
  7. Q&A Logic - 단위 테스트 질문 입력 유효성 검증 (validateQuestionInput) 개념 태그 개수 경계값 검증 (test.each) 1개 태그 (최소 경계값 - 통과)
  8. Q&A Logic - 단위 테스트 질문 입력 유효성 검증 (validateQuestionInput) 개념 태그 개수 경계값 검증 (test.each) 2개 태그 (중간값 - 통과)
  9. Q&A Logic - 단위 테스트 질문 입력 유효성 검증 (validateQuestionInput) 개념 태그 개수 경계값 검증 (test.each) 3개 태그 (상한 경계값 - 통과)
  10. Q&A Logic - 단위 테스트 질문 입력 유효성 검증 (validateQuestionInput) 개념 태그 개수 경계값 검증 (test.each) 4개 태그 (최대 3개 초과 - 실패)
  11. Q&A Logic - 단위 테스트 질문 입력 유효성 검증 (validateQuestionInput) 개념 태그에 중복된 이름이 있는 경우 중복을 제거하고 유효성을 판단해야 함
  12. Q&A Logic - 단위 테스트 질문 입력 유효성 검증 (validateQuestionInput) 개념 태그에 중복 제거 후 0개가 되면 실패해야 함
  13. Q&A Logic - 단위 테스트 질문 입력 유효성 검증 (validateQuestionInput) 개념 태그 이름이 30자를 초과하면 실패해야 함
  14. Q&A Logic - 단위 테스트 답변 입력 유효성 검증 (validateAnswerInput) 정상적인 답변 본문 입력 시 통과해야 함
  15. Q&A Logic - 단위 테스트 답변 입력 유효성 검증 (validateAnswerInput) 답변 본문이 빈 문자열이거나 공백만 있는 경우 실패해야 함
  16. Q&A Logic - 단위 테스트 답변 입력 유효성 검증 (validateAnswerInput) 답변 본문이 3000자를 초과하면 실패해야 함
  17. Q&A Logic - 단위 테스트 답변 채택 자격 및 규칙 검증 (validateAcceptanceRules) 질문 작성자가 해당 질문의 미채택 답변을 채택할 경우 정상 통과해야 함
  18. Q&A Logic - 단위 테스트 답변 채택 자격 및 규칙 검증 (validateAcceptanceRules) 질문 작성자가 아닌 다른 사용자가 채택을 시도하면 403 Forbidden을 반환해야 함
  19. Q&A Logic - 단위 테스트 답변 채택 자격 및 규칙 검증 (validateAcceptanceRules) 이미 채택된 답변이 있는 질문에 다시 채택을 시도하면 409 Conflict를 반환해야 함
  20. Q&A Logic - 단위 테스트 답변 채택 자격 및 규칙 검증 (validateAcceptanceRules) 다른 질문에 달린 답변을 채택하려고 하면 400 Bad Request를 반환해야 함

### 20. __tests__/unit/quizLogic.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 11개
- **테스트 목록**:
  1. Quiz Logic - 단위 테스트 정복 판정 경계값 테스트 (test.each) 점수 0점 제출 시 mastered=false (0점: 불합격 (정복 미달성))
  2. Quiz Logic - 단위 테스트 정복 판정 경계값 테스트 (test.each) 점수 1점 제출 시 mastered=false (1점: 불합격 (정복 미달성))
  3. Quiz Logic - 단위 테스트 정복 판정 경계값 테스트 (test.each) 점수 2점 제출 시 mastered=true (2점: 합격 (경계값 - 정복 달성))
  4. Quiz Logic - 단위 테스트 정복 판정 경계값 테스트 (test.each) 점수 3점 제출 시 mastered=true (3점: 만점 (정복 달성))
  5. Quiz Logic - 단위 테스트 숙련도 갱신 (computeMasteryUpdate) 초기 상태에서 문제 통과 시 attempts=1, best_score, mastered=true 갱신
  6. Quiz Logic - 단위 테스트 숙련도 갱신 (computeMasteryUpdate) 이전에 이미 mastered=true 였다면 낮은 점수를 받아도 mastered는 true 유지
  7. Quiz Logic - 단위 테스트 숙련도 갱신 (computeMasteryUpdate) 기존 최고 점수보다 더 높은 점수를 받으면 best_score 갱신
  8. Quiz Logic - 단위 테스트 일일 정복 판정 상한 (canIncrementMastery & computeMasteryUpdate) 하루 정복 판정 횟수가 상한(3회) 미만이면 허용
  9. Quiz Logic - 단위 테스트 일일 정복 판정 상한 (canIncrementMastery & computeMasteryUpdate) 하루 정복 판정 횟수가 상한(3회)에 도달하면 추가 정복 카운트 불가
  10. Quiz Logic - 단위 테스트 일일 정복 판정 상한 (canIncrementMastery & computeMasteryUpdate) 날짜가 바뀌면(어제 -> 오늘) daily_mastery_count가 0으로 리셋되어 판정 가능
  11. Quiz Logic - 단위 테스트 중복 제출 방지 로직 (Unique Attempt Constraint) 같은 퀴즈에 대한 재제출 시 중복 에러(409 상태 코드)를 발생시켜야 함

### 21. __tests__/unit/quizParsingRetry.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 7개
- **테스트 목록**:
  1. Quiz Generation & Parsing - 단위 테스트 (Mock Claude API) 1) 정상 JSON: 문제 배열을 올바르게 파싱해야 함
  2. Quiz Generation & Parsing - 단위 테스트 (Mock Claude API) 2) 코드펜스로 감싼 JSON: ```json ... ```을 안전하게 제거하고 파싱해야 함
  3. Quiz Generation & Parsing - 단위 테스트 (Mock Claude API) 3) 앞뒤에 설명문이 붙은 JSON: 첫 [ 부터 마지막 ] 사이만 추출하여 성공해야 함
  4. Quiz Generation & Parsing - 단위 테스트 (Mock Claude API) 4) 중간에 잘린 JSON (stop_reason=max_tokens): "응답이 잘림"으로 분류하고 로그에 stop_reason, 앞/끝 200자를 남겨야 함
  5. Quiz Generation & Parsing - 단위 테스트 (Mock Claude API) 5) 첫 시도 실패, 두 번째 성공: 재시도(총 2회) 동작을 통해 성공해야 함
  6. Quiz Generation & Parsing - 단위 테스트 (Mock Claude API) 6) 두 번 모두 실패 시 명확한 오류 반환: QuizParseError를 throw해야 함
  7. Quiz Generation & Parsing - 단위 테스트 (Mock Claude API) 7) 필수 필드가 빠진 문항: question, options, answer_index, explanation 누락 시 QuizParseError를 throw해야 함

### 22. __tests__/unit/summaryParsing.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 16개
- **테스트 목록**:
  1. Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트 parseSummaryResponse (요약 파싱) 정상 JSON 응답에서 summary 필드를 올바르게 추출해야 함
  2. Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트 parseSummaryResponse (요약 파싱) 코드펜스(```json ... ```)로 감싸진 응답에서도 정상적으로 summary를 추출해야 함
  3. Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트 parseSummaryResponse (요약 파싱) 일반 텍스트 코드펜스(``` ... ```)로 감싸진 경우에도 정상 파싱해야 함
  4. Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트 parseSummaryResponse (요약 파싱) 빈 응답(content 블록 없음)인 경우 QuizParseError를 throw해야 함
  5. Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트 parseSummaryResponse (요약 파싱) text 필드가 빈 공백 문자열인 경우 QuizParseError를 throw해야 함
  6. Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트 parseAnalysisResponse (문서 전체 분석 결과 파싱) 정상 JSON 객체로부터 summary, concepts, relations를 온전하게 파싱해야 함
  7. Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트 parseAnalysisResponse (문서 전체 분석 결과 파싱) 코드펜스로 감싸진 분석 결과도 안전하게 파싱해야 함
  8. Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트 parseAnalysisResponse (문서 전체 분석 결과 파싱) JSON 형식이 깨진 경우 QuizParseError를 throw해야 함
  9. Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트 parseAnalysisResponse (문서 전체 분석 결과 파싱) summary가 문자열 배열인 경우 줄바꿈(\n)으로 연결하여 하나의 문자열로 반환해야 함
  10. Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트 parseAnalysisResponse (문서 전체 분석 결과 파싱) thinking 블록이 포함되어 있어도 text 블록만 찾아 정상 파싱해야 함
  11. Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트 parseAnalysisResponse (문서 전체 분석 결과 파싱) 개념 이름 기준 중복을 제거해야 함
  12. Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트 parseAnalysisResponse (문서 전체 분석 결과 파싱) 개념 name이 빈 문자열이거나 20자를 초과하면 20자로 잘라내어 저장해야 함 (빈 문자열은 버림)
  13. Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트 parseAnalysisResponse (문서 전체 분석 결과 파싱) 개념 description이 60자를 초과하면 60자로 잘라내어 저장해야 함
  14. Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트 parseAnalysisResponse (문서 전체 분석 결과 파싱) 개념이 15개를 초과하면 상위 15개까지만 자르고 유지해야 함
  15. Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트 parseAnalysisResponse (문서 전체 분석 결과 파싱) from 또는 to가 유효한 개념 목록에 없거나 자기 루프(from === to)인 관계는 버려야 함
  16. Claude 요약 및 문서 분석 응답 파싱 - 단위 테스트 parseAnalysisResponse (문서 전체 분석 결과 파싱) relation의 weight가 0 미만이거나 1 초과이면 0~1 범위로 clamp되어야 함

### 23. __tests__/unit/textExtraction.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 7개
- **테스트 목록**:
  1. extractTextFromFileBuffer - 텍스트 추출 단위 테스트 txt 파일에서 텍스트를 올바르게 UTF-8로 추출해야 함
  2. extractTextFromFileBuffer - 텍스트 추출 단위 테스트 확장자에 점(.)이 포함된 .txt도 정상 처리해야 함
  3. extractTextFromFileBuffer - 텍스트 추출 단위 테스트 md (마크다운) 파일에서 텍스트를 올바르게 UTF-8로 추출해야 함
  4. extractTextFromFileBuffer - 텍스트 추출 단위 테스트 대소문자가 섞인 확장자(.Md, .TXT)도 정상 처리해야 함
  5. extractTextFromFileBuffer - 텍스트 추출 단위 테스트 지원하지 않는 형식(exe, bin 등)인 경우 빈 문자열을 반환해야 함
  6. extractTextFromFileBuffer - 텍스트 추출 단위 테스트 빈 버퍼(0바이트)인 경우 빈 문자열을 반환해야 함
  7. extractTextFromFileBuffer - 텍스트 추출 단위 테스트 손상되었거나 빈 PDF 버퍼인 경우 예외를 던지지 않고 빈 문자열을 반환해야 함

### 24. __tests__/unit/uploadLogic.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 11개
- **테스트 목록**:
  1. Upload Logic Unit Tests resolveUploadRecentViewState loading이 true이면 error나 docs 상태와 무관하게 "loading"을 반환한다
  2. Upload Logic Unit Tests resolveUploadRecentViewState loading이 false이고 error가 존재하면 "error"를 반환한다
  3. Upload Logic Unit Tests resolveUploadRecentViewState loading이 false이고 error가 없으며 문서가 0개이면 "empty"를 반환한다
  4. Upload Logic Unit Tests resolveUploadRecentViewState loading이 false이고 error가 없으며 문서가 1개 이상이면 "success"를 반환한다
  5. Upload Logic Unit Tests formatUploadDate null, undefined, 빈 문자열이면 "-"를 반환한다
  6. Upload Logic Unit Tests formatUploadDate 유효하지 않은 날짜 문자열이면 "-"를 반환한다
  7. Upload Logic Unit Tests formatUploadDate 유효한 날짜 문자열이면 한국어 날짜 형식으로 반환한다
  8. Upload Logic Unit Tests getUploadStatusBadge "done" 상태에 대해 "분석 완료" 배지를 반환한다
  9. Upload Logic Unit Tests getUploadStatusBadge "analyzing" 상태에 대해 "분석 중" 배지를 반환한다
  10. Upload Logic Unit Tests getUploadStatusBadge "failed" 상태에 대해 "실패" 배지를 반환한다
  11. Upload Logic Unit Tests getUploadStatusBadge "pending", "uploaded", null, undefined, 기타 미정의 상태에 대해 "대기 중" 배지를 반환한다

### 25. __tests__/unit/userValidation.test.ts
- **구분**: 단위 테스트
- **테스트 수**: 23개
- **테스트 목록**:
  1. validateNickname 정상: 한글 닉네임
  2. validateNickname 정상: 최대 20자
  3. validateNickname 정상: 1자 (최소)
  4. validateNickname 정상: 앞뒤 공백 trim 후 유효
  5. validateNickname 실패: 빈 문자열
  6. validateNickname 실패: 공백만 있는 문자열
  7. validateNickname 실패: 21자 이상
  8. validateNickname 실패: 문자열이 아닌 타입 (숫자)
  9. validateNickname 실패: null
  10. validatePasswordChange 정상: 올바른 비밀번호 변경
  11. validatePasswordChange 실패: 현재 비밀번호 빈 값
  12. validatePasswordChange 실패: 새 비밀번호 빈 값
  13. validatePasswordChange 실패: 새 비밀번호 7자 (8자 미만)
  14. validatePasswordChange 정상: 새 비밀번호 정확히 8자
  15. validatePasswordChange 실패: 현재 비밀번호와 새 비밀번호 동일
  16. validatePasswordChange 실패: 새 비밀번호와 확인 비밀번호 불일치
  17. getAvatarInitial - 첫 글자 추출 순수 함수 한글: 첫 글자를 정확히 반환
  18. getAvatarInitial - 첫 글자 추출 순수 함수 영문: 첫 글자를 대문자로 변환하여 반환
  19. getAvatarInitial - 첫 글자 추출 순수 함수 이모지: 서로게이트 페어가 깨지지 않고 온전한 첫 이모지 문자 반환
  20. getAvatarInitial - 첫 글자 추출 순수 함수 앞뒤 공백: 공백을 trim한 후 첫 글자 반환
  21. getAvatarInitial - 첫 글자 추출 순수 함수 빈 문자열 및 공백만 있는 경우: 중립 표시(?) 반환
  22. getAvatarInitial - 첫 글자 추출 순수 함수 null 또는 undefined인 경우: 중립 표시(?) 반환
  23. getAvatarInitial - 첫 글자 추출 순수 함수 커스텀 defaultChar 지정 시 빈 입력에 해당 문자 반환

