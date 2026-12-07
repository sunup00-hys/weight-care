# 가족 AI 영어 성인 확장 — 검증 및 전달 기록

2026-12-07 KST. 학습자: youngsun. 기존 e709eca 기준(운동 탭 포함 최신 변경을 보존). 같은 사이트·Supabase 프로젝트·인증/RLS를 재사용한다. 별도 서버, 유료 서비스, 운영 학습 예시 행을 만들지 않았다.

## 실행한 검사

- Node 8개 테스트 파일 PASS: 기존 성장/칭찬/아이들 영어/수신함/API 핸들러/운동 기능과 신규 성인 계산 검사.
- 성인 계산: 서로 다른 문법/유창성 입력에서 아이들 종합 51.5점, 성인 종합 55.5점 확인. 필수 영역이 없으면 null, 자기평가 누락은 미평가, 따라 말하기 최고 단계는 제외, business/travel 독립률 분리, 지연 습득, 연속 일수, 가족 혼합 묶음 분리 확인.
- 실제 english_sandbox DB: 8개 성인 더미 기록(수업/최초 평가/프로필/커리큘럼/표현/단어/주간·월간 리포트)을 소유자 RLS 역할에서 수신/반영/조회. 성인 v2 거절, 본인 응답 없는 자신감 거절, 미반영 sync, 같은 날 복수 수업, 중복 ID, 버전 수정 보호, 삭제 재생성 방지, 다른 소유자 접근 차단, anon 실행 권한 부재 PASS. 테스트 트랜잭션은 ROLLBACK.
- 기존 아이들 DB 시나리오도 다시 PASS. 운영 영어 5개 테이블의 건수/전체 행 해시가 각 검사 전후 동일. 검사 후 운영 영어 records/inbox 각 0개, youngsun 운영 0개.
- RLS는 운영 및 sandbox의 영어 테이블 모두 유지. 성인 trigger는 각자의 스키마 함수만 참조. 관리자용 전송을 운영 연결로 사용하지 않았다.
- 로컬 실제 브라우저의 **DB 저장 없는 체험 화면**: 성인 JSON 검토·확인 반영, 독립률 50%, business 100%/travel 0%, business 확장 Lv.2/travel 미평가, 자신감 5/10·부담 7→4, 시간 미확인·1회/1일, 수업 달력 확인. 아이들 탭 수업 0회로 분리 확인. 이 체험 JSON은 브라우저 메모리에만 존재하며 API에 전송하지 않았다.
- 390px/768px iframe viewport 실제 레이아웃 검사: 사용 가능한 폭 375/753px에서 body scrollWidth도 각각 375/753px. 성인 메뉴·달력·리포트에서 가로 페이지 넘침 없음. 실제 Android 기기 전체 E2E를 대신한 것은 아니다. 스크린샷: images/adult-responsive.jpg.
- 기존 API Edge v3, 테스트 API Edge v2 ACTIVE; verify_jwt=true 유지. HTTP 핸들러의 인증/owner/receive/context는 mock transport 회귀 검사이며 새 실제 사용자 JWT를 사용한 성인 HTTP E2E와 구분한다.
- 프로젝트 공통 지침 7,292자(8,000자 이내), 아이들 v2 JSON Schema 파일 변경 없음. OpenAPI/성인 v3 Schema/문서/새 채팅 첫 메시지를 작성했다.

## 상태

| 항목 | 상태 | 범위 |
|---|---|---|
| GitHub 및 Pages 배포 | PASS | 구현 커밋 001da62, Pages #78 success 및 운영 주소 확인 |
| 성인 영어 사이트 개발 | PASS | 6개 메뉴, 성인 카드/분야별 독립률/확장/자기평가/7종 시계열+레이더/입력·수정·삭제 재사용 |
| DB 및 API 확장 | PASS | youngsun/v3, 기존 소유자 RLS·버전·수신함·tombstone 유지 |
| 기존 아이들 기능 유지 | PASS | v2 Schema 불변, 기존 JS/DB 회귀 통과 |
| 성인 더미 수업 검증 | PASS | JS 계산+실제 sandbox DB+체험 UI. 실제 ChatGPT 수업은 아님 |
| 실제 사용자 JWT 성인 HTTP E2E | PASS | 사용자 로그인 후 youngsun/v3 9개 항목 모두 통과; 2026-12-07 18:22:26 KST |
| 모바일 화면 | PASS | 390/768 반응형 브라우저 레이아웃. 실제 Android 기기는 NOT TESTED |
| ChatGPT 일반 Chat 자동 연동 | BLOCKED | 전용 인증 도구 미설치, Plus 사용자 정의 쓰기 경로 확인 안 됨 |
| ChatGPT 프로젝트 자동 연동 | BLOCKED | 해당 프로젝트에서 도구 호출한 증거 없음 |
| Android 음성 자동 연동 | NOT TESTED | 계정별 Live/도구 제공과 실제 호출 검증 필요 |
| 자동 연결 운영 전환 | BLOCKED | 실제 ChatGPT 격리 E2E 및 사용자 승인 전 전환하지 않음 |

구현 커밋: `001da62e65c58a577a068cffde535c2d833ef27f`. GitHub Actions Pages 실행 #78, run 47785826063: completed/success. 운영 growth.html에서 새 성인 영어 탭과 6개 메뉴 및 그래프 다중 선택을 체험 모드로 재확인했다. 백업 브랜치: backup/before-family-adult-20261207. 기존 건강/운동 변경은 유지했다.

배포된 english-test.html에서 실제 사용자 로그인도 시도했지만 화면에 `Invalid login credentials`가 표시됐다. 로그인 시도 자체는 FAIL이며 원인이 비밀번호라고 단정하지 않는다. 실제 세션 취득 및 성인 HTTP 전송 E2E는 NOT TESTED로 유지한다. 인증 우회·비밀값 출력·관리 도구를 이용한 대체 전송은 하지 않았다. 사용자가 열린 로그인 화면에서 직접 확인한 뒤 성인 v3 전체 검사를 이어갈 수 있다.

## 필요한 사용자 조작

- 가족 프로젝트 이름 변경, 공통 지침 교체 및 참고 파일 추가, 영선 과외방/성장관리방 새 채팅 생성은 docs/family-english-setup.md 순서로 진행한다. 이 환경에서 프로젝트 설정을 변경했다고 주장하지 않는다.
- 현재 FILE_IMPORT 모드: 결과 JSON 파일 다운로드 → 성인 영어 → GPT 결과 가져오기 → 파일 선택 → 검토 → 확인 저장. 보안 토큰은 채팅에 넣지 않는다.
- 실제 로그인 성인 더미 검사: english-test.html에서 성인 영어 v3 선택 → 더미 수업 전체 검증 → 결과 다운로드. 테스트 수치는 운영 성장 그래프에 포함되지 않는다.

## 남은 연결 조건과 기존 보안 알림

최신 공식 문서는 full MCP 쓰기 연결을 Business/Enterprise/Edu 웹으로 안내한다. 프로젝트와 Live는 계정에 제공되는 앱을 사용할 수 있지만, 이를 전용 MCP 등록 가능으로 확대 해석하지 않는다. 실제 계정 메뉴와 등록 권한이 확인될 때만 기존 API 앞에 최소 권한 OAuth/MCP를 구성한다. HTTP API를 MCP URL로 등록하지 않는다. 요금제 변경만으로 프로젝트/음성/자동 전송을 보장하지 않는다.

Supabase security 검사에는 작업 전부터 존재한 `auth_leaked_password_protection` warning이 남아 있다. 이번 변경으로 생긴 새 보안 경고는 없다. 기존 로그인 정책을 임의 변경하지 않았다. 안내: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection .

공식 근거:
- https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
- https://help.openai.com/en/articles/20001274-chatgpt-voice

## 재현 명령

```sh
node --experimental-strip-types --test tests/*.test.mjs
node scripts/build-english-adult-db-test.mjs
```

두 번째 명령이 만든 /tmp/english-adult-db-test.sql을 관리 연결에서 실행하면 영어 운영 테이블 해시 비교와 격리 데이터 전체 롤백을 포함한 DB 검사가 수행된다. 관리 연결 검사는 실제 프로젝트 인증 도구 테스트가 아니다.

## 실제 사용자 성인 E2E 최종 통과

2026-12-07 18:22:26 KST. 사용자가 로그인 후 제출한 TEST ONLY 결과의 learner=youngsun, run_id=b5ccfc93-893f-4426-8318-f71fcb059c27을 확인했다. context, received/applied, status, 동일 ID 중복 방지, 다른 학습자 분리, 대기 sync, 사용자 수정 보호, 삭제 재생성 방지, 비인증 HTTP 401의 9개 단계 모두 passed다. 수업 1회·12분·80점·독립 완성률 50%가 유지됐다. 앞선 로그인 실패는 복구 전 이력이며 현재 성인 브라우저 HTTP 검증은 PASS다.

서버 별도 재조회: 해당 실행의 가상 성인 수업 1개·12분, 운영 records의 test: ID 0개, 운영 inbox의 test: ID 0개, youngsun 운영 기록 0개. 이는 가상 fixture 점수이며 영선의 실제 영어 진단 결과가 아니다. 실제 사용자 세션을 사용한 사이트↔API 검증 성공으로 갱신하며, ChatGPT 프로젝트/일반 Chat/Android 음성 자동 전송은 여전히 BLOCKED/NOT TESTED다. 운영 자동 연결 전환 승인을 받은 것으로 간주하지 않는다.
