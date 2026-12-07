> 최신 신규 GPT 출력과 프로젝트 첨부 교체는 [family-english-file-contract.md](family-english-file-contract.md)를 따릅니다. 기존 스키마 이름은 가져오기 호환용이며 신규 출력에는 엄격 스키마 2종과 output_contract=family-gpt-v1을 사용합니다. FILE_IMPORT 유지.

# English Learning API v2

Endpoint: `https://mwwzfrslmqhcgywnhrir.supabase.co/functions/v1/english-learning-api`

이 URL은 인증된 HTTP JSON API다. MCP 서버 URL이나 ChatGPT 프로젝트 대화 조회 URL이 아니다. 실제 사용자 JWT를 갖는 인증 클라이언트만 호출할 수 있다. 브라우저의 기존 Supabase 세션 또는 향후 OAuth 어댑터가 전달한 사용자 세션을 사용한다. 서비스 키나 토큰을 GPT 지침·대화·GitHub에 넣지 않는다.

## 인증과 작업

`POST`, `Content-Type: application/json`, `Authorization: Bearer <사용자 세션 JWT>`, 공개 apikey 헤더(게이트웨이가 요구할 경우). Edge gateway JWT 검증과 `/auth/v1/user` 검증을 모두 통과해야 한다. 요청의 user_id는 신뢰하지 않고 인증된 사용자로 조회한다. DB는 기존 auth.uid() 기반 소유자 RLS를 적용한다. 서비스 역할 키를 쓰지 않는다.

| action | 요청 | 처리 |
|---|---|---|
| receive | bundle, 선택 defer_processing | 수신함에 먼저 확정 저장한 뒤 기본적으로 최종 반영 시도 |
| sync | 선택 child, date, retry | 미반영 수업 처리, 실제 통계·동기화 시각 반환 |
| context | child 필수 | 아이별 최근/최초 평가, 레벨, 커리큘럼, 복습, 오답, 수업·미반영 상태 |
| status | 선택 child, date | 해당 수업 목록과 서버 수신·처리 상태 |

receive 묶음: `{schema_version:2,records:[lesson 한 개, 관련 item/assessment/curriculum/level/report...]}`. 한 아이만, 최대 100개 기록, 1MB 이하. 여러 수업은 각 묶음으로 나눈다. 사이트 JSON 예비 가져오기는 여러 lesson을 별도 묶음으로 나누며 추가 연관 항목은 첫 묶음에 포함한다. 연관 항목이 다른 수업에 속하면 수업별 JSON으로 전달한다. 최소 스키마를 읽을 수 없는 요청은 수신 전에 거절하고, 식별 가능한 수업의 데이터 형식 오류는 수신 상태 failed로 보관한다. 예시 데이터는 수신하지 않는다.

## 응답 규격

최종 반영 성공 (HTTP 200):
```json
{"ok":true,"received":true,"receipt":{"receipt_id":"UUID","lesson_id":"고유 ID","status":"received","received_at":"ISO8601","error":null},"result":{"receipt_id":"UUID","status":"applied","saved":3,"duplicates":0,"new_lesson":true},"applied":true}
```
형식 설명용 예다. saved는 연관 **기록** 수이고 new_lesson은 수업 신규 여부다. receipt는 수신 당시 상태, result는 최종 처리 상태다. 저장 성공 판정은 applied와 result.status를 본다.

수신만 완료 (defer_processing=true):
```json
{"ok":true,"receipt":{"receipt_id":"UUID","status":"received"},"applied":false}
```
수신 후 반영 실패 (HTTP 202):
```json
{"ok":false,"received":true,"receipt":{"receipt_id":"UUID"},"result":{"status":"failed","saved":0,"error":"검증 오류"},"applied":false}
```
수신 후 처리 호출 자체가 실패하면 `error`, `retryable:true`, receipt가 반환된다. 요청 자체가 서버에 도달하지 못한 네트워크 오류는 클라이언트가 receipt를 받지 못할 수 있으므로 같은 수업 ID로 status 조회 후 재전송한다. 무응답을 성공으로 보지 않는다.

조회/동기화 응답:
```json
{"ok":true,"result":{"checked":3,"saved":1,"duplicates":1,"failed":1,"remaining":1,"errors":[],"synced_at":"ISO8601"}}
```
checked는 필터에 해당하는 확인 가능한 고유 수업 수, saved는 이번에 새로 반영된 수업 수, duplicates는 기존 최종 수업 수다. 재처리하지 않은 기존 실패 기록은 remaining에 포함되며 failed는 이번 처리 실패 횟수다. 100건을 초과하면 남은 기록은 다음 동기화에서 처리한다. 동일 수업의 여러 실패 전송본은 수신함 행 수와 고유 수업 수가 다를 수 있다.

## DB와 일관성

- 기존 child_english_records: 최종 7개 kind의 aggregate. 문장·교정·응용 시도는 해당 소유 기록 내 JSON이다.
- child_english_inbox: user/child/lesson_id, 원본 묶음, 규격 버전, SHA256, 수신·반영 시각, 검증 결과, 상태, 오류, 시도 횟수. 동일 원본 재전송은 같은 receipt를 반환한다.
- child_english_sync_log: 계정별 동기화 결과. 개인 학습 원문은 넣지 않는다.
- child_english_tombstones: 삭제 ID의 최소 메타데이터. 삭제 수업 자동 재생성을 막는다.
- child_english_history: 수정·삭제 전 이력. 기존 보존 방식 유지.

receive와 process는 별도 확정 트랜잭션이다. process 안에서는 모든 연관 최종 쓰기를 하나의 서브트랜잭션으로 실행한다. 하나라도 실패하면 최종 쓰기는 전체 롤백하고 수신함 원본·오류는 유지한다. 소유자 advisory lock과 행 잠금으로 중복/경합을 제어한다.

동일 ID+내용은 건너뛰고 다른 내용은 conflict. 명시적 수정에는 조회한 expected_version이 필요하다. 학부모가 수정한 후 오래된 버전으로 자동 덮어쓰지 않는다. 삭제 시 tombstone을 남기고 관련 수신함을 deleted로 바꾸며 그 원본을 지운다. 같은 ID를 직접 테이블에 다시 넣어도 트리거가 차단한다.

정상 반영 원본은 최종 반영 30일 후 제거한다. 실패·충돌 원본은 수신 90일 후 제거하고 서버 수신 근거가 있는 resend_required 상태로 전환한다. 수업 최종 기록은 남는다. 동기화 로그는 90일 보관한다. 정리는 인증 동기화 실행 시 해당 계정 범위에서 수행하며, 사이트/API를 이용하지 않는 동안 자동 정리되는 별도 cron은 설치하지 않았다. 이력과 tombstone은 계정 삭제까지 유지한다. 전체 음성·대화는 저장하지 않는다.

## 브라우저 호출

기존 supabase-js의 인증 세션을 그대로 쓴다.
```js
await db.rpc('receive_child_english',{p_bundle:bundle});
await db.rpc('process_child_english',{p_receipt:receiptId,p_retry:false});
await db.rpc('sync_child_english',{p_child:'seojun',p_date:null,p_retry:false});
```
사이트는 로그인·영어 탭 진입 시 확인하며 같은 세션에서 60초 이내 자동 재호출을 억제한다. 수동 버튼은 즉시 확인한다. 실패 기록 자동 재시도는 반복하지 않고 ‘오류 기록 재처리’에서 최대 5회까지 시도한다. 수정/삭제는 기존 부모 확인과 버전 검사 경로를 유지한다.

## ChatGPT 연결 범위

현재 배포한 것은 위 API와 사이트 동기화다. ChatGPT용 OAuth 앱/MCP 어댑터는 배포·등록하지 않았다. 서버에 URL이 생겼다고 프로젝트가 이를 직접 호출할 수 있는 것은 아니다. Plus 프로젝트의 채팅/음성에서 자동 전송을 확인하지 못했으며 프로젝트 대화 직접 조회 기능도 제공하지 않는다.

공식 문서(2026-12-07): full custom MCP는 Business/Enterprise/Edu, 연결 설정은 web 지원. Live는 계정에서 이용 가능한 연결 앱을 사용할 수 있지만 어떤 도구가 제공되는지와 쓰기 승인은 계정·워크스페이스에 따른다. 이후 자동화를 연결하려면 허용된 계정에서 최소 범위 OAuth 어댑터를 구성하고 context→receive→status를 실제 프로젝트/음성에서 검증해야 한다. 이 HTTP API 주소를 MCP 연결 화면에 넣는 것은 지원되는 연결 방법이 아니다.

공식 참고:
- https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
- https://help.openai.com/en/articles/20001274-chatgpt-voice
- https://help.openai.com/en/articles/10169521-projects-in-chatgpt
