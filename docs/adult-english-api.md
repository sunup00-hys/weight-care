# 가족 영어 API · 성인 확장 v3

신규 GPT 수업 결과의 기준은 english-gpt-output.schema.json(아이들 v2) / adult-english-gpt-output.schema.json(성인 v3)이며, 최상위 output_contract=family-gpt-v1을 포함합니다. 아래에서 기존 이름의 스키마를 언급하는 부분은 과거 파일 가져오기 호환을 설명합니다.

배포 주소: https://sunup00-hys.github.io/weight-care/growth.html → **성인 영어**.
학습자 식별자 확정: `youngsun`. 서준 `seojun`, 채원 `chaewon`은 유지한다.

## 저장 모델과 마이그레이션

같은 Supabase 프로젝트 `mwwzfrslmqhcgywnhrir`의 기존 `public.child_english_records`를 재사용한다. `child` 열 이름은 호환성을 위해 유지하고 값에 youngsun만 추가했다. 성인 data는 별도 v3 JSON Schema로 검증한다. 테이블 추가·복사, 기존 행 삭제·변경, 기본 로그인 변경, RLS 정책 변경은 없다.

- records: `(user_id, child, kind, id)`가 키이며 date, data JSONB, version, created_at, updated_at을 유지한다.
- kind: lesson / assessment / curriculum / item / level / report / profile 그대로.
- inbox: youngsun 및 schema_version=3을 추가하고 기존 수신/반영/오류/재처리를 재사용한다.
- history / tombstones / sync_log: 기존 소유자 RLS와 이력·삭제 보호 그대로 재사용한다.
- 같은 변경을 english_sandbox에 적용한다. 운영 행을 테스트로 복제하지 않는다.
- `english_family_adult_v3.sql`: child/check 확장, JSON Schema 함수 확장, receive 버전과 학습자 일치 검사, 자신감 자기평가 검증 trigger. SECURITY INVOKER 유지.

아이들은 기존 `schema_version=1/2`를 계속 사용한다. 아이들 `english-output.schema.json` 내용은 변경하지 않았다. 성인 root는 `schema_version=3`, 각 레코드 `child=youngsun`이다. 과거 가져오기는 `adult-english-output.schema.json`, 신규 GPT 출력은 `adult-english-gpt-output.schema.json`과 `output_contract=family-gpt-v1`을 따른다. 성인 v2/아이들 v3는 거절한다. 한 전송 묶음은 같은 학습자의 lesson 정확히 1개와 관련 기록으로 구성한다.

## HTTP 호출

기존 주소: `https://mwwzfrslmqhcgywnhrir.supabase.co/functions/v1/english-learning-api`.
POST JSON, `Content-Type: application/json`, 기존 Supabase 사용자 세션의 Bearer 인증을 사용한다. 세션 관리는 사이트 로그인/신뢰된 인증 어댑터에서 처리하며 토큰을 프로젝트 지침·대화·공개 소스에 넣지 않는다. 이 주소는 MCP 서버가 아니다.

| 목적 | 요청 body |
|---|---|
| 영선 이전 학습 | `{"action":"context","child":"youngsun"}` |
| 영선 저장 상태 | `{"action":"status","child":"youngsun","date":"YYYY-MM-DD"}` |
| 영선 미반영 처리 | `{"action":"sync","child":"youngsun","retry":false}` |
| 성인 수업 수신 | `{"action":"receive","bundle":{"schema_version":3,"output_contract":"family-gpt-v1","records":[...]}}` |
| 수신만 수행 | receive 요청에 `defer_processing:true` 추가 |

context 응답은 schema_version=3, records(최신 expected_version 포함), curriculum, review_today, recurring_errors, storage_state와 adult_summary를 포함한다. adult_summary에는 종합/분야 점수, 학습 일수/연속 일수, 확장 단계 근거, 자기평가 등이 있다. 기존 current_level과 문장 확장 단계는 구분한다. status는 서버 최종 기록과 수신 상태만 조회하며 프로젝트 대화에는 접근하지 않는다.

수신 성공/최종 반영 성공 응답의 예시 구조(실제 운영 기록이 아님):

```json
{"ok":true,"received":true,"applied":true,"receipt":{"receipt_id":"서버가 발급한 UUID"},"result":{"status":"applied","saved":2,"duplicates":0}}
```

반영 실패: HTTP 202, received=true, applied=false, result.status=failed/conflict/deleted 또는 retryable 오류. 받은 원본은 수신함 정책에 따라 남고 부모 수정을 덮어쓰지 않는다. 동일 ID/내용 재전송은 saved=0이며 새 수업이 아니다. 삭제된 ID는 재생성하지 않는다. 최종 저장 완료는 `applied=true`와 `result.status=applied`를 확인할 때만 안내한다. 401은 비인증, 400은 요청 오류다.

## 성인 필드

- lesson: 기존 공통 필드 + `business_content`, `travel_content`, `confidence`. sentences에 domain=business/travel/common, expansion_level=1~7/null. 단순 인사/반복은 eligible=false. 실제 확인된 시간만 minutes에 저장하고 모르면 null.
- confidence: `{burden_before:null,burden_after:null,speaking:null,self_reported:false}`. 0~10 응답이 있으면 반드시 본인 자기평가 self_reported=true. 부담감은 높을수록 부담이 크고 speaking은 높을수록 자신감이 높다.
- assessment: `scoring_model:adult-v1` 필수. domain_scores.business/travel은 각각 rubric_id/difficulty/evidence/scores. cefr는 null 또는 `{level,evidence}`. CEFR은 비공식 참고다.
- item: type=word/expression/grammar, domain=business/travel/common, 선택 meaning/example/grammar. 기존 attempts/습득 상태를 사용한다.
- curriculum: domain 추가. 12주 계획은 진단 이후 실제 자료로 입력한다. 미리 가상 계획을 저장하지 않는다.
- profile: grade=null. 이름과 진단 내용을 저장할 수 있다.

## 계산 기준

일일 성취도는 가족 공통 이해 30/독립 30/활용 25/응용 15%. 4개 영역을 모두 평가해야 계산한다.

성인 장기 실력은 독립 문장 25/유창성 20/어휘 15/문법 15/듣기 15/응용 10%. business/travel 수행 점수도 각 분야에서 실제 평가한 같은 6개 영역의 성인 가중평균이다. 한 영역이라도 빠지면 미평가. 아이들 문법 20/유창성 15를 변경하지 않는다. 기준·난이도·문항 수·힌트·버전이 다르면 성장 변화량은 직접 비교하지 않는다.

독립 문장률은 최초 평가 대상 문장의 independent 수/대상 수다. 같은 ID 또는 정규화한 같은 문장의 재시도는 중복 제외한다. 분야별 분모는 그 분야의 대상 문장만 사용한다. 확장 단계는 eligible이고 independent인 문장 중 분야별 가장 높은 성공 단계이며 그 최초 확인 날짜·문장을 보관/표시한다. 누적 관찰 최고 수준이며 공인 등급이나 매일의 실력 보장은 아니다.

학습 일수는 수업이 있는 서로 다른 KST 날짜 수다. 연속 일수는 오늘 학습했으면 오늘부터, 없으면 어제부터 과거 연속 날짜를 센다. 시간 미확인 수업도 횟수/일수는 세고 임의의 20분을 더하지 않는다. 자신감/부담감은 실력 점수에 포함하지 않는다.

복습은 1·3·7·14·30일. 습득 완료는 최소 3회의 고유 독립 성공과 최초 학습 7일 이후 성공이 모두 있어야 한다. 보고서 GPT 의견이 없으면 의견을 지어내지 않는다.

## 격리 검사와 자동 연결 한계

테스트 API는 기존 `english-learning-test-api`, 페이지는 english-test.html이다. 테스트 대상에서 성인 영어 v3를 선택하면 가상 성인만 english_sandbox에 기록한다. test_only=true, is_example=true, 서버 발급 run_id 및 test:<run_id>: ID 표시가 필수다. 운영 importer는 예시 데이터를 거절한다.

현재 전용 OAuth/MCP 연결은 등록/검증되지 않았다. Plus 사용자 정의 쓰기 지원, 실제 프로젝트 도구, Android 음성은 별도 BLOCKED/NOT TESTED다. 기존 브라우저 검사를 ChatGPT 수업 자동 전송 성공으로 대체하지 않는다. 비용 발생 서비스는 생성하지 않았으며 자동 연결 운영 전환은 실제 E2E와 사용자 확인 이후에만 한다.

## 신규 GPT 출력 계약 정합성 보완 (2026-12-07)

기존 english-output.schema.json과 adult-english-output.schema.json은 가져오기 호환용으로 유지한다. 신규 ChatGPT 수업 결과는 english-gpt-output.schema.json(아이들 v2) 또는 adult-english-gpt-output.schema.json(성인 v3)을 사용하고 최상위 `output_contract:"family-gpt-v1"`을 반드시 포함한다. HTTP receive의 bundle에도 이 필드를 그대로 보낸다. API/DB와 사이트 importer가 신규 출력의 필수 항목을 검사한다. 예시 및 테스트 마커를 제거해 운영에 가져오지 않는다. 상세 차이와 프로젝트 교체 순서는 family-english-file-contract.md를 따른다.

자기평가는 수치가 전부 null이면 self_reported=false, 수치가 하나라도 있으면 true로 양방향 검증한다. 과거 achievement만 존재하고 4영역 근거가 없으면 원본은 보존하되 공식 일일 계산은 미평가다. 동일 ID 및 삭제 이력의 같은 학습자·날짜·전체 내용인 복제본 차단을 유지하며, 임의로 ID와 내용을 모두 바꾼 기록이 같은 실제 수업인지 판별할 외부 원천 세션 ID는 현재 없다. 지침에서 우회 재생성을 금지하며 완전 자동 탐지를 보장하지 않는다.
