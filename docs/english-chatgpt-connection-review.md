# ChatGPT 영어 자동 연동 확인 결과

기준일: 2026-12-07 KST. 운영 전환하지 않음. 비용 발생 작업 없음.

## 결론과 현재 계정 확인 범위

기존 브라우저 더미 E2E 9개 항목은 통과했다. 이는 프로젝트에서 시작한 수업 전송 검증이 아니다. 현재 세션에 english_context / english_receive / english_status / english_sync 도구는 제공되지 않는다. 연결 설정 조회는 `서준 채원 AI 영어 is not installed`를 반환했다. 이름을 기준으로 한 조회이므로 다른 이름의 모든 연결이 없다는 증거로 확대하지 않는다. 플러그인 검색에서도 이 시스템용 인증 연결은 식별하지 못했다. 관리용 Supabase 연결로 대체 저장하지 않았다.

공식 문서상 full MCP(쓰기 포함) 사용자 정의 연결은 ChatGPT Business, Enterprise/Edu의 웹에서 제공된다. Pro는 읽기/fetch 연결이 별도로 안내되지만 Plus용 사용자 정의 MCP 쓰기 등록은 지원 근거가 없다. 현재 Plus 계정 웹의 실제 등록 메뉴는 아직 관찰하지 못했으므로 계정별 예외 제공 여부는 NOT TESTED다. 사용자에게 Plugins 또는 앱의 `+ → Add custom MCP server` 메뉴 유무를 확인 요청했다.

지원되는 연결 환경이 확인될 때만 어댑터를 구현하라는 요청에 따라, 이번에는 MCP/OAuth 서버를 새로 배포하거나 등록하지 않았다. HTTP API를 MCP 서버로 등록하지 않는다. OAuth 엔드포인트와 토큰 저장소가 존재한다고 가정하지 않는다. 따라서 아래 도구 이름은 요구사항이며 실제 등록 주소/호출 계약이 아니다.

## 지원 범위

| 환경 | 공식 문서 | 이 영어 시스템의 실행 확인 |
|---|---|---|
| 일반 Chat | 계정에 제공된 앱을 사용 가능; 사용자 정의 쓰기 MCP는 별도 요금제/권한 조건 | 전용 도구 미설치, 호출 BLOCKED |
| 프로젝트 Chat | Plus를 포함해 연결된 앱 사용 지원 | 해당 프로젝트 내부 도구 목록/실제 호출 NOT TESTED |
| Android Live | 계정에서 사용 가능한 플러그인 사용 지원; 승인 필요 시 화면에서 승인 | 실제 기기 Voice 종류·영어 도구 호출 NOT TESTED |
| 음성 종료 후 텍스트 | Voice in Work에서 이미 실행 중인 작업은 텍스트에서 계속될 수 있음 | 일반 프로젝트에서 앱 종료만으로 새 저장 작업이 시작된다는 보장은 없음 |
| 종료 자동 전송 | 도구와 실행 환경이 있어야 함; 앱 권한/문맥에 따라 승인 또는 차단 가능 | 인증 도구 미등록으로 BLOCKED |

음성 지원 자체와 사용자 정의 서버 등록 권한은 다른 조건이다. 요금제만 바꾸면 프로젝트·Android·자동 저장이 모두 된다고 안내하지 않는다. 음성에서 말로 하는 승인은 화면 승인을 대체하지 않는다.

## 최종 요청 항목별 상태

PASS는 실행 증거가 있는 범위, BLOCKED는 선행 조건 부족, NOT TESTED는 미실행이다. 현재까지 재현 후 수정된 receive 오류는 기존 검증 문서에 남아 있으며 수정 후 검사가 통과했다. 이번 검토에서 새로운 호출 FAIL을 만들거나 숨기지 않았다.

| 항목 | 상태 | 증거 및 한계 |
|---|---|---|
| Plus 계정 전용 MCP 쓰기 지원 | BLOCKED | 공식 지원 경로 미확인; 실제 계정 메뉴 NOT TESTED |
| OAuth/MCP 어댑터 구현 | BLOCKED | 지원되는 등록 환경 확인 전 구현하지 않음 |
| 실제 사용자 인증 | PASS / NOT TESTED | 사이트 Supabase 로그인 PASS; 프로젝트 OAuth는 NOT TESTED |
| 일반 Chat 전용 도구 호출 | BLOCKED | 현재 세션에 영어 도구 없음 |
| 프로젝트 Chat 전용 도구 호출 | NOT TESTED | 프로젝트 내부에서 호출한 증거 없음 |
| Android 음성 전용 도구 호출 | NOT TESTED | 실제 음성 세션 미실행 |
| 더미 수업 자동 평가 | NOT TESTED | 3분 수업 미실행; 기존 fixture 점수는 AI 자동 평가가 아님 |
| 더미 수업 자동 전송 | BLOCKED | 브라우저 전송과 프로젝트 자동 전송을 구분 |
| 서버 최종 반영 | PASS | 기존 인증된 브라우저 더미 테스트 received/applied 성공 |
| 사이트 화면 반영 | NOT TESTED | status 응답/화면 갱신 코드 확인; 완료 후 렌더링 시각 검사 미완료 |
| 중복 저장 방지 | PASS | 같은 ID 재전송 뒤 수업 1회·12분 유지 |
| 운영 데이터 보호 | PASS | 기존 실제 검사 시 운영 영어 records/inbox 각 0건; 더미는 별도 스키마 |
| 모바일 화면 검증 | NOT TESTED | 사용자 Android 로그인/실행/결과 내보내기는 확인; 완료 후 그래프/기록 화면 시각 검사 미완료 |

## 현실적인 대안과 비용

1. **현재 Plus와 기존 사이트 유지:** 수업 결과 JSON 파일을 내려받은 뒤 AI 영어 → GPT 결과 가져오기 → JSON 파일 선택 → 검토 → 저장. 복사·붙여넣기는 필요 없다. 파일 생성 가능 여부는 해당 채팅의 도구에 따라 다르며, 파일 생성이 불가능하면 기존 JSON 붙여넣기를 사용한다. 서버는 아직 전송되지 않은 프로젝트 대화를 조회하지 못한다. 이 경로는 자동 전송이 아니다. 추가 유료 서비스는 도입하지 않는다.
2. **현재 계정에 실제 custom MCP 메뉴가 예외 제공되는 경우:** 메뉴/권한을 확인한 뒤에만 테스트 전용 OAuth/MCP를 설계·구현한다. 기존 사용자 로그인과 RLS를 통과하는 서버 측 토큰 관리, 최소 읽기/쓰기 범위, 승인, test run 제한, context/receive/status/sync만 노출한다. 제공 여부와 프로젝트에서의 호출 가능성을 각각 검증한다.
3. **새 custom GPT Actions:** 현재 공식 문서는 개인 Plus/Pro 신규 GPT 생성·게시 불가 및 GPT 전환 일정을 안내하므로 신규 Actions GPT를 확실한 우회 경로로 제안하지 않는다.
4. **사이트 자체 음성 과외:** Realtime API 기반 음성 세션, 서버 측 도구 호출, 수업 상태/종료 감지, 결과 구조화, 수신 재시도, 영수증 확인을 새로 개발할 수 있다. 장기 API 키는 서버에만 두고 브라우저에는 단기 세션 자격만 제공한다. ChatGPT 프로젝트 자체가 아니라 별도 수업 화면이 된다. 초기 개발과 기기 테스트가 필요하고, API 사용량·서버 사용량 비용이 별도로 발생한다. ChatGPT와 API 청구는 별개이며 프로모션 크레딧은 계정별로 확인한다. 승인 전 유료 호출·계정 변경·서비스 생성은 하지 않는다.

별도 서비스 비용 산식: 월 수업 수 × 실제 분량/토큰 사용량 × 선택 모델 단가 + 텍스트 평가 비용 + 서버 초과 사용료. 예를 들어 두 아이 각 하루 15분, 월 30일이면 총 수업 900분이나 이를 오디오 토큰으로 임의 환산하지 않는다. 승인된 짧은 측정 세션으로 입력/출력 사용량을 확인한 뒤 월 예상액을 산출한다. 개발비는 인력/범위가 정해지기 전 확정하지 않는다. 구독 변경이나 결제는 수행하지 않았다.

## 이후 진행 조건

실제 등록 가능한 계정 메뉴 확인 → 테스트 전용 최소 권한 연결 구현 → 일반 Chat에서 도구 검색/인증 → 프로젝트 내부에서 3분 더미 수업과 실제 도구 호출 → 수신/반영/상태/중복/운영 분리 확인 → Android Live 별도 검사 → 모바일 결과 화면 확인 → 학부모의 운영 전환 승인. 이 순서의 미완료 단계를 건너뛰지 않는다.

등록 메뉴가 없으면 현재 Plus 프로젝트 자동 전송은 BLOCKED로 유지하고 파일 가져오기를 사용한다. 요금제 변경 또는 별도 과외 서비스 개발은 사용자가 선택하고 비용에 동의한 이후에 진행한다.

## 공식 근거

- 사용자 정의 MCP 지원/승인/웹 등록: https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
- 프로젝트 앱 사용: https://help.openai.com/en/articles/10169521-projects-in-chatgpt
- Live 음성 앱/화면 승인/Work 후속 처리: https://help.openai.com/en/articles/20001274-chatgpt-voice
- 신규 GPT 생성 제한: https://help.openai.com/en/articles/8554397-creating-and-editing-gpts
- 별도 음성 서비스 기술: https://developers.openai.com/api/docs/guides/realtime
- 모델 사용 단가: https://developers.openai.com/api/docs/pricing
- 별도 API 청구: https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform
