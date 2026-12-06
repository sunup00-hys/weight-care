# AI 영어 v2 구현·검증 결과

기준일: 2026-12-07 KST. 변경 전 main: 796e617831e4ccf78749547dd7a64923190f61db.
백업: backup/english-before-sync-v2-20261207.

## 완료 범위

기존 6개 영어 메뉴를 유지하고 수신함, 날짜별 조회·처리, 선택 아이/전체 일괄 동기화, 로그인·탭 진입 자동 동기화(60초 중복 호출 제한), 오류 재처리, 수정 충돌 비교, 삭제 tombstone을 추가했다. 원본 수신과 최종 반영을 분리하며 관련 최종 기록은 하나의 서브트랜잭션으로 처리한다. JWT 인증 HTTP API english-learning-api version 2를 운영 Supabase에 배포했다. API와 사이트 기능은 현재 사용자의 인증·RLS를 따른다.

새 평가 기준: 일일 4개 영역 30/30/25/15 가중평균, 장기 6개 영역 기존 가중평균, 문장 재시도 중복 제외, 최소 독립 성공 3회와 학습 7일 이후 성공 근거, 미확인 수업 시간 null, 정상/중도 종료 구분, 학습 완료/습득 완료 구분, 주차별 진행률, 레이더 비교 선택, 최초/직전 변화 지표.

## 시나리오별 검증

| 시나리오 | 확인 범위·결과 |
|---|---|
| 1. ChatGPT 수업 종료 후 자동 전송 | 미완료: 프로젝트용 OAuth 앱/MCP 전송 도구가 연결되지 않음. 서버 receive→apply는 실제 DB에서 통과 |
| 2. 임시 저장 성공·최종 실패 | 실제 DB 통과: 유효한 식별 정보의 수업과 습득 근거 부족 항목을 전송해 실패 유도. 최종 기록 전체 롤백, 수신 원본 유지 |
| 3. 날짜·아이 선택 후 가져오기 | DB 날짜 필터 동기화 통과. 화면 날짜/아이 선택·가져오기 버튼 체험 검증 |
| 4. 미반영 일괄 가져오기 | 실제 DB sync RPC 통과. 선택 아이/전체 UI 및 controller 호출 테스트 |
| 5. 사이트 접속 자동 동기화 | 로그인 refresh·탭 진입 연결 구현, controller 60초 제한 테스트 통과. 실제 사용자 로그인 UI 세션에서의 종단 검증은 미수행 |
| 6. 동일 수업 중복 전송 | 실제 DB 통과: 동일 receipt 반환, 최종 수업 1건 유지 |
| 7. 같은 날짜 복수 수업 | 실제 DB 통과: 별도 ID 두 수업 유지 |
| 8. 중도 종료 | 실제 DB 필드 저장 통과. 브라우저 입력·검토·달력·상세 체험 검증 |
| 9. 네트워크 오류·재전송 | HTTP handler mock fetch로 수신 후 네트워크 실패/receipt 유지 테스트 통과. 실제 사용자 네트워크 단절 테스트는 미수행 |
| 10. 부모 수정 보호 | 실제 DB 통과: 기존 applied receipt 재처리와 새 원본 revision 모두 부모 수정 덮어쓰기 방지 |
| 11. 삭제 수업 재생성 방지 | 실제 DB 통과: tombstone, 후속 전송 deleted, 최종 기록 미생성 |
| 12. 아이·소유자 분리 | 같은 아이 수신 계약·조회 필터 구현. 실제 DB에서 다른 auth.uid의 수신함/tombstone/로그 접근 차단 확인 |
| 13. 이전 학습 조회 | context HTTP handler mock 통과. DB 최종 기록 조회와 사용자 JWT 기반 필터 확인. 실제 ChatGPT 도구 호출은 미연결 |
| 14. 성장 그래프 갱신 | 가중평균·누락 영역·기준 비교·독립 분모·재시도·습득 시점 단위 테스트 통과. 수업 반영 후 화면 집계 체험 검증 |
| 15. JSON 예비 가져오기 | 기존 검토·파일/붙여넣기 유지. 복수 수업 분할·원자적 연관 반영 테스트 통과 |
| 16. 모바일·태블릿 | 390/768 iframe viewport에서 새 6개 메뉴·일괄 대상 선택·가져오기 UI 가로 넘침 확인 |
| 17. 기존 성장·칭찬 기능 | 기존 회귀 테스트 통과. DB 성장 35, 일일 체크 9, 칭찬 10건 유지 |
| 18. 비인증 차단 | 운영 Edge API 무인증 요청 401. DB anon 테이블 조회/RPC 실행 권한 없음. 소유자 RLS 실제 트랜잭션 검증 |
| 추가: 원본 보관 | 실제 DB에서 정상 반영 30일 경과 원본 제거, 실패 원본 90일 경과 resend_required와 원본 제거 확인 |

운영 DB 테스트는 단일 트랜잭션 내 실제 authenticated 역할과 소유자 컨텍스트를 적용하고 마지막에 ROLLBACK했다. 영속 영어 최종 기록·수신함·tombstone·동기화 로그 모두 0건 확인. 테스트용 학습 결과를 운영 기록으로 남기지 않았다. 이전 작업에서 거절됐던 CRUD 롤백 테스트와 달리 이번 v2 테스트는 실행·통과했다.

## 실행한 자동 검사

- node tests/english.test.mjs
- node tests/english-sync.test.mjs
- node --experimental-strip-types tests/english-api.test.mjs
- node tests/child-activity.test.mjs
- Node 구문 검사와 git diff --check
- scripts/build-english-sync-db-test.mjs가 생성한 롤백 SQL을 실제 Supabase에서 실행
- Supabase 보안 진단: 새 영어 스키마 관련 지적 없음. 기존 MyAir 토큰 RLS 정책 없음(INFO), 유출 비밀번호 보호 미설정(WARN)은 기존 범위로 유지

## 자동 연동의 제한

공식 ChatGPT 안내(2026-12-07 확인)는 full custom MCP를 Business/Enterprise/Edu, 연결 설정을 web 대상으로 설명한다. 사용자의 개인 Plus 프로젝트에 이 사이트용 OAuth 앱/MCP 도구를 등록한 상태가 아니다. 인증 HTTP API 배포는 그 연결을 대신하지 않는다. Plus의 프로젝트 채팅/음성에서 수업 종료 자동 전송을 검증하지 않았으며 완료로 보고하지 않는다. 프로젝트 대화 직접 조회도 제공하지 않는다. 서버 수신 기록이 없다는 이유로 ‘수업 미실시’나 ‘전송 실패’를 추정하지 않는다.

현실적인 현재 경로: 수업 종료 때 GPT가 결과를 자동 구조화 → 부모가 JSON 전체를 한 번 가져오기 → 서버 수신/검증/반영·이후 동기화 자동 처리. 이후 지원되는 계정·앱 환경에서 최소 범위 OAuth/MCP 어댑터를 추가하고 실제 프로젝트 음성에서 context/receive/status 종단 테스트가 필요하다.

공식 출처:
https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
https://help.openai.com/en/articles/20001274-chatgpt-voice
https://help.openai.com/en/articles/10169521-projects-in-chatgpt
