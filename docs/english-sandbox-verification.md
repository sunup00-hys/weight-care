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
| 실제 사용자 JWT HTTP 전체 E2E | 통과 | 08:48:35 KST 브라우저 실행 결과 9개 단계 모두 passed; DB 최종 상태 재확인 |
| 실제 사이트 테스트 통계·차트 표시 | 상태 응답 검증 통과 | 테스트 페이지가 status로 화면을 갱신; 로그인 후 완료 화면의 시각적 검사는 별도 미확인 |
| 프로젝트 인증 도구 호출 | 미검증 | 전용 영어 OAuth/MCP 도구 미등록; HTTP API를 MCP 주소로 등록하지 않음 |
| Android 음성 도구 호출 | 미검증 | 웹 API/DB 검사로 대체 판정하지 않음 |

검사 스크립트: `node scripts/build-english-sandbox-test.mjs`로 SQL 생성 후 관리 연결에서 실행. 운영 데이터는 읽기 비교만 하며 테스트 변경은 모두 트랜잭션 안의 별도 스키마에서 수행하고 롤백한다. 실제 사용자 로그인 E2E와 관리 연결의 RLS 역할 검사는 구분한다.

회귀 검사: `node --experimental-strip-types --test tests/*.test.mjs`.

## 수정 후 실제 브라우저 재검증

2026-12-07 08:48:35 KST, 실행 `0ec81ce0-af73-48fa-8cb3-2e2080de3de1`. 사용자가 테스트 페이지에서 기존 계정으로 실행한 결과 JSON의 9개 단계가 모두 passed였다. context 빈 기록, received=true/applied=true, status 수업 1회·12분·80점·독립 완성률 50%, 동일 ID 재전송 후 횟수/시간 불변, 가상 학습자 분리, 대기 수업 sync, 부모 수정 보호, 삭제 재생성 방지, 비인증 HTTP 401을 확인했다.

DB도 별도로 조회하여 해당 가상 학습자 A의 최종 수업 1개·12분, 수신함 applied/deleted 상태, 운영 영어 records/inbox 각각 0개를 확인했다. 사용자 모바일 화면에서 실제 렌더링된 완료 후 차트/레이아웃은 첨부 JSON만으로 시각 검증했다고 주장하지 않는다. 프로젝트/음성 도구 호출은 이 결과로 검증되지 않는다.

## 첫 실제 사용자 HTTP 검사와 수정

사용자가 내려받은 실행 `a10f2d92-0645-47c6-a879-457dc7b4aca4`의 결과(2026-12-07 08:43:56 KST): context 성공, receive 후 process는 `수신 기록이 없습니다.`로 실패. 테스트 수신함에는 received 상태로 안전하게 남았고 운영 학습 기록은 0개였다.

원인: 수신과 처리 RPC는 별도 HTTP 트랜잭션이다. 처리 함수의 SELECT FOR UPDATE는 UPDATE RLS도 검사하는데, 기존 코드는 트랜잭션별 write guard를 조회 이후에 설정했다. 같은 트랜잭션에서 수신 직후 처리한 최초 DB 검사는 이를 놓쳤다.

수정: `english_process_request_boundary.sql`로 운영/격리 process 함수의 인증 검사 직후, 행 잠금 전에 기존 transaction-local write guard를 설정했다. 사용자 소유권 RLS, SECURITY INVOKER, JWT 검증과 권한은 그대로 유지했다. 테이블 및 정책을 변경하지 않았다.

회귀 SQL은 매번 process 전에 guard를 비워 새 HTTP 요청 조건을 재현하도록 보강했다. 수신/반영, 반복 ID, 부모 수정, 삭제 보호, 사용자 분리 및 운영 전체 행 해시 불변 검사가 통과했다. 기존에 받은 더미 수업은 별도 트랜잭션/소유자 RLS 역할 검사로 테스트 스키마에만 applied 처리했다(수업+평가 2레코드). 실제 사용자 브라우저에서 전체 재실행 결과는 추가 확인이 필요하다.

격리 트리거의 함수 스키마는 명시적으로 english_sandbox로 한정한다. 초기 격리 검사에서 트리거가 운영 함수를 해석하는 문제를 발견하여 별도 migration으로 수정했으며, 실패 검사는 롤백되었다. 수정 후 운영 테이블 전체 해시 동일 및 삭제 보호 시나리오 통과를 확인했다.
