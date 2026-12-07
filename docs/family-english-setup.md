> 최신 신규 GPT 출력과 프로젝트 첨부 교체는 [family-english-file-contract.md](family-english-file-contract.md)를 따릅니다. 기존 스키마 이름은 가져오기 호환용이며 신규 출력에는 엄격 스키마 2종과 output_contract=family-gpt-v1을 사용합니다. FILE_IMPORT 유지.

# 가족 AI 영어교실 설정 순서

1. 기존 ChatGPT 영어 프로젝트 이름을 **가족 AI 영어교실**로 바꾼다. 사이트 코드 변경만으로 ChatGPT 프로젝트 이름이 바뀌지는 않는다.
2. 프로젝트 설정의 지침을 `english-teacher-project.md` 전체 내용으로 교체한다(8,000자 이내). 아이들 교육 원칙을 포함한 가족 공통 최종본이다.
3. 참고 파일은 아이들 `english-output.schema.json`, 성인 `adult-english-output.schema.json`, 호출/평가 기준 `adult-english-api.md`를 추가한다. 기존 같은 이름의 오래된 파일은 중복되지 않게 교체한다. OpenAPI가 필요하면 `english-api.openapi.json`을 추가한다. 이 파일 업로드는 인증 연결을 생성하지 않는다.
4. 기존 서준·채원 과외방과 학부모 상담방은 유지한다. 새 채팅 **영선 AI 실전 영어 과외방**을 만들고 `youngsun-lesson-first-message.md` 내용을 첫 메시지로 넣는다.
5. 새 채팅 **영선 영어 성장관리방**을 만들고 `youngsun-progress-first-message.md` 내용을 넣는다. 두 방 모두 youngsun만 다룬다.
6. 사이트 로그인 → **성인 영어**에서 평가 전 상태를 확인한다. 실제 첫 진단 전 가상 점수를 입력하지 않는다. 자료 조회 도구가 없으면 ‘수업 시작 자료’를 내려받아 영선 과외방에 첨부한다.
7. 현재 Plus의 프로젝트 전용 자동 전송은 검증되지 않았다. 수업이 끝나면 결과 JSON 파일을 받고, 사이트 성인 영어 → GPT 결과 가져오기 → JSON 파일 선택 → 검토 → 확인 저장을 사용한다. 텍스트 복사·붙여넣기는 필요 없다. 파일 생성 도구가 없는 채팅에서는 기존 JSON 붙여넣기를 사용한다.
8. 실제 ChatGPT 인증 도구 E2E와 사용자 운영 전환 확인이 끝나기 전에는 자동 저장 완료를 안내하지 않는다. 단순 API 주소·지침 파일만으로 연결되지 않는다.

기존 수업을 수정할 때는 화면의 수정 버튼 또는 최신 expected_version을 사용한다. 같은 수업 재전송은 동일 ID를 유지한다. 삭제한 수업을 새 ID로 우회 생성하지 않는다. 회사 기밀·실제 내부 수치와 API 비밀키를 프로젝트에 올리지 않는다.
