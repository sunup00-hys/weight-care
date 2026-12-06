# AI 영어 격리 테스트

2026-12-07 KST. 기준 운영 구현: `3f8fa2591d359075368116668514a4ba065065e1`.

## 분리 범위

- 별도 화면: `english-test.html`. 운영 `growth.html` 및 운영 통계 코드는 변경하지 않는다.
- 별도 API: `https://mwwzfrslmqhcgywnhrir.supabase.co/functions/v1/english-learning-test-api`.
- 별도 비공개 DB 스키마: `english_sandbox`. 기존 프로젝트 내부의 논리적 격리이며 별도 서버나 개발 브랜치는 아니다.
- 운영 데이터를 복제하지 않는다. 동일 Supabase Auth, 사용자별 RLS, 사용자 JWT 검증을 유지한다. 익명 실행은 허용하지 않는다.
- 모든 더미 입력은 `test_only:true`, `is_example:true`, 레코드별 `is_example:true`, `test:<run_id>:` ID를 사용한다. 운영 JSON 가져오기는 예시 데이터를 거절한다.
- 전용 공개 RPC는 SECURITY INVOKER이며 자신의 테스트 실행만 접근한다. 내부 처리 함수와 트리거도 모두 테스트 스키마를 참조한다. 테스트 스키마를 PostgREST 노출 스키마에 추가하지 않는다.

## 실행

1. 배포된 `english-test.html`을 열고 기존 성장관리 계정으로 로그인한다. 비밀번호나 토큰을 채팅에 제공하지 않는다.
2. **더미 수업 전체 검증**을 누른다. 별도 실행 ID가 생성된다.
3. 빈 context → 더미 수신/최종 반영 → status → 화면 표시 → 동일 ID 재전송을 확인한다.
4. 가상 학습자 A는 최종 1회·12분·80점·독립 완성률 50%여야 한다. 재전송 후에도 횟수와 시간이 증가하지 않아야 한다.
5. 추가로 학습자 분리, 수신 대기 후 sync, 부모 수정 충돌, 삭제 후 재생성 방지, 비인증 401을 확인한다.
6. 검증 결과 JSON을 내려받을 수 있다. 결과에는 인증 토큰을 포함하지 않는다.

한 사용자당 테스트 실행은 20개로 제한한다. 테스트 기록은 테스트 스키마에만 남는다. 현재 화면에는 실행 삭제 기능이 없으며 테스트 정리는 운영 테이블과 분리하여 관리자가 수행한다. 운영 학습 기록으로 이관하지 않는다.

## 테스트 API

모든 요청은 POST JSON, 기존 사용자 `Authorization: Bearer <session>` 헤더 및 `test_only:true`가 필요하다. 인증 토큰을 지침·대화·GitHub에 넣지 않는다.

| action | 추가 필드 | 기능 |
|---|---|---|
| start | 없음 | 자신의 테스트 실행 생성 |
| context | run_id, child | 한 가상 학습자의 이전 테스트 기록 |
| receive | run_id, bundle, defer_processing? | 예시 표시 검증 후 테스트 수신/반영 |
| status | run_id, child? | 테스트 수신함·최종 기록·계산 통계 |
| sync | run_id, child?, retry? | 해당 실행의 미반영 수업 처리 |
| edit | run_id, record | expected_version을 사용한 테스트 수정 |
| delete | run_id, id, child, version | 테스트 수업 삭제와 tombstone 보호 |

`child`는 기존 규격과의 호환을 위해 `seojun` 또는 `chaewon`을 사용하지만 화면에서는 가상 학습자 A/B로 표시한다. 데이터 저장 위치가 운영과 다르다.

## ChatGPT 프로젝트는 별도 검증

이 HTTP URL은 MCP 서버 주소가 아니다. 테스트 페이지 성공은 프로젝트·음성 모드에서의 인증 도구 호출 성공을 의미하지 않는다. 프로젝트 전용 OAuth/MCP 도구가 실제로 등록되어 있고 해당 환경에서 제공되는 경우에만 호출을 검증한다. 현재 전용 도구는 등록되지 않았으며 실제 프로젝트/Android 음성 호출은 미검증이다. 관리용 Supabase SQL 연결을 학생 프로젝트의 최소 권한 연결로 대신 사용하지 않는다.

공식 지원 범위 확인: https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt . 요금제, 앱 제공 범위, 프로젝트/음성별 지원을 각각 확인해야 한다. JSON 예비 가져오기는 계속 유지한다.
