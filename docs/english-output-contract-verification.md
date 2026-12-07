# 가족 영어 신규 출력 정합성 검증 — 2026-12-07

프로젝트 첨부의 구버전 차이는 사용자가 제공한 실제 점검 결과를 근거로 했다. 이 환경에서 ChatGPT 프로젝트 지침·첨부 파일을 직접 수정하거나 최신 프로젝트 내용을 열람했다고 주장하지 않는다. 기준 저장소 f4d2816에서 실제 schema/importer/API/DB 함수를 대조했다.

## 수정 및 호환

1. family-english-project-instructions.md와 기존 english-teacher-project.md 내용을 같은 가족 통합 최종본으로 정리했다. 7,880자다. FILE_IMPORT 유지, 최초 요청 전 준비만, 운영 전환 별도 확인을 명시했다.
2. 신규 스키마 english-gpt-output.schema.json은 아이들 v2만, adult-english-gpt-output.schema.json은 youngsun/v3만 허용한다. 두 파일은 output_contract=family-gpt-v1과 정확히 한 lesson, 같은 학습자, 최대 100개를 요구한다.
3. 기존 english-output.schema.json(enum 1/2)과 adult-english-output.schema.json은 바이트 변경 없이 유지했다. 과거 필드 누락을 보완하려고 기록을 수정하거나 평가 근거를 생성하지 않는다.
4. 신규 출력만 요청된 완료/시각/근거/평가 버전/문장 및 시도 ID/다음 목표/성인 확장 단계 필드를 필수화했다. 실제 scores 영역은 여전히 선택이며 {} 허용, 시도/문장 배열은 [] 허용, 불명확한 시각·시간·확장 단계는 null 허용이다.
5. 사이트 importer와 HTTP API가 신규 계약 표시를 확인하고, 수신 DB에서도 엄격 record shape를 검사한다. 테스트 수신 RPC도 계약 표시를 유지한다. 버전 없는 기록을 임의 최신 평가로 바꾸지 않는다.
6. confidence 숫자/true 및 전부 null/false를 양방향 검사한다. 기존 행은 건드리지 않고 새로운 잘못된 자기평가 쓰기만 거절한다.
7. 일일 4영역이 없으면 공식 계산은 null. 과거 achievement 원문 자체는 보존한다. 아이들/성인/분야별 6영역 가중치는 기존 구현이 지침과 같음을 확인했다.
8. 삭제 ID tombstone 외에 같은 소유자·학습자·날짜·전체 내용인 삭제 복제본을 새 ID로 다시 넣는 행위를 DELETE audit 근거로 차단했다. ID와 내용까지 전부 바뀐 기록의 실제 수업 동일성은 원천 세션 식별자 없이는 완전 판별하지 못한다.
9. receive의 수신 전용 응답도 received=true, applied=false로 명확히 했다. 요청 child와 bundle child가 다르면 거절한다. HTTP API는 MCP가 아니며 관리용 SQL은 테스트/점검에만 사용했다.

## 실행 결과

| 검사 | 결과 |
|---|---|
| Node 테스트 9개 파일 및 JSON Schema Python 검사 | PASS |
| 모든 요청된 필수 필드 누락 시 거절 | PASS — 필드별 삭제 검사 |
| 아이들 신규 v1, 성인 v2, 아이들 v3 거절 | PASS — 기존 v1 가져오기는 허용 |
| 한 학습자·lesson 1개·100개 한도 | PASS — strict schema/JS/API 및 기존 DB 수신 로직 |
| 빈 평가 맵·미확인 null·빈 시도 배열 | PASS — 미평가를 0점으로 생성하지 않음 |
| confidence 양방향 | PASS — JSON Schema·JS·격리 DB |
| 기존 아이들/성인 가중치 및 누락 영역 | PASS — 기존 및 신규 계산 테스트 |
| strict 아이들 v2 DB 수신/적용/중복/수정·삭제 보호 | PASS — sandbox 트랜잭션 롤백 |
| strict 성인 v3 DB 필수 누락/적용/sync/수정·삭제/다른 소유자 | PASS — sandbox 트랜잭션 롤백 |
| 삭제 수업을 동일 내용·날짜의 새 ID로 복제 | PASS — 실제 clone guard 오류 확인, 저장 행 없음 |
| 임의의 ID·내용 변경까지 같은 실제 수업 판별 | 제한 — 원천 세션 식별자 없음, 완전 탐지 보장 안 함 |
| API 인증 및 신규 누락/혼합 요청 거절 | PASS — HTTP 핸들러 mock transport 검사 |
| 새 엄격 계약의 실제 사용자 브라우저 전체 E2E | NOT TESTED — 이번 작업은 로컬/격리 검사만 실시 |
| ChatGPT 프로젝트·Android 자동 전송 | BLOCKED / NOT TESTED — FILE_IMPORT 유지 |
| 프로젝트 설정·첨부 교체 | 사용자 작업 필요 — 직접 변경하지 않음 |

운영 영어 records/inbox/history/tombstones는 모두 0건 그대로였고 sync_log는 6건 그대로였다. 5개 테이블의 검사 전후 전체 행 해시가 동일했다. 테스트는 기존 english_sandbox에서만 실행하고 롤백했다. 실제 수업을 진행하거나 운영 학습 기록을 생성·수정·삭제하지 않았다.

마이그레이션: english_gpt_output_contract.sql, english_test_preserve_output_contract.sql, english_deleted_lesson_clone_guard.sql. owner RLS와 SECURITY INVOKER 유지. 기존 auth_leaked_password_protection 경고는 작업 전후 동일하며 새 보안 경고 없음. 기존 경고 안내: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection .

기존 HTTP API Edge v4와 테스트 API Edge v3 ACTIVE, verify_jwt=true. GitHub/Pages 결과는 최종 답변에서 실제 확인한 커밋/워크플로로 구분한다. 자동 OAuth/MCP 연결을 배포한 것이 아니다.

재현: node --experimental-strip-types --test tests/*.test.mjs; node scripts/build-english-contract-db-test.mjs로 /tmp/english-contract-db-test.sql 생성 후 격리 검사를 실행한다. 스키마 재생성은 python scripts/build-english-schema.py, 신규 마이그레이션 소스 생성은 python scripts/build-english-contract-migration.py다. 마이그레이션은 이미 적용된 DB에 임의 재실행하지 않는다.
