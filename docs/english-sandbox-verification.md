# 격리 테스트 검증 기록

검사일: 2026-12-07 KST.

| 구분 | 결과 | 근거/한계 |
|---|---|---|
| 테스트 스키마/API 설치 | 완료 | english_sandbox, english-learning-test-api v1, JWT 검증 유지 |
| 실제 DB context → 수신 → 반영 → 상태 | 통과 | 소유자 RLS 역할로 트랜잭션 내 수행; 종료 시 테스트 fixture도 ROLLBACK |
| 동일 ID 재전송 | 통과 | 동일 수신 ID, 신규 저장 0개, 수업 1회·12분 유지 |
| 부모 수정 보호·삭제 재생성 방지 | 통과 | 변경 재전송 conflict, 삭제 재전송 deleted |
| 다른 사용자 접근·익명 권한 | 통과 | 다른 auth.uid 실행 접근 거절; anon 실행/스키마 접근 권한 없음 |
| 운영 영어 데이터 보존 | 통과 | 영어 5개 운영 테이블 건수와 전체 행 해시가 검사 전후 동일 |
| 실제 HTTP 비인증 접근 | 통과 | 배포 API에 인증 없는 POST: HTTP 401 |
| HTTP 핸들러·기존 기능 회귀 | 통과 | Node 6개 테스트 파일; HTTP 양성 시나리오는 mock transport |
| 실제 사용자 JWT HTTP 전체 E2E | 대기 | 전용 테스트 페이지에서 기존 사용자 로그인 필요 |
| 실제 사이트 테스트 통계·차트 표시 | 대기 | 로그인 후 실행 결과 확인 필요 |
| 프로젝트 인증 도구 호출 | 미검증 | 전용 영어 OAuth/MCP 도구 미등록; HTTP API를 MCP 주소로 등록하지 않음 |
| Android 음성 도구 호출 | 미검증 | 웹 API/DB 검사로 대체 판정하지 않음 |

검사 스크립트: `node scripts/build-english-sandbox-test.mjs`로 SQL 생성 후 관리 연결에서 실행. 운영 데이터는 읽기 비교만 하며 테스트 변경은 모두 트랜잭션 안의 별도 스키마에서 수행하고 롤백한다. 실제 사용자 로그인 E2E와 관리 연결의 RLS 역할 검사는 구분한다.

회귀 검사: `node --experimental-strip-types --test tests/*.test.mjs`.

격리 트리거의 함수 스키마는 명시적으로 english_sandbox로 한정한다. 초기 격리 검사에서 트리거가 운영 함수를 해석하는 문제를 발견하여 별도 migration으로 수정했으며, 실패 검사는 롤백되었다. 수정 후 운영 테이블 전체 해시 동일 및 삭제 보호 시나리오 통과를 확인했다.
