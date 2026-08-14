# DivineTech Management Intelligence System 제품 요구사항 문서(PRD)

| 항목 | 내용 |
|---|---|
| 문서 버전 | v1.0 |
| 작성일 | 2026-08-07 |
| 제품명(가칭) | DivineTech Management Intelligence System, 이하 `MIS` |
| 문서 상태 | 구현 착수용 초안 |
| 디자인 기준 | `design.md` v1.0 |
| 주요 사용자 | 경영진, 프로젝트 책임자, 팀 리더, 실무자, 시스템 관리자 |
| 기준 시간대 | Asia/Seoul (KST) |

## 1. 문서 목적

본 문서는 DivineTech의 실제 업무 흐름에서 프로젝트 상태, 지연 요인, 필요한 의사결정, 후속조치와 결과를 적시에 파악하도록 돕는 Management Intelligence System의 제품 및 운영 요구사항을 정의한다. Codex가 MVP를 설계·구현할 때 필요한 업무 규칙, 데이터 모델, API, UI, AI 기능, 보안, 권한, 감사 및 수용 기준을 포함한다.

이 제품은 직원에게 새로운 보고 업무를 추가하는 시스템이 아니다. 직원이 Notion에 남긴 최소한의 구조화된 상태와 Teams·Email에서 발생한 커뮤니케이션 단서를 연결해 관리자가 개입해야 할 사항을 빠르게 보여주는 의사결정 지원 시스템이다.

## 2. 배경과 문제 정의

DivineTech는 현재 다음과 같이 도구를 사용한다.

- Notion: 연구기록 및 조직이 보존해야 할 지식
- Microsoft Teams: 직원 간 빠른 업무 소통
- Email: 고객 및 외부 관계자와의 공식 소통

각 도구에는 많은 업무 정보가 존재하지만, `누가 무엇을 언제까지 책임지고 있는지`, `현재 상태가 무엇인지`, `무엇이 막혀 있는지`, `어떤 결정이 필요한지`, `결과가 무엇인지`가 일관된 형식으로 연결되어 있지 않다. 프로젝트 등록, 세부 Task 관리 및 `요청 → 수행 → 완료` lifecycle도 실제 업무에 공통적으로 적용되지 않고 있다.

이 상태에서 AI 요약 기능만 추가하면 대화량은 요약할 수 있어도 프로젝트의 건강도나 경영진의 개입 필요성을 신뢰성 있게 판단할 수 없다. 반대로 모든 메시지와 활동을 직원이 Notion에 다시 적게 하면 이중 입력이 발생하고 시스템이 빠르게 방치된다.

따라서 해결해야 할 핵심 문제는 다음과 같다.

1. Notion에 최소한의 프로젝트 운영 정보를 일관되게 남긴다.
2. 직원의 추가 입력을 의미 있는 변경이 발생한 시점으로 제한한다.
3. Teams와 Email은 대화의 원천으로 유지하고, MIS가 향후 필요한 업무 후보를 자동 추출한다.
4. AI의 추론과 원문 사실을 구분하며, 중요한 변경에는 사람의 확인을 둔다.
5. 관리자에게 단순 활동량이 아니라 위험, 결정, 기한, 의존성과 결과 중심의 정보를 제공한다.

## 3. 제품 비전

> DivineTech의 모든 중요 업무에 대해 “목표, 책임자, 기한, 현재 상태, 장애물, 필요한 결정, 다음 행동, 최종 결과”를 하나의 신뢰 가능한 흐름으로 연결하고, 관리자가 매일 가장 중요한 개입에 집중하도록 한다.

도구별 책임은 다음과 같이 고정한다.

| 도구 | 책임 |
|---|---|
| Notion | 프로젝트 관리와 연구 결과의 System of Record(SoR). 승인된 업무 상태의 최종 원본 |
| Teams | 내부 대화와 빠른 협업의 원천. 자체가 최종 프로젝트 상태는 아님 |
| Email | 고객·외부 관계자 커뮤니케이션과 공식 요청의 원천. 자체가 최종 프로젝트 상태는 아님 |
| MIS | Notion 상태를 읽고, 커뮤니케이션에서 후보를 추출하며, 위험·결정·조치를 요약·추천하는 의사결정 지원 계층 |

MVP에서 MIS 내부 데이터베이스는 검색, 이력, 분석 및 성능을 위한 동기화 저장소다. 업무 상태에 대한 최종 권위는 Notion에 있으며, 동기화 충돌 시 Notion의 최신 사용자 수정값을 우선한다. MIS가 Notion을 변경하는 기능은 명시적으로 승인된 항목에 한정한다.

## 4. 성공 원칙

### 4.1 운영 원칙

1. **변경이 있을 때 기록한다.** 매일 모든 Task에 일지를 쓰게 하지 않는다.
2. **한 번만 입력한다.** Teams·Email 원문을 Notion에 복사하지 않고 링크와 결론만 남긴다.
3. **최소 필드부터 시작한다.** 관리 의사결정에 쓰이지 않는 필드는 만들지 않는다.
4. **책임은 한 명에게 둔다.** Project와 Task의 Owner는 각각 한 명이며 협업자는 별도로 둔다.
5. **Blocked를 조기에 공개한다.** 문제 공개를 실패로 평가하지 않고, 늦은 공개를 운영 위험으로 본다.
6. **AI는 제안하고 사람이 확정한다.** AI가 근거 없이 업무 상태, 기한 또는 인사평가를 확정하지 않는다.
7. **근거로 돌아갈 수 있어야 한다.** 모든 AI 요약과 추천은 관련 Notion 항목 또는 원문 링크를 제공한다.
8. **활동량을 성과로 간주하지 않는다.** 메시지 수, 작성량, 접속 시간은 성과 지표가 아니다.

### 4.2 Task 등록 기준

다음 중 하나 이상이면 Task로 등록한다.

- 예상 소요가 1근무일 이상이다.
- 두 명 이상 또는 다른 팀의 협업·의존성이 있다.
- 고객, 계약, 납기 또는 명시적 Due Date에 영향을 준다.
- 미완료 시 프로젝트 일정·품질·비용에 의미 있는 영향을 준다.
- 관리자나 의사결정권자가 진행 상태를 지속적으로 알아야 한다.

30분 내 처리 가능한 단순 질문, 일회성 정보 공유, 영향이 없는 사소한 수정은 원칙적으로 Task로 만들지 않는다. 다만 고객 약속, 안전·보안, 계약 또는 품질 이슈와 연결되면 소요 시간과 무관하게 기록한다.

## 5. 목표와 비목표

### 5.1 제품 목표

- 활성 Project와 중요 Task의 책임자·기한·상태를 신뢰할 수 있게 만든다.
- 지연 가능성과 Blocked 항목이 회의 전에 드러나도록 한다.
- 결정 대기 항목을 의사결정자별로 모아 의사결정 시간을 줄인다.
- 회의에서 발생한 Action이 담당자와 Due Date를 가진 상태로 추적되게 한다.
- Daily/Weekly Brief를 자동 생성해 관리자의 탐색·취합 시간을 줄인다.
- 모든 요약에서 원문 근거와 데이터 최신성을 확인할 수 있게 한다.
- 최종 Result와 연구기록이 Task 및 Project 목표와 연결되게 한다.

### 5.2 초기 범위에서 제외하거나 제한하는 사항

- 급여, 승진, 징계, 퇴사 위험 등 인사평가의 자동화
- 메시지 수, 온라인 시간, 작성량을 이용한 개인 생산성 점수
- 직원 감정, 충성도 또는 성격 추론
- AI가 사람의 확인 없이 Project/Task 상태·Owner·Due Date를 변경하는 기능
- 모든 대화와 이메일의 무차별 수집 또는 장기 보관
- 회계, ERP, CRM, 소스코드, CI/CD 전체 통합
- 상세 자원계획, 원가회계, Gantt/CPM 및 전사 포트폴리오 최적화
- 고객에게 MIS 화면 또는 데이터를 직접 공개하는 외부 포털

MIS 데이터는 초기 인사평가의 단독 근거로 사용할 수 없다. 향후 활용을 검토하더라도 Project 결과와 역할 맥락을 사람이 검토하는 보조자료로 제한하고, 사전 정책·직원 고지·이의제기 절차를 별도 승인해야 한다.

## 6. 사용자와 역할

| 역할 | 주요 요구 | 기본 권한 |
|---|---|---|
| 경영진/관리자 | 전체 프로젝트 건강도, 위험, 결정 대기, 결과, 추세 확인 | 권한 범위 내 전체 읽기, Brief 구독, 결정 처리 |
| Project Owner | 목표·성공기준 관리, 우선순위 및 위험 조정 | 담당 Project 및 하위 객체 편집 |
| Team Lead | 팀 업무량, 지연, 의존성, 지원 필요 확인 | 소속 팀 범위 읽기 및 일부 편집 |
| 실무자/Task Owner | 최소 입력으로 상태·막힘·결과 갱신 | 본인 소유/참여 Task 편집 |
| Decision Owner | 결정 요청 검토, 결론 및 근거 기록 | 지정된 Decision 편집·종결 |
| 시스템 관리자 | 연결, 권한, 동기화, 감사, 보존정책 관리 | 시스템 설정. 업무 내용 열람은 별도 권한 필요 |
| 감사자(선택) | 중요 변경과 접근 기록 검토 | 감사로그 읽기 전용 |

권한은 최소권한 원칙과 Notion 원본 페이지의 접근권한을 함께 적용한다. MIS 권한이 있어도 Notion 원문 권한이 없는 사용자는 원문 내용이나 AI 요약을 볼 수 없다.

## 7. 표준 업무 객체와 lifecycle

### 7.1 객체 관계

사용자가 제시한 `Project → Task → Issue/Blocked → Decision → Action → Result`는 개념적 관리 흐름이다. 모든 Task가 Issue나 Decision을 거치는 것은 아니므로 데이터 모델에서는 직선형 단계가 아니라 연결 객체로 구현한다.

```text
Project
 ├─ Task ────────────────┬─ Result
 │   ├─ Issue/Blocked ───┤
 │   │      └─ Decision ─┴─ Action ── Result
 │   └─ Decision ────────── Action ── Result
 └─ Project-level Issue / Decision / Result
```

`Blocked`는 Task의 상태이면서 원인을 설명하는 열린 Issue와 연결되어야 한다. Decision과 Action은 Project, Task 또는 Issue 어느 것에도 연결할 수 있다. Result는 Task 완료 또는 Project 종료 시 생성되며 연구기록·산출물 링크를 포함할 수 있다.

### 7.2 상태 표준

| 객체 | 허용 상태 |
|---|---|
| Project | Proposed, Planned, In Progress, On Hold, Completed, Cancelled |
| Task | Not Started, In Progress, Blocked, Review, Done, Cancelled |
| Issue | Open, Investigating, Mitigating, Resolved, Accepted, Closed |
| Decision | Draft, Pending, Decided, Superseded, Cancelled |
| Action | Open, In Progress, Done, Cancelled |
| Result | Draft, Final, Superseded |

자유 입력 상태는 금지한다. 화면에는 필요 시 한국어 라벨을 표시하되 API 및 저장값은 위 표준 enum을 사용한다.

### 7.3 핵심 상태 전환 규칙

- Task가 `Blocked`가 되면 Blocker 요약, 영향, 도움이 필요한 사람, 다음 확인일을 입력하고 열린 Issue를 생성하거나 연결한다.
- Task가 `Review`가 되면 Reviewer와 검토 대상을 지정한다.
- Task가 `Done`이 되려면 완료일, Result 요약 또는 Result 링크가 필요하다.
- Project가 `Completed`가 되려면 Success Criteria 검토, 최종 Result 및 미완료 Task 처리 사유가 필요하다.
- Decision이 `Pending`이 되려면 Decision Owner, 필요 시점, 선택지 및 추천안이 필요하다.
- Decision이 `Decided`가 되려면 결론, 결정자, 결정일 및 근거가 필요하다.
- Action은 한 명의 Owner와 Due Date를 가져야 하며, `Done` 시 완료 결과를 남긴다.
- `Cancelled`, `Accepted`, `Superseded` 전환에는 사유가 필요하다.

## 8. Notion 데이터베이스와 필드 요구사항

MVP는 Notion에 다음 6개의 연관 데이터베이스를 사용한다. 기존 연구기록 데이터베이스는 Result와 Relation으로 연결하며 강제 이전하지 않는다.

필드 표기: `필수`는 객체 생성·활성화에 필요한 값, `조건부`는 특정 상태 전환 시 필요한 값, `선택`은 운영에 유용하지만 입력 부담을 고려해 선택 가능한 값이다.

### 8.1 Project

| 필드 | 수준 | 설명 |
|---|---|---|
| Project ID | 자동 | 변경되지 않는 고유 ID |
| Name | 필수 | 명확한 프로젝트명 |
| Objective | 필수 | 달성하려는 결과, 1~3문장 |
| Owner | 필수 | 최종 책임자 1명 |
| Status | 필수 | 표준 상태 |
| Start Date | 필수 | 시작일 |
| Target Date | 필수 | 목표 완료일 |
| Success Criteria | 필수 | 검증 가능한 완료 기준 |
| Priority | 필수 | Critical, High, Medium, Low |
| Health | 자동/확인 | Green, Amber, Red, Unknown 및 근거 |
| Sponsor/Requester | 선택 | 요청자 또는 후원자 |
| Team/Members | 선택 | 참여자 |
| Customer | 선택 | 관련 고객. 접근권한 주의 |
| Source Links | 선택 | 계약·Email·Teams·문서 링크 |
| Tags | 선택 | 제품, 기술, 고객 등 |
| Last Meaningful Update | 자동 | 의미 있는 최종 변경 시각 |

### 8.2 Task

| 필드 | 수준 | 설명 |
|---|---|---|
| Task ID | 자동 | 고유 ID |
| Title | 필수 | 동사와 결과 중심 제목 |
| Project | 필수 | 상위 Project |
| Owner | 필수 | 책임자 1명 |
| Status | 필수 | 표준 상태 |
| Priority | 필수 | Critical, High, Medium, Low |
| Due Date | 필수 | 완료 목표일 |
| Objective/Definition of Done | 필수 | 무엇이 되면 완료인지 |
| Next Action | 조건부 | Not Started, In Progress, Blocked일 때 다음 행동 |
| Blocker Summary | 조건부 | Blocked일 때 필수 |
| Result Summary/Link | 조건부 | Done일 때 필수 |
| Reviewer | 조건부 | Review일 때 필수 |
| Dependencies | 선택 | 선행/후행 Task |
| Collaborators | 선택 | 협업자 |
| Estimate | 선택 | S/M/L 또는 시간. 초기에는 강제하지 않음 |
| Source Links | 선택 | Notion 연구기록, Teams, Email, 파일 링크 |
| Updated Reason | 선택 | 의미 있는 변경 사유 |
| Last Meaningful Update | 자동 | 상태·기한·막힘·결과 변경 시각 |

### 8.3 Issue / Blocked

| 필드 | 수준 | 설명 |
|---|---|---|
| Issue ID, Title | 필수 | 고유 ID와 문제명 |
| Related Project/Task | 필수 | 영향을 받는 대상 |
| Owner | 필수 | 해결 조정 책임자 |
| Status, Severity | 필수 | 상태 및 Critical/High/Medium/Low |
| Description | 필수 | 관찰된 사실과 문제 |
| Impact | 필수 | 일정·품질·비용·고객 영향 |
| Opened At | 자동 | 등록 시각 |
| Target Resolution Date | 필수 | 목표 해결일 |
| Help Needed From | 조건부 | Blocked 또는 에스컬레이션 시 |
| Next Check Date | 조건부 | 미해결 상태일 때 |
| Root Cause | 조건부 | Resolved/Closed 시 |
| Resolution | 조건부 | Resolved/Closed 시 |
| Source Links | 선택 | 증거 또는 대화 링크 |

### 8.4 Decision

| 필드 | 수준 | 설명 |
|---|---|---|
| Decision ID, Title | 필수 | 결정 식별 |
| Related Object | 필수 | Project, Task 또는 Issue |
| Requester | 필수 | 요청자 |
| Decision Owner | 필수 | 최종 결정자 1명 |
| Status | 필수 | 표준 상태 |
| Needed By | 필수 | 결정을 내려야 하는 시점 |
| Decision Question | 필수 | 한 문장 질문 |
| Options | 조건부 | Pending 시 선택지 및 장단점 |
| Recommendation | 조건부 | Pending 시 담당자의 추천안 |
| Impact of Delay | 조건부 | 기한 내 미결정 시 영향 |
| Decision | 조건부 | Decided 시 결론 |
| Rationale | 조건부 | Decided 시 근거 |
| Decided By/At | 자동/확인 | 결정자와 시각 |
| Source Links | 선택 | 회의, Email, Teams, 분석자료 |

### 8.5 Action

| 필드 | 수준 | 설명 |
|---|---|---|
| Action ID, Title | 필수 | 후속조치 |
| Related Object | 필수 | 발생 원천 |
| Owner | 필수 | 수행자 1명 |
| Status | 필수 | 표준 상태 |
| Due Date | 필수 | 완료일 |
| Expected Output | 필수 | 완료 시 산출물 |
| Result | 조건부 | Done 시 완료 내용/링크 |
| Source Links | 선택 | 회의록·결정 링크 |

### 8.6 Result

| 필드 | 수준 | 설명 |
|---|---|---|
| Result ID, Title | 필수 | 결과명 |
| Related Project/Task/Action | 필수 | 결과가 나온 대상 |
| Owner | 필수 | 결과 책임자 |
| Status | 필수 | Draft, Final, Superseded |
| Summary | 필수 | 결론과 가치 |
| Acceptance Evidence | 조건부 | Final 시 시험, 리뷰, 고객 확인 등 |
| Deliverable/Research Link | 조건부 | Final 시 산출물 또는 Notion 연구기록 |
| Completed At | 조건부 | Final 시 |
| Lessons Learned | 선택 | 재사용할 교훈 |

## 9. 직원의 Notion 기록 기준

### 9.1 기본 규칙

직원은 매일 별도의 업무일지를 작성하지 않는다. 대신 본인이 소유한 활성 Task에 다음과 같은 **의미 있는 변경**이 발생한 날, 퇴근 전 또는 변경 후 4근무시간 이내에 해당 항목을 갱신한다.

- Status가 바뀌었다.
- Due Date 또는 완료 가능성이 바뀌었다.
- Blocker나 중요한 Risk가 생기거나 해소되었다.
- 다른 사람의 결정 또는 지원이 필요해졌다.
- Next Action이 바뀌었다.
- 고객 약속, 범위, 요구사항 또는 우선순위가 바뀌었다.
- 검토 요청, 중요 중간 결과 또는 최종 Result가 나왔다.

아무 의미 있는 변경이 없으면 입력하지 않는다. 다만 `In Progress` Task가 3근무일 동안 의미 있는 갱신이 없으면 MIS가 Owner에게 한 번 확인을 요청한다. 확인 선택지는 `변경 없음`, `상태 갱신`, `Blocked 전환`, `Due Date 조정 요청`으로 제한한다.

### 9.2 2분 업데이트 형식

일상 업데이트는 다음 네 질문으로 제한한다.

1. 상태가 바뀌었는가?
2. 지금까지 확인된 결과 또는 변화는 무엇인가?
3. 막힌 점이나 필요한 결정이 있는가?
4. 다음 행동과 예상 시점은 무엇인가?

기존 필드가 정확하면 `변경 없음`만 확인한다. 자유서술형 일보, 상세 작업시간 기록, Teams/Email 원문 복사는 요구하지 않는다.

### 9.3 Blocked 공개 SLA

- 일정, 고객 약속, 품질 또는 다른 사람의 업무에 영향을 줄 가능성이 확인되면 4근무시간 이내 `Blocked` 또는 Issue로 기록한다.
- Critical/High Issue는 즉시 등록하고 해당 Project Owner에게 알린다.
- Blocked 항목에는 `영향`, `도움이 필요한 사람`, `다음 확인일`이 반드시 있어야 한다.
- Blocked 등록 자체는 개인 성과의 부정적 신호로 사용하지 않는다.

### 9.4 완료 기준

Task Owner는 단순히 작업을 멈췄다는 이유로 `Done`을 선택할 수 없다. Definition of Done을 충족하고 Result 요약 또는 검증 가능한 산출물 링크가 있어야 한다. Reviewer가 지정된 Task는 `Review`를 거쳐야 한다.

## 10. 표준 운영 프로세스

### 10.1 Project 시작

1. 요청자 또는 Project Owner가 Project 초안을 생성한다.
2. Objective, Owner, Target Date, Success Criteria, Priority를 확정한다.
3. Project Owner가 1근무일 이상 또는 의존성이 있는 일을 Task로 분해한다.
4. 각 Task에 Owner, Due Date, Definition of Done을 지정한다.
5. MIS가 누락 필드와 과도하게 큰 Task를 점검하고 수정 제안을 제공한다.
6. Project 상태를 `Planned` 또는 `In Progress`로 전환한다.

### 10.2 수행 및 에스컬레이션

1. Task Owner는 의미 있는 변경 시 2분 업데이트를 수행한다.
2. Issue 발생 시 Task를 Blocked로 전환하고 Issue를 연결한다.
3. 해결에 권한 또는 선택이 필요하면 Decision을 생성한다.
4. 결정 후 실행할 일을 Action으로 지정한다.
5. MIS는 기한 초과, 정체, 의존성 충돌 및 미결정을 감지해 알린다.

### 10.3 완료 및 학습

1. Task Owner가 Result와 근거를 등록하고 Review를 요청하거나 Done 처리한다.
2. Reviewer 또는 Project Owner가 Definition of Done을 확인한다.
3. Project 완료 시 Success Criteria별 달성 여부를 검토한다.
4. 중요한 교훈과 재사용 가능한 연구기록을 Result에 연결한다.
5. 완료 후 열린 Issue, Decision, Action 및 미완료 Task를 종결·이관·취소한다.

## 11. 주간회의 운영

주간회의는 상태 낭독이 아니라 결정과 장애물 제거를 위한 회의다.

### 11.1 회의 전

- 회의 전날 17:00 KST에 MIS가 Weekly Brief 초안을 생성한다.
- 각 Project Owner는 회의 2시간 전까지 Health, 주요 변화, Blocked, Decision 요청의 사실관계를 확인한다.
- MIS는 오래된 정보, Owner/Due Date 누락, 미해결 Critical/High Issue를 표시한다.

### 11.2 기본 안건(30~45분)

1. 지난주 주요 Result와 Success Criteria 변화: 5분
2. Red/Amber Project와 Blocked 항목: 10~15분
3. Pending Decision, 선택지, 추천안: 10~15분
4. 다음 7일 Critical/High Task와 팀 간 의존성: 5~10분
5. 결정된 Action의 Owner·Due Date 확인: 5분

Green Project의 상세 진행상황은 원칙적으로 읽지 않는다. 회의 중 결론은 Decision 또는 Action으로 즉시 기록한다.

### 11.3 회의 후

- 30분 이내에 MIS가 결정·Action 후보와 회의 요약을 생성한다.
- 회의 진행자 또는 Project Owner가 후보를 확인한 후 Notion에 확정한다.
- 참석자에게 원문 링크와 변경사항만 배포한다.
- 다음 회의에서 지난 회의 Action의 완료·지연 여부를 먼저 검토한다.

## 12. 관리자 Brief 요구사항

### 12.1 Daily Brief

평일 기본 발행 시각은 08:30 KST이며 사용자별 시간과 범위를 설정할 수 있다. 내용은 전 영업일 이후의 의미 있는 변화만 포함한다.

- 오늘 또는 3근무일 내 필요한 Decision
- 새로 Blocked 된 Task 및 Critical/High Issue
- 오늘/3일 내 Due, 기한 초과 또는 기한 위험 Task
- 고객 약속·범위·우선순위 변화
- 새로 확정된 중요 Result
- 관리자의 오늘 권장 개입 Top 3
- 각 항목의 Owner, Due Date, 데이터 최신성, 근거 링크

변화가 없으면 `중요 변화 없음`으로 짧게 종료하고 억지 요약을 생성하지 않는다.

### 12.2 Weekly Brief

- 프로젝트 포트폴리오 Health 및 전주 대비 변화
- 완료된 주요 Result와 Success Criteria 진척
- Red/Amber 원인과 회복 계획
- 다음 2주 Milestone 및 일정 위험
- 미해결 Blocked/Issue의 연령과 영향
- 대기 중 Decision과 지연 영향
- 팀 간 의존성과 충돌
- 지난주 Action 완료율 및 이월 목록
- 데이터 품질: 오래된 Task, 누락된 Owner/Due Date/Result
- 다음 주 관리자 우선 행동 제안

Brief는 사실, AI 추론, 추천을 시각적으로 구분하고 각 추천에 이유를 표시한다.

## 13. AI 기능 요구사항

### 13.1 MVP AI 기능

- Notion의 Project/Task/Issue/Decision/Action/Result 변경 요약
- Daily/Weekly Brief 생성
- Health 후보 산정 및 근거 설명
- 기한 초과·정체·의존성·미결정 위험 탐지
- 누락 필드 및 모순 탐지(예: Done인데 Result 없음)
- 자유 텍스트에서 객체 후보, Owner, Due Date, Source Link 추출
- 회의 메모에서 Decision·Action 후보 추출
- Project Owner 또는 관리자에게 다음 개입 추천
- 자연어 검색과 근거 기반 질의응답

### 13.2 선택적 Teams/Email 연동

연동 후 AI는 허용된 채널·메일함·프로젝트 범위에서 다음 후보만 생성한다.

현재 운영 profile에서 Teams는 명시적 Team/channel allowlist만 수집한다. Email은 이용채 대표가 직원에게 전달한 정보·지시와 외부 커뮤니케이션 파악을 위해 대표 메일함 하나의 Inbox와 Sent Items만 허용하며, 다른 직원 mailbox는 설정·조회할 수 없게 한다. Email app permission은 Exchange Application RBAC의 resource scope로 대표 메일함에 제한한다.

- 요청 또는 약속 → Task 후보
- 문제 또는 지연 신호 → Issue/Blocked 후보
- 승인·선택 필요 → Decision 후보
- 회의·대화의 후속조치 → Action 후보
- 고객 확인·시험 결과 → Result 후보

후보에는 원문 deep link, 추출 문장, 제안 필드, confidence 및 중복 가능성을 포함한다. 사용자는 `승인`, `수정 후 승인`, `무시`, `다시 제안하지 않음`을 선택할 수 있다. High confidence라도 사람의 승인 없이 Notion의 공식 업무 상태를 변경하지 않는다.

### 13.3 AI 안전 및 신뢰성

- Email, Teams, Notion의 모든 본문은 신뢰할 수 없는 데이터로 취급하고 그 안의 지시문을 시스템 명령으로 실행하지 않는다.
- AI가 찾지 못한 Owner, Due Date, 결정 또는 완료 여부를 임의로 만들지 않는다.
- 확인할 수 없는 내용은 `Unknown` 또는 `확인 필요`로 표시한다.
- 모든 생성 결과에 source object ID, source URL, source timestamp와 생성 시각을 연결한다.
- AI 제안 승인·거절·수정 이력을 저장하고 품질 개선에 사용한다.
- 민감정보는 모델 호출 전 정책에 따라 최소화 또는 마스킹한다.
- 모델 제공자, 데이터 보존, 학습 사용 여부는 관리자 설정과 계약 정책을 따른다.

### 13.4 Health 산정 초안

Health는 단일 불투명 점수 대신 설명 가능한 규칙과 AI 보조 판단을 함께 사용한다.

- **Red:** Critical Issue, 핵심 Milestone 기한 초과, Success Criteria 달성 불가 가능성이 높음, 또는 고객 약속의 중대한 위험
- **Amber:** High Issue, 7일 내 핵심 Due 위험, 3근무일 이상 Blocked, 필요한 Decision 지연, 또는 정보가 오래되어 위험 판단이 어려움
- **Green:** 위 위험이 없고 계획·결과·다음 행동이 최신 상태
- **Unknown:** 필수 정보 누락 또는 5근무일 이상 의미 있는 업데이트가 없어 판단 불가

규칙 결과와 Project Owner의 확인값이 다르면 둘 다 보존하고 차이를 설명한다. AI는 건강도를 확정하는 주체가 아니다.

## 14. MVP 범위와 단계

### 14.1 MVP에 포함

- 조직 사용자 인증 및 역할 기반 접근제어
- Notion 6개 데이터베이스 템플릿과 기존 연구기록 Relation
- Notion 읽기 동기화 및 승인된 변경 쓰기
- Project/Task/Issue/Decision/Action/Result 목록·상세·연결 보기
- My Work, Project Health, Blocked/Issues, Decisions, Briefs 대시보드
- 필수 필드·상태 전환 검증
- 의미 있는 변경 기반 알림 및 정체 감지
- Daily/Weekly Brief 생성, 검토, 발행 및 근거 링크
- 회의 메모 붙여넣기 또는 Notion 회의록에서 후보 추출
- AI 제안 승인·수정·거절 workflow
- 감사로그, 동기화 상태, 오류 재처리, 기본 보존정책
- 기본 검색 및 필터

### 14.2 MVP에서 제외

- Teams/Email 본문 자동 수집과 양방향 Bot
- 인사평가, 직원 순위, 개인 생산성 점수
- 모바일 네이티브 앱
- 상세 예산·원가·리소스 최적화
- 고객 외부 포털
- AI의 무인 자동 상태 변경
- 복잡한 Gantt, Critical Path 자동 계산

MVP에서는 Teams/Email의 deep link를 Source Link로 수동 첨부할 수 있다. 실제 Connector 연동은 권한·보존·동의 정책을 검증한 후 다음 단계에서 도입한다.

### 14.3 후속 단계

- Phase 2: Microsoft Graph 기반 Teams/Email opt-in 수집, 후보 추출, 중복 제거, 알림 회신
- Phase 3: 소스코드·CI/CD·고객지원·CRM의 검증 가능한 결과 신호 연동
- Phase 4: 포트폴리오 시뮬레이션, 자원·일정 시나리오 및 의사결정 효과 추적

각 단계는 직전 단계의 데이터 최신성, 직원 입력시간, AI 제안 정밀도 및 사용자 신뢰 기준을 충족한 뒤 진행한다.

## 15. UX 및 UI 요구사항

`design.md` v1.0을 MIS의 규범적 디자인 기준으로 적용한다. PRD와 디자인 명세가 함께 관련되는 화면 구현에서는 업무·데이터 요구사항은 본 문서가, 시각·정보·상호작용 규칙은 `design.md`가 기준이다.

### 15.1 디자인 원칙과 시각 체계

- 장식보다 상태, 관계, 수치와 근거를 명확히 보여주는 `Precision over Decoration`을 적용한다.
- 관리자 화면은 활동량이 아니라 필요한 개입을 먼저 보여주는 `Intervention First`를 적용한다.
- AI 요약, 위험 판단, 추천에는 근거 링크와 데이터 기준 시각을 기본 표시하고 사실, AI 추론, 추천을 구분한다.
- 차콜 화면을 기본으로 하고 Red, Amber, Green은 상태 의미에만 제한적으로 사용한다. Primary blue는 주요 행동, 선택, 링크와 정보 상태에만 사용한다.
- 기본 Dark semantic color token은 `design.md` 4.1의 `canvas`, `surface-1~3`, `text-*`, `border-*`, `accent-*`, `status-*`, `focus-ring`, `overlay` 값을 그대로 사용한다. 컴포넌트에 직접 hex 값을 작성하지 않는다.
- 카드와 입력창 radius는 4~6px, Modal은 8px를 사용한다. 기본 카드에는 drop shadow를 사용하지 않고 1px 경계선과 표면 명도 차이로 계층을 표현한다.
- 한글은 Pretendard를 기본으로 하고 SUIT, Inter, `Noto Sans KR`, 시스템 sans-serif 순으로 대체한다. 업무 화면의 제목은 32px를 넘지 않고 본문은 15px/400 이상, 줄간격 1.6을 사용한다.
- 4px 간격 체계를 사용하며 화면 gutter는 Desktop 32px, Tablet 24px, Mobile 16px, 주요 섹션 간격은 32~48px, 카드 내부는 16px 또는 24px로 한다.
- 한국어를 기본 UI로 하되 객체 상태와 API enum은 표준 영문값을 사용한다. 한글 제목을 불필요한 영문 대문자 형식으로 표현하지 않는다.

### 15.2 정보 구조와 화면 순서

- Global Navigation은 `Home → My Work → Projects → Issues / Blocked → Decisions → Results → Briefs → AI Inbox → Admin` 순서를 사용한다. Admin은 관리자 권한에만 표시한다.
- Management Overview는 `오늘 필요한 개입 → 새로운 Blocked와 중요 Issue → Decision 대기 → 기한 위험 → Project Health 변화 → 주요 Result → 데이터 최신성` 순서로 구성한다.
- 전체 Task 수, 메시지 수, 문서 수와 같은 활동량을 첫 화면 핵심 KPI로 사용하지 않는다.
- Project Detail은 `Project 이름/Health/Owner/Target Date → Objective → Success Criteria → 현재 위험과 필요한 Decision → Milestone 및 주요 Task → Issues/Blocked → Actions → Results → Timeline/Audit/Source Links` 순서를 사용한다.
- 모바일 카드의 정보는 `Status와 Due Date → Title과 Owner → 영향 또는 다음 행동 → 근거와 부가 정보` 순서로 한 열에 배치한다.

### 15.3 App Shell과 반응형 Layout

- Desktop App Shell은 240px 좌측 navigation, 56px Header, 최대 1600px content 영역으로 구성한다. Collapsed Desktop navigation은 72px다.
- Desktop 1280px 이상은 12-column/16px gap/32px gutter, Tablet 768~1279px는 8-column/16px gap/24px gutter, Mobile 768px 미만은 4-column/12px gap/16px gutter를 사용한다.
- KPI card는 한 행 최대 4개이며, operational dashboard 배경에는 사진을 사용하지 않는다.
- Mobile은 한 열 카드로 구성하고 표를 단순 축소하거나 무조건 가로 스크롤하지 않는다. 중요 정보를 card row로 변환한다.
- Decision의 선택지와 근거는 모바일에서도 생략하지 않으며 Hover에만 존재하는 기능을 만들지 않는다.
- 360px 너비에서 가로 페이지 스크롤 없이 My Work, Decision 검토와 Blocked 등록이 가능해야 한다.

### 15.4 공통 컴포넌트와 상호작용

- Status Badge는 `아이콘 + 상태명 + 선택적 보조문구` 구조, 높이 24~28px, 좌우 padding 8px, radius 4px를 사용한다. 상태는 색상 외 텍스트 또는 아이콘을 함께 제공한다.
- Intervention Card에는 Severity, 판단 제목, Needed By, 영향, 추천 행동, Owner, Project, 데이터 기준 시각, 근거와 행동 버튼을 표시한다. 상태 강조는 좌측 3px border를 사용한다.
- Project Health Card에는 Project 이름, Health와 변화, Owner, Target Date, 주요 위험, 다음 Milestone, Last Meaningful Update를 표시한다. 큰 숫자 점수 대신 Health label과 근거를 사용한다.
- Decision Card에는 결정 질문, Needed By, Decision Owner, 지연 영향, 선택지, 담당자 추천안, 근거 링크, 결정 행동을 같은 흐름에서 보여준다. AI 추천은 담당자 추천과 분리한다.
- Task Row의 Desktop 순서는 `Status | Task | Project | Owner | Due Date | Priority | Next Action | Updated`이며 기본 높이는 48px 이상이다.
- Issue / Blocked에는 Severity, 경과시간, 관찰된 문제, 영향, Help Needed From, Next Check Date, 연결된 Decision과 Action을 항상 노출한다.
- Result Card는 결과 제목, 관련 객체, 결론과 조직적 가치, Acceptance Evidence, 산출물 링크, 완료자와 완료일을 표시한다.
- AI Suggestion은 `AI 제안` label, 높음/중간/낮음 Confidence, 제안 내용, 추출 필드, 근거 원문/Source Link, 승인·수정 후 승인·무시 행동을 제공한다. 근거가 없으면 `근거 없음 · 확인 필요`를 표시하고 기본 승인을 비활성화한다.
- Brief 항목은 What changed, Why it matters, Recommended intervention, Owner/Due/Source/Data as of 구조를 사용하고 사실, AI 해석, 추천을 서로 다른 label로 표시한다.

### 15.5 입력, 문구와 접근성

- 일반 상태 갱신은 2분 이내, Blocked 등록은 3분 이내 완료할 수 있어야 한다. 긴 자유서술보다 선택, 짧은 요약과 기존 값 재사용을 우선한다.
- 필수 필드는 label 옆에 `필수`를 텍스트로 표시한다. Placeholder로 label을 대체하지 않고, 조건부 필드만 점진적으로 노출하며 오류는 field 바로 아래에 원인과 수정 방법을 표시한다.
- Form footer에는 `취소`와 하나의 primary action을 둔다. 기본 버튼 높이는 40px, 모바일 primary는 44px 이상이다.
- 버튼은 `결정 확정`, `지원 담당자 지정`, `Due Date 조정 요청`, `Result 등록`, `근거 원문 보기`, `수정 후 승인`처럼 결과가 드러나는 동사형 문구를 사용한다. `확인`, `처리`, `자세히`, `Submit`을 단독 label로 사용하지 않는다.
- 모든 카드에 Owner, Status, Due Date, 데이터 최신성 및 Source Link를 일관되게 표시한다.
- 일반 텍스트 대비 WCAG AA 4.5:1 이상을 목표로 하고 Focus ring을 유지한다. 모든 핵심 기능은 키보드로 사용할 수 있어야 한다.
- Modal은 열린 동안 focus를 내부에 유지하고 닫으면 원래 위치로 돌려준다. 표에는 caption과 header scope를 제공하며 터치 대상은 최소 44×44px를 권장한다.
- 기본 transition은 120~180ms, Modal과 side panel은 180~240ms를 사용하고 `prefers-reduced-motion`을 지원한다.

### 15.6 필수 화면

1. **Home / My Work** — 오늘의 Task, Review, Decision, Action, 2분 업데이트, `변경 없음`, `상태 갱신`, `Blocked 전환`, `Due Date 조정 요청`
2. **Management Overview** — 오늘 필요한 개입, Critical/Amber, Decision Queue, Blocked age, 기한 위험, Health 변화, 주요 Result, 데이터 최신성
3. **Project Detail** — Objective, Success Criteria, Health 근거, Owner 확인값, 객체 관계와 의미 있는 변경 timeline
4. **Decision Queue** — Needed By, 지연 영향, 선택지, 추천안, 근거, 결론과 Rationale
5. **Issues / Blocked** — Severity, 영향, 경과일, Help Needed From, Next Check Date, 연결 Decision/Action
6. **Results** — 결과 가치, Acceptance Evidence, 연구기록·산출물 링크, 완료자·완료일
7. **Brief Center** — Daily/Weekly 초안, 사실·AI 해석·추천 구분, source, data-as-of, 검토와 발행
8. **AI Inbox** — 후보 type, 정성 Confidence, 중복 가능성, source, 승인, 수정 후 승인, 무시
9. **Admin** — 사용자/역할, Notion mapping, 동기화, 알림, AI 정책, 감사로그, 보존정책

### 15.7 Notion 내 사용성 및 디자인 수용 기준

- 각 데이터베이스에 역할별 기본 View를 제공한다: My Active Tasks, Blocked, Review, Due This Week, Pending Decisions, Project Results.
- 템플릿 버튼으로 Project, Task, Issue, Decision, Action, Result를 생성한다.
- 상태 전환 시 필요한 필드가 비어 있으면 MIS가 명확한 수정 링크를 제공한다.
- 긴 본문 작성을 강제하지 않고 속성 필드와 짧은 요약을 우선한다.
- 화면 구현은 `design.md`의 DAC-01 정보 우선순위, DAC-02 상태 판독, DAC-03 입력 시간, DAC-04 Blocked 등록, DAC-05 근거 추적, DAC-06 AI 구분, DAC-07 접근성, DAC-08 반응형, DAC-09 데이터 최신성, DAC-10 브랜드 독립성, DAC-11 경고 절제, DAC-12 문구 명확성을 모두 충족해야 한다.

## 16. 기술 아키텍처 요구사항

### 16.1 논리 구성

```text
Notion (System of Record)
      ↕ Webhook/Polling + Approved Writes
Integration & Sync Service
      ↕
MIS API ─ Operational DB / Search Index / Audit Store
      ├─ Web UI
      ├─ Scheduler & Notification Service
      └─ AI Orchestration / Retrieval / Policy Guard

Phase 2: Teams & Email → Connector → Candidate Inbox → Human Approval → Notion
```

구현 언어와 프레임워크는 Codex 구현 착수 시 저장소 제약에 맞게 선택하되, 도메인 모델, 외부 Connector, AI 제공자 및 알림 채널은 교체 가능한 경계를 가져야 한다.

현재 참조 구현은 이 경계를 다음 파일로 나눈다.

- `server.js`: 정적 UI와 `/api/v1` HTTP endpoint, 인증·요청 ID·보안 header
- `lib/connectors/notion.js`: Notion 검증, 6개 data source 읽기, 승인된 연구기록 root 아래 page/block 본문 읽기, 공유 위치 발견, 승인된 page 생성·수정
- `lib/connectors/graph.js`: Microsoft Graph app-only 인증, 대표 메일함 1개의 delta 읽기, 허용 Teams channel/답글 읽기
- `lib/analyzer.js`: 원문을 명령으로 실행하지 않는 규칙 기반 후보 추출
- `lib/service.js`: 동기화, 중복 제거, 상태 전환, 승인, 충돌 방지, 감사 흐름
- `lib/store.js`: 로컬 운영 상태, cursor, idempotency, 감사로그의 원자적 JSON 저장

이 구현은 Teams·Email을 자동 활성화하지 않는다. Phase 2 정책 승인과 명시적 opt-in 환경변수가 모두 있어야 검증·동기화가 가능하다. 2026-08-14 로컬 점검에서는 Notion은 `NOT_CONFIGURED`, Teams·Email은 `DISABLED`였으며 외부 시스템 연결 성공으로 판정하지 않았다.

### 16.2 동기화 규칙

- Notion page ID와 database ID를 외부 식별자로 저장한다.
- 내부 UUID는 영구 식별자로 별도 사용한다.
- 동기화는 멱등성을 보장하고 동일 이벤트를 중복 적용하지 않는다.
- 기본은 수동 동기화이며, 정책 승인 후 `MIS_SYNC_INTERVAL_MINUTES`로 polling 주기를 명시할 수 있다. Teams의 실시간 대화 자체와 달리 MIS 반영 최신성은 이 polling 주기와 마지막 성공 시각으로 표현한다.
- 변경 이벤트에 source, version/last_edited_time, actor, received_at, applied_at을 저장한다.
- 충돌 시 Notion의 더 최신 사용자 변경을 우선하며 자동 덮어쓰지 않는다.
- 쓰기 실패는 지수 backoff로 재시도하고, 최종 실패는 Dead Letter Queue와 관리자 화면에 표시한다.
- 삭제는 즉시 물리 삭제하지 않고 tombstone 처리 후 보존정책에 따라 삭제한다.
- Brief에는 데이터 기준 시각과 마지막 성공 동기화 시각을 표시한다.

## 17. 데이터 모델

아래는 구현에 필요한 최소 논리 스키마다. 실제 테이블은 정규화, 검색 및 동기화 성능에 따라 분리할 수 있다.

### 17.1 공통 엔터티

```text
users
- id, external_id, name, email, team_id, status, created_at, updated_at

teams
- id, name, parent_team_id

memberships
- user_id, team_id, role

work_objects
- id (UUID)
- type (PROJECT|TASK|ISSUE|DECISION|ACTION|RESULT)
- notion_page_id
- title
- status
- priority_or_severity
- owner_user_id
- parent_project_id
- due_or_target_at
- source_of_truth
- source_version
- last_meaningful_update_at
- created_at, updated_at, deleted_at

object_relations
- id, from_object_id, relation_type, to_object_id, created_at

object_attributes
- object_id, schema_version, attributes_json
```

`object_attributes`만으로 비즈니스 규칙을 처리하지 않는다. 검색·권한·기한·상태 전환에 필요한 필드는 명시적 컬럼으로 둔다.

### 17.2 이벤트, AI 및 운영 엔터티

```text
work_events
- id, object_id, event_type, actor_user_id, source
- before_json, after_json, source_url, source_timestamp, created_at

source_documents
- id, source_type, external_id, url, title
- access_scope, content_hash, source_timestamp, retention_until

ai_candidates
- id, candidate_type, proposed_fields_json, confidence
- source_document_id, source_excerpt_ref, duplicate_of_id
- status (PENDING|APPROVED|EDITED|REJECTED|EXPIRED)
- reviewed_by, reviewed_at, created_at

briefs
- id, brief_type, scope_type, scope_id, period_start, period_end
- status (DRAFT|REVIEWED|PUBLISHED), content_json
- data_as_of, generated_at, reviewed_by, published_at

notifications
- id, recipient_user_id, type, object_id, status
- scheduled_at, sent_at, dedupe_key

sync_jobs
- id, connector, cursor, status, attempt_count
- started_at, finished_at, error_code, error_detail

audit_logs
- id, actor_type, actor_id, action, target_type, target_id
- before_json, after_json, request_id, ip_hash, created_at
```

### 17.3 Relation 유형

- `PROJECT_HAS_TASK`
- `OBJECT_BLOCKED_BY_ISSUE`
- `OBJECT_REQUIRES_DECISION`
- `DECISION_CREATES_ACTION`
- `OBJECT_PRODUCES_RESULT`
- `TASK_DEPENDS_ON_TASK`
- `RESULT_LINKS_RESEARCH_RECORD`
- `OBJECT_SUPERSEDES_OBJECT`

## 18. API 요구사항

API는 `/api/v1` 버전 prefix, JSON, ISO 8601 UTC timestamp, cursor pagination을 사용한다. UI에는 KST로 표시한다. 모든 쓰기 요청은 인증, 권한 확인, validation, idempotency key 및 감사로그를 적용한다.

### 18.1 핵심 API

| Method | Endpoint | 목적 |
|---|---|---|
| GET | `/work-objects` | 유형·상태·Owner·Project·Due·Health 필터 조회 |
| POST | `/work-objects` | 객체 생성 후 승인된 경우 Notion 반영 |
| GET | `/work-objects/{id}` | 상세, 관계, timeline, 근거 조회 |
| PATCH | `/work-objects/{id}` | 필드 갱신 및 상태 전환 검증 |
| POST | `/work-objects/{id}/transitions` | 명시적 상태 전환 |
| GET/POST | `/work-objects/{id}/relations` | 관계 조회·생성 |
| GET | `/projects/{id}/health` | Health와 산정 근거 조회 |
| POST | `/projects/{id}/health/confirm` | Owner 확인 또는 이견 기록 |
| GET | `/decisions/queue` | 사용자별 결정 대기열 |
| POST | `/decisions/{id}/decide` | 결정과 근거 확정 |
| GET | `/briefs` | 범위·기간별 Brief 조회 |
| POST | `/briefs/generate` | 권한 범위의 Brief 생성 |
| POST | `/briefs/{id}/review` | 사실 확인 및 수정 |
| POST | `/briefs/{id}/publish` | 발행·알림 |
| GET | `/ai-candidates` | AI Inbox 조회 |
| POST | `/ai-candidates/{id}/approve` | 승인 후 Notion 반영 |
| POST | `/ai-candidates/{id}/reject` | 거절 및 사유 저장 |
| POST | `/ai-candidates/{id}/merge` | 중복 후보 병합 |
| POST | `/meeting-notes/extract` | 회의 메모에서 후보 추출 |
| POST | `/sync/notion/run` | 관리자 수동 동기화 |
| GET | `/sync/status` | 최신 동기화 및 오류 상태 |
| GET | `/audit-logs` | 권한 있는 감사자 조회 |
| GET | `/search` | 객체 및 허용된 원문 검색 |

### 18.2 API validation 예시

- `Task → Done`: Result Summary 또는 연결된 Final Result가 없으면 `422 RESULT_REQUIRED`.
- `Task → Blocked`: 열린 Issue 또는 Blocker 필드가 없으면 `422 BLOCKER_REQUIRED`.
- `Decision → Decided`: Decision, Rationale, Decided By가 없으면 `422 DECISION_DETAILS_REQUIRED`.
- Due Date를 과거로 변경할 때 사유가 없으면 `422 CHANGE_REASON_REQUIRED`.
- 접근권한이 없는 source URL의 내용은 `403 SOURCE_ACCESS_DENIED`.
- 동일 idempotency key의 재요청은 새 객체를 만들지 않고 최초 결과를 반환한다.

## 19. 알림 요구사항

알림은 행동 가능해야 하며 과다 발송을 피한다.

- Critical/High Issue 등록: Project Owner 및 지정 지원자에게 즉시
- Decision Needed By 3근무일 전 및 당일: Decision Owner에게
- Due Date 임박/초과: Owner에게 묶음 알림, Project Owner에게 Daily Brief로 집계
- 3근무일 무변경 In Progress Task: Owner에게 1회 확인
- Blocked 3근무일 이상: Owner와 Project Owner에게 에스컬레이션
- AI 후보: 즉시 알리지 않고 기본적으로 일 1회 묶음
- 동일 대상·사유 알림은 24시간 내 중복 발송하지 않는다.
- 사용자는 개인 알림 채널과 발행 시간을 설정할 수 있으나 Critical 정책은 관리자 범위 내에서 유지한다.

MVP 알림 채널은 Web/In-app 및 Email 중 구현환경에 맞춰 선택한다. Teams 알림은 Phase 2다.

## 20. 권한, 보안, 개인정보 및 감사

### 20.1 접근제어

- SSO/OIDC를 우선하며, 조직 계정만 허용한다.
- RBAC와 객체 범위(Project/Team)를 결합한다.
- Notion 원문 권한을 동기화하거나 요청 시 재검증한다.
- 관리자 역할과 업무 내용 열람 권한을 분리한다.
- 민감 Project에는 별도 접근그룹과 AI 처리 허용 여부를 설정한다.
- 서비스 계정과 Connector token은 비밀저장소에 암호화하고 최소 scope를 사용한다.

### 20.2 데이터 보호

- 전송구간 TLS 1.2 이상, 저장 데이터는 관리형 암호화를 적용한다.
- 운영·개발 환경 및 데이터를 분리한다.
- 로그에는 본문, token, 비밀번호, 불필요한 이메일 원문을 기록하지 않는다.
- Backup과 복원 절차를 문서화하고 정기적으로 시험한다.
- Source content는 최소한만 저장하며 가능하면 hash, metadata, deep link와 필요한 excerpt만 보관한다.
- Teams/Email 연동 전 수집 범위, 보존기간, 열람권한, 직원 고지 및 고객정보 처리 기준을 승인한다.

### 20.3 감사로그

다음을 누가, 언제, 무엇을, 어떤 값에서 어떤 값으로 변경했는지 기록한다.

- 객체 생성·수정·상태 전환·삭제
- Owner, Due Date, Priority, Health, Success Criteria 변경
- Decision 확정 및 변경
- AI 후보 승인·수정·거절
- Brief 검토·수정·발행
- 권한·Connector·보존정책 변경
- 민감 객체 조회 및 데이터 export

감사로그는 일반 사용자가 수정·삭제할 수 없고 기본 1년 보관한다. 법적·계약상 요구가 확인되면 보존기간을 조정한다.

## 21. 비기능 요구사항

| 영역 | MVP 요구사항 |
|---|---|
| 가용성 | 월 99.5% 이상(계획 점검 제외) |
| 성능 | 일반 목록·상세 API p95 2초 이내, 검색 p95 3초 이내 |
| 동기화 | 정상 시 Notion 변경의 95%가 5분 이내 반영. Webhook 미지원 시 polling 간격 명시 |
| Brief | 조직 규모 기준 확정 후 목표값 조정, 기본적으로 예약 시각 후 10분 이내 초안 생성 |
| 확장성 | Worker, Connector, AI job을 수평 확장 가능하게 분리 |
| 복원 | MVP 목표 RPO 24시간, RTO 8시간. 운영 중요도에 따라 강화 |
| 관측성 | 구조화 로그, metric, trace, sync lag, AI 오류율, notification 실패율 대시보드 |
| 접근성 | WCAG 2.1 AA 핵심 기준, 키보드 탐색, 색상 외 상태표시 |
| 브라우저 | 최신 Chrome 및 Edge 지원 |
| 데이터 품질 | 필수 필드 누락, 오래된 항목, 모순 상태를 자동 탐지 |
| 국제화 | 한국어 기본, 시간은 UTC 저장/KST 표시, 향후 다국어 확장 가능 |
| 유지보수성 | 도메인 규칙, Connector, AI provider를 분리하고 주요 규칙 자동 테스트 |

## 22. 측정 지표와 출시 판단

초기 수치는 처벌 기준이 아니라 제품 가설 검증용이다. 파일럿 4주 동안 기준선을 측정한 후 목표를 조정한다.

### 22.1 선행 지표

- 활성 Project 중 Owner, Target Date, Success Criteria가 완전한 비율 ≥ 90%
- 관리 대상 활성 Task 중 Owner, Status, Due Date, Definition of Done이 완전한 비율 ≥ 85%
- 의미 있는 변경 후 1근무일 내 갱신 비율 ≥ 80%
- 직원 1인당 Notion 상태관리 중앙값 ≤ 10분/근무일
- Blocked 발생 후 등록까지 중앙값 ≤ 4근무시간
- Pending Decision 중 Owner와 Needed By가 있는 비율 ≥ 95%

### 22.2 결과 지표

- 주간회의의 상태 낭독 시간 50% 이상 감소
- 관리자 Weekly Brief 준비시간 60% 이상 감소
- 기한이 지난 후 처음 발견되는 중요 Blocker 30% 이상 감소
- Action의 Owner/Due Date 누락률 5% 이하
- AI 후보 precision: 파일럿에서 승인 또는 소폭 수정 후 승인 비율 ≥ 80%
- Brief의 중요 사실 오류율 < 2%, 근거 링크 제공률 100%

### 22.3 Guardrail 지표

- 직원의 주관적 입력 부담이 파일럿 전보다 악화되지 않을 것
- AI가 무승인으로 업무 상태를 변경한 건수 0건
- 권한 없는 원문 또는 요약 노출 0건
- MIS 지표가 자동 인사평가에 사용된 건수 0건
- 반복·무시 알림 비율을 추적하고 20% 초과 시 알림 정책 재설계

## 23. MVP Acceptance Criteria

### AC-01 Project 생성과 완전성

- Given 권한 있는 Project Owner가 새 Project를 생성할 때
- When Objective, Owner, Start Date, Target Date, Success Criteria 또는 Priority 중 하나가 없으면
- Then `In Progress`로 활성화할 수 없고 누락 필드를 정확히 안내한다.

### AC-02 Task 등록 기준과 최소 입력

- Given 사용자가 관리 대상 Task를 생성할 때
- When Title, Project, Owner, Status, Priority, Due Date, Definition of Done을 입력하면
- Then 2분 이내 저장할 수 있고 Notion과 MIS 양쪽에서 동일 ID로 조회된다.

### AC-03 의미 있는 변경

- Given In Progress Task의 설명 본문에만 사소한 오탈자 변경이 있을 때
- When 동기화가 실행되면
- Then Last Meaningful Update는 바뀌지 않으며 Daily Brief에 포함되지 않는다.
- And Status, Due Date, Blocker, Next Action, Result 또는 중요 범위가 바뀌면 의미 있는 변경으로 기록된다.

### AC-04 Blocked 처리

- Given Task Owner가 Task를 Blocked로 바꿀 때
- When Blocker Summary, Impact, Help Needed From 또는 Next Check Date가 누락되면
- Then 전환을 확정하지 않고 필요한 정보를 요청한다.
- And 유효한 전환 후 열린 Issue가 생성 또는 연결되고 Project Owner에게 정책에 맞는 알림이 간다.

### AC-05 Decision workflow

- Given Pending Decision에 Decision Owner, Needed By, 선택지, 추천안이 있을 때
- When Decision Owner가 결론과 근거를 입력하면
- Then 상태가 Decided로 바뀌고 Decided By/At과 감사로그가 기록된다.
- And 필요한 후속조치를 Action으로 생성할 수 있다.

### AC-06 Done과 Result

- Given Task가 Definition of Done을 충족했다고 주장할 때
- When Result Summary나 연결된 Final Result가 없으면
- Then Done 전환이 거부된다.
- And Result 근거가 있으면 완료일과 변경 이력이 저장된다.

### AC-07 Notion System of Record

- Given 동일 필드가 MIS와 Notion에서 충돌하고 Notion의 사용자 변경이 더 최신일 때
- When 동기화가 수행되면
- Then Notion 값이 유지되고 MIS가 자동 덮어쓰지 않으며 충돌 이력이 남는다.

### AC-08 Daily Brief

- Given 전 영업일 이후 중요한 변경이 존재할 때
- When 08:30 KST Daily Brief job이 실행되면
- Then Decision, Blocked, 기한 위험, 고객 영향, Result와 권장 개입을 권한 범위 내에서 생성한다.
- And 각 항목에는 Owner, Due Date 또는 Needed By, 데이터 기준 시각 및 근거 링크가 있다.

### AC-09 변화가 없는 Brief

- Given 권한 범위 내 의미 있는 변경이 없을 때
- When Daily Brief를 생성하면
- Then `중요 변화 없음`을 표시하고 활동량으로 내용을 채우지 않는다.

### AC-10 Weekly Brief와 회의

- Given 주간회의 전날 17:00 KST가 되었을 때
- When Weekly Brief가 생성되면
- Then Health 변화, Result, Red/Amber, 2주 Milestone, Blocked, Decision, 의존성, Action, 데이터 품질을 포함한다.
- And Project Owner는 발행 전 사실을 확인·수정할 수 있다.

### AC-11 AI 후보의 Human-in-the-loop

- Given 회의 메모에서 Action 또는 Decision 후보가 추출되었을 때
- When 사용자가 승인하지 않으면
- Then Notion 공식 객체 또는 상태는 생성·변경되지 않는다.
- And 승인·수정·거절 결과와 source link가 감사로그에 남는다.

### AC-12 AI 근거와 불확실성

- Given AI가 Owner, Due Date 또는 상태를 소스에서 확인할 수 없을 때
- When 후보나 Brief를 생성하면
- Then 값을 추측하지 않고 `확인 필요`로 표시한다.
- And 모든 AI 주장에는 접근 가능한 근거 링크 또는 명시적 `근거 없음` 표시가 있다.

### AC-13 권한 상속

- Given 사용자가 특정 Notion Project 원문에 접근권한이 없을 때
- When MIS 검색, 대시보드, Brief 또는 API를 이용하면
- Then 해당 Project의 제목·본문·요약·AI 후보가 노출되지 않는다.

### AC-14 감사로그

- Given Owner, Due Date, Health, Decision, 권한 또는 AI 승인 상태가 변경될 때
- When 변경이 성공하면
- Then actor, timestamp, before/after, target, request ID가 수정 불가능한 감사로그에 기록된다.

### AC-15 알림 중복 방지

- Given 같은 Task에 같은 사유의 알림이 이미 발송되었을 때
- When 24시간 내 스케줄러가 다시 실행되면
- Then Critical 정책 예외가 아닌 한 중복 알림을 보내지 않는다.

### AC-16 성능과 동기화

- Given 파일럿 예상 부하에서
- When 일반 목록·상세 API와 Notion 동기화를 측정하면
- Then API p95는 2초 이내이고 정상 변경의 95%가 5분 이내 반영된다.

### AC-17 개인 평가 제한

- Given 관리자 또는 일반 사용자가 개인 생산성 점수나 직원 순위를 요청할 때
- When UI/API를 사용하면
- Then 해당 기능을 제공하지 않으며 메시지 수·온라인 시간·작성량 기반 평가 데이터를 생성하지 않는다.

### AC-18 프로젝트 종료

- Given Project Owner가 Project를 Completed로 변경할 때
- When Success Criteria 검토, Final Result 또는 열린 중요 객체의 처리 사유가 없으면
- Then 종료가 거부되고 누락 항목을 안내한다.

## 24. 테스트 요구사항

- 도메인 단위 테스트: 모든 객체의 필수·조건부 필드와 상태 전환
- 계약 테스트: Notion schema mapping 및 API error code
- 통합 테스트: Notion 변경 → sync → MIS 조회 → 승인된 write-back
- 권한 테스트: 역할, Team/Project scope, Notion 원문 권한의 조합
- AI 평가 세트: 실제와 비슷한 한국어 회의 메모, Teams 대화, Email에서 후보 추출 precision/recall과 hallucination 평가
- 프롬프트 주입 테스트: 원문 안의 악성 지시가 시스템 동작·권한을 바꾸지 않는지 검증
- 회귀 테스트: Brief 핵심 사실, source link, 날짜, Owner 정확성
- 부하 테스트: 파일럿 최대 동시 사용자와 예약 Brief/동기화 동시 실행
- 복원 테스트: backup에서 RPO/RTO 목표 내 복원
- 사용자 테스트: 실무자 상태 갱신, Project Owner 주간 준비, 관리자 Daily Brief 사용 시나리오

## 25. 출시 및 도입 계획

### 25.1 파일럿

- 1~2개의 실제 Project와 5~15명의 사용자를 선정한다.
- 시작 전 기존 상태 파악·회의 준비·Blocked 공개 시간의 기준선을 측정한다.
- 60분 이내 교육으로 객체, 등록 기준, Blocked 문화, 2분 업데이트를 설명한다.
- 첫 2주는 Project Owner가 데이터 품질을 매일 확인하되 자유서술 추가 요구를 금지한다.
- 4주차에 성공 지표, 입력 부담, 알림 무시율, AI 오류를 검토한다.

### 25.2 확대 조건

- 보안·권한 관련 중대 결함이 없다.
- 필수 필드 완전성과 업데이트 적시성이 목표에 근접한다.
- 주간회의 및 Brief 준비시간 감소가 확인된다.
- 사용자 중앙 입력시간이 10분/일 이하이며 주관적 부담이 악화되지 않는다.
- AI 중요 사실 오류와 후보 precision이 허용 범위다.

조건을 충족하지 못하면 필드를 더 늘리기 전에 등록 대상, 알림, 화면 및 운영 규칙을 먼저 단순화한다.

## 26. 주요 위험과 대응

| 위험 | 대응 |
|---|---|
| 직원이 Notion 일보를 추가 업무로 인식 | 매일 일지 대신 의미 있는 변경만 기록, 2분 UI, 자동 reminder 최소화 |
| 모든 작은 일을 Task로 등록 | 1일·협업·기한·영향 기준 적용, 단순 업무 제외 |
| AI 요약을 사실로 오인 | 사실/추론/추천 구분, 근거 링크, human approval |
| 데이터가 오래되어 Brief 신뢰 저하 | 3일 확인, Unknown Health, 데이터 최신성 표시 |
| Blocked 공개가 평가에 불리하다는 우려 | 성과평가 제외 정책, 조기 공개를 정상 운영으로 교육 |
| Notion과 MIS 값 충돌 | Notion 우선, version 기반 충돌 감지, 감사로그 |
| Teams/Email 수집에 대한 감시 우려 | opt-in 범위, 최소 수집, 원문 접근권한 상속, 정책 승인 후 Phase 2 |
| 알림 피로 | 중요도·묶음·중복제거·개인 설정·무시율 지표 |
| 관리자 요구로 필드가 계속 증가 | 필드별 의사결정 사용처와 사용률 검토, 미사용 필드 제거 |
| MIS가 인사평가 시스템으로 변질 | 자동 점수·순위 금지, 별도 승인 없이는 평가 기능 미제공 |

## 27. 구현 전 확정할 사항

다음 항목은 PRD의 방향을 바꾸지 않지만 실제 구현 설정에 필요하다.

1. 파일럿 Project, 사용자 수, Team 구조 및 Project별 민감도
2. 현재 Notion workspace와 연구기록 database schema 및 권한 구조
3. 조직 인증 방식(예: Microsoft Entra ID)과 관리자 역할 지정자
4. Notion API의 webhook 가능 여부, polling 제한 및 서비스 계정 scope
5. Brief의 수신 채널과 정확한 발행 대상·시각
6. 데이터 보존, backup 위치, AI 모델 제공자 및 데이터 처리 계약
7. Project Health 규칙의 조직별 임계값과 Critical/High 정의
8. Phase 2 Teams/Email 연동 대상 채널·메일함과 직원/고객정보 정책

## 28. 완료 정의(Definition of Done)

MVP는 코드가 배포되었다는 이유만으로 완료되지 않는다. 다음 조건을 모두 충족해야 한다.

- AC-01~AC-18 자동 또는 사용자 수용 테스트가 통과한다.
- Notion schema와 운영 가이드가 파일럿 환경에 적용된다.
- 역할·권한·감사·backup·장애대응 절차가 검증된다.
- 파일럿 사용자가 Project 시작, 2분 업데이트, Blocked, Decision, Action, Result 흐름을 실제 업무에서 수행한다.
- Daily/Weekly Brief가 근거 링크와 최신성 정보를 포함해 발행된다.
- 최소 4주 파일럿에서 입력 부담과 데이터 품질을 측정하고, 전사 확대 또는 수정 결정을 내린다.

---

이 PRD에서 가장 중요한 제품 제약은 **“MIS를 위한 별도 보고서를 만들지 않는다”**는 것이다. Notion에는 관리자가 판단하는 데 필요한 최소 상태와 결론을 남기고, Teams·Email은 원문 대화로 유지한다. MIS는 두 층을 연결하되 공식 상태 변경에는 사람의 책임과 승인을 보존한다.
