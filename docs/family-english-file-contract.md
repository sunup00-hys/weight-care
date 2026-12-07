# 가족 AI 영어교실 — 파일 교체 및 검증 계약

현재 모드는 FILE_IMPORT. 프로젝트 설정은 이 환경에서 변경하지 않았다. 실제 수업 및 운영 학습 기록 저장, 자동 연결 운영 전환을 수행하지 않는다.

## 프로젝트에 사용할 파일

| 파일 | 용도 |
|---|---|
| family-english-project-instructions.md | 가족 통합 공통 지침. 프로젝트 설정에 본문을 붙여넣고 참고 파일도 이 최종본만 유지 |
| english-gpt-output.schema.json | 신규 아이들 수업 결과: schema_version=2, output_contract=family-gpt-v1 |
| adult-english-gpt-output.schema.json | 신규 성인 수업 결과: schema_version=3, child=youngsun, 같은 output_contract |
| adult-english-api.md | 실제 공통 API·성인 평가 및 저장 원칙 |
| family-english-file-contract.md | 본 문서: 교체 순서, 호환·테스트·제한 사항 |

설정 지침은 8,000자 이내다. english-teacher-project.md의 저장소 내용도 같은 가족 통합 최종본으로 맞췄다. 프로젝트 파일을 직접 읽었다는 뜻이 아니며, 프로젝트의 구버전 첨부 상태는 사용자가 제공한 점검 결과를 근거로 한다.

## 구버전 호환과 신규 출력

기존 english-output.schema.json(enum 1/2), adult-english-output.schema.json(v3)은 기존 가져오기 호환 파일로 내용이 그대로 유지된다. 누락된 sentence_id/attempt_id/hint/rubric_version/완료·시각 필드를 과거 기록에 강제로 생성하지 않는다. 기존 DB 행이나 JSON 데이터를 수정하지 않는다. 이 두 파일은 신규 GPT 출력의 참고 파일로 프로젝트에 두지 않는다.

신규 출력 파일은 별도 스키마 2종을 따른다. 최상위 output_contract=family-gpt-v1 표시는 엄격한 검증을 선택한다. 구분 표시가 없으면 기존 호환 가져오기 정책을 사용한다. 신규 결과에서 이 표시를 지워 검증을 우회하지 않는다. 스키마는 Draft 2020-12이며 같은 학습자, lesson 정확히 1개, 최대 100개를 검사한다. importer, HTTP API와 DB 수신 함수에서도 구조/구분/필수 필드를 검사한다.

운영 스키마는 최상위/레코드 is_example=true를 허용하지 않는다. 설명용/테스트 JSON의 is_example=true와 모순이 아니라 용도가 다르다. 예시는 운영에 저장하는 형식이 아니다. 테스트 API는 english_sandbox 안에서만 예시 마커를 제거하고, output_contract는 유지해 같은 엄격 검사를 실행한다. 테스트 결과를 운영 데이터로 바꾸지 않는다.

## 새 출력에서 필수인 항목

- lesson: completion, started_at, ended_at, duration_evidence, achievement_rubric, achievement_scores.
- sentences: sentence_id. 성인은 domain과 expansion_level도 필수이며 미평가 확장 단계는 null.
- item.attempts: 각 실제 시도에 attempt_id. 시도가 없으면 배열은 []로 둔다.
- assessment.scores: 실제 측정한 각 영역에 hint, rubric_version. 성인 domain_scores의 실제 측정 영역에도 적용.
- level: next_goal. 판단하지 않은 내용을 꾸며 쓰지 않고 허용되는 빈 문자열을 쓸 수 있다.
- 미확인 started_at/ended_at/minutes는 null, 실제 문장/시도가 없으면 [], 미평가 점수 맵은 {}. 실제 측정한 점수 객체 자체에 가상의 0점·질문 수·도움 여부를 채우지 않는다.

## 실제 검증 경계

| 조건 | 검증 위치 및 범위 |
|---|---|
| 신규 아이들 v2·성인 v3 | 신규 스키마/JS/DB. 기존 아이들 v1은 구분 표시 없는 가져오기만 계속 허용 |
| 한 학습자 | 신규 스키마·브라우저 validateBundle·HTTP·DB 수신 함수 |
| lesson 정확히 1개 | 신규 스키마·HTTP·DB 수신 함수. 기존 대량 가져오기는 같은 학습자의 여러 수업을 각 수신 묶음으로 분할하는 기능 유지 |
| 최대 100개 | 신규 스키마/JS/HTTP/DB. 한 파일 관리 가져오기도 최대 100개 |
| 수정 보호 | expected_version 최신 일치 시 수정, 불일치 거절. 버전 없는 동일 내용은 중복 처리, 다른 내용은 충돌 보존 |
| 삭제 보호 | 동일 ID tombstone 및 같은 학습자·날짜·전체 내용으로 확인되는 삭제 복제본은 새 ID여도 차단. 삭제 후 ID·내용까지 모두 바꾼 기록이 같은 실제 수업인지 완전히 판별할 원천 세션 식별자는 현재 없음. 이런 우회는 지침에서 금지하며 자동 판별 가능으로 안내하지 않음 |
| 자기평가 | 숫자 응답이 하나라도 있으면 self_reported=true, 전부 null이면 false. JSON Schema/JS/DB 신규 쓰기 trigger에서 양방향 검사 |

일일 점수는 실제 네 영역으로만 계산한다. 과거 achievement만 있고 네 영역 근거가 없는 기록의 원문 수치는 DB에 남지만 새 공식 일일 계산은 미평가로 표시한다. 장기/분야별 평가는 여섯 영역이 있어야 계산하며 가중치 변경은 없다. 자신감·부담감·출석·시간·태도는 점수에 혼합하지 않는다.

received=true는 서버 수신, applied=true와 result.status=applied는 최종 반영이다. 수신 후 처리 실패 시 원본 보존/오류를 표시한다. HTTP URL은 MCP URL이 아니며 관리용 SQL 도구는 학생용 저장 경로가 아니다. 새 인증 연결이나 유료 서비스를 만들지 않았다.

## 기존 첨부 제거·추가 순서

1. 프로젝트 설정 지침을 family-english-project-instructions.md 본문으로 전체 교체한다.
2. 프로젝트 첨부에서 영어 지침의 이전 사본 english-teacher-project(1).md 및 번호가 붙은 같은 지침 사본, 이전 english-teacher-project.md를 제거한다. 지침 외 실제 학습 기록과 채팅은 지우지 않는다.
3. 프로젝트 첨부에서 이전 english-output.schema.json / adult-english-output.schema.json 및 번호가 붙은 사본을 제거한다. 이는 프로젝트 참고 자료만 정리하는 것이며 사이트·저장소의 호환 파일은 삭제하지 않는다.
4. 이전 API 설명 사본 english-api*.md / adult-english-api*.md 중 구버전 중복을 제거하고 이번 adult-english-api.md만 사용한다. 다른 목적의 API 자료를 무조건 삭제하지 않는다.
5. 위 표의 최종 파일 5개를 추가한다. 새/옛 스키마를 동시에 신규 출력 기준으로 참조하지 않게 한다.
6. 프로젝트 내부에서 아래 재점검 요청을 실행한다. 아직 수업/저장은 시작하지 않는다.

## 재점검 요청문

가족 AI 영어교실 설정을 실제로 읽을 수 있는 지침·첨부 파일만 근거로 재점검해 줘. 수업이나 저장은 시작하지 마. 가족 통합 지침, 신규 아이들/성인 엄격 스키마 2개, 최신 adult-english-api.md와 파일 계약 문서의 실제 내용을 확인해 줘. 신규 출력은 output_contract=family-gpt-v1이며 아이들 v2·성인 v3인지, 지적된 모든 필드가 required인지, 자기평가 null/false와 수치/true가 일치하는지 확인해 줘. 구버전 가져오기 호환과 신규 출력 기준을 구분하고 FILE_IMPORT를 유지해 줘. 읽지 못한 파일은 확인 불가로 표시해 줘. 결과는 항목/실제 근거/PASS·FAIL·확인 불가/수정 사항 표로 작성하고 구버전 사본이 남아 있는지도 알려 줘. 가상 수업 데이터를 생성하거나 API를 호출하지 마.
