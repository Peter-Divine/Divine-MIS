# DivineTech Management Intelligence System Design Specification

| 항목 | 내용 |
|---|---|
| 문서 버전 | v1.0 |
| 작성일 | 2026-08-07 |
| 적용 제품 | DivineTech Management Intelligence System, 이하 `MIS` |
| 관련 문서 | `prd.md` |
| 디자인 방향 | Precision Intelligence — 정밀하고 절제된 관리자 의사결정 인터페이스 |

## 1. 목적

이 문서는 MIS의 화면을 일관되게 설계하고 구현하기 위한 시각·정보·상호작용 규칙을 정의한다. 디자인의 목표는 화려한 대시보드가 아니라, 사용자가 짧은 시간 안에 다음 네 가지를 정확하게 파악하도록 돕는 것이다.

1. 무엇이 바뀌었는가
2. 무엇이 위험한가
3. 누가 언제까지 결정하거나 행동해야 하는가
4. 판단의 근거는 어디에 있는가

첨부된 로봇 이미지의 검정 금속, 정밀한 구조, 노출된 기계적 관계와 `DESIGN-bmw-m.md`의 절제된 검정 화면, 얇은 경계선, 강한 타이포그래피를 참고한다. 다만 BMW의 로고, M 삼색 띠, 전용 서체, 고유 문구와 브랜드 구성을 복제하지 않는다.

## 2. 디자인 원칙

### 2.1 Precision over Decoration

장식보다 상태, 관계, 수치와 근거를 명확히 보여준다. 깊이는 그림자가 아니라 표면 명도, 1px 경계선, 정보 계층으로 표현한다.

### 2.2 Intervention First

관리자가 먼저 보아야 할 것은 전체 활동량이 아니라 필요한 개입이다. 모든 관리자 화면은 다음 순서를 기본으로 한다.

```text
오늘 필요한 개입
→ Blocked / 중요 Issue
→ Decision 대기
→ 기한 위험
→ 주요 Result
→ 데이터 최신성
```

### 2.3 Evidence by Default

AI 요약, 위험 판단, 추천에는 근거 링크와 데이터 기준 시각을 기본 표시한다. 사실, AI 추론, 추천을 서로 다른 시각적 형식으로 구분한다.

### 2.4 Calm Urgency

화면 전체를 경고처럼 만들지 않는다. 검정·차콜·회색을 기본으로 사용하고, 의미가 있는 소수 항목에만 상태색을 부여한다.

### 2.5 Low Input Burden

일상 상태 갱신은 2분 이내, Blocked 등록은 3분 이내 완료할 수 있어야 한다. 긴 자유서술보다 선택, 짧은 요약, 기존 값 재사용을 우선한다.

### 2.6 Korean-first Readability

한글 문장을 대문자 영문 스타일로 흉내 내지 않는다. 짧고 직접적인 한국어 제목, 충분한 본문 굵기와 줄간격을 사용한다.

## 3. 시각적 방향 한 줄 정의

- **색:** 유광 블랙·크롬에서 착안한 차콜 화면을 기본으로 하고, 파랑은 행동과 정보, 빨강·황색·녹색은 상태 의미에만 제한적으로 사용한다.
- **여백:** 4px 간격 체계 위에서 카드 내부 16~24px, 화면 섹션 사이 32~48px를 사용해 정돈되지만 업무 밀도가 낮아지지 않게 한다.
- **순서:** 오늘 필요한 개입에서 시작해 Blocked, Decision, 기한 위험, Result, 데이터 최신성 순으로 판단 흐름을 구성한다.
- **문구:** 굵고 짧은 판단형 제목과 `결정 확정`, `지원 담당자 지정`처럼 결과가 명확한 행동 문구를 사용한다.

현재 화면 적용 메모: 상단·사이드바의 연동 상태와 데이터 기준 시각은 실제 `/api/v1` 응답으로 표시한다. Notion이 연결되지 않았을 때 고정 업무 데이터는 화면 검토용 샘플임을 runtime banner에서 밝히며, `NOT_CONFIGURED`·`DISABLED` 상태의 동기화 버튼은 비활성화한다. 서버에 저장되지 않는 정책 toggle·Brief 발행·`변경 없음` 동작은 성공한 것처럼 표현하지 않고 화면 검토용임을 알린다. 이는 아래의 Empty/Error State, 데이터 최신성, 문구 명확성 기준을 적용한 구현 메모이며 새로운 디자인 기준을 추가하지 않는다.

관리 화면의 Connector Card에는 상태뿐 아니라 실제 연결 위치를 함께 표시한다. Notion은 업무 DB와 연구기록 root, Teams는 Team/channel, Email은 이용채 대표 메일함 하나와 owner-only 범위를 보여준다. 이름을 해석하지 못하면 ID를 표시하고, 위치가 없거나 권한이 검증되지 않은 상태를 `연결됨`으로 표현하지 않는다.

## 4. Design Tokens

### 4.1 Colors

```yaml
colors:
  canvas: "#0B0D10"
  surface-1: "#111419"
  surface-2: "#171A20"
  surface-3: "#1E2229"
  surface-hover: "#252A33"

  text-primary: "#F4F6F8"
  text-secondary: "#C1C7D0"
  text-muted: "#858D99"
  text-disabled: "#5E6672"

  border-subtle: "#262B33"
  border-default: "#343B46"
  border-strong: "#596270"

  accent-primary: "#4B8DFF"
  accent-hover: "#6AA1FF"
  accent-soft: "#142A4D"

  status-critical: "#FF5C5C"
  status-critical-soft: "#3A171A"
  status-warning: "#F2B84B"
  status-warning-soft: "#382B12"
  status-success: "#35C878"
  status-success-soft: "#123423"
  status-info: "#4B8DFF"
  status-info-soft: "#142A4D"
  status-unknown: "#8C95A3"
  status-unknown-soft: "#252A31"

  focus-ring: "#8AB4FF"
  overlay: "rgba(0, 0, 0, 0.72)"
```

#### 색상 사용 규칙

- `canvas`는 전체 앱 배경, `surface-1~3`은 탐색·카드·중첩 영역에 사용한다.
- Primary blue는 주요 행동, 선택, 링크와 정보 상태에만 사용한다.
- Red는 Critical, 실패, 파괴적 행동에만 사용하며 장식색으로 사용하지 않는다.
- Amber는 주의, 기한 위험, 확인이 필요한 AI 제안에 사용한다.
- Green은 완료 또는 정상 상태에만 사용한다.
- Gray는 비활성, 알 수 없음, 최신성 부족에 사용한다.
- 상태색은 한 카드의 10%를 넘는 면적에 채우지 않는다. 기본 표현은 작은 indicator, badge, 좌측 border 또는 아이콘이다.
- 상태를 색상만으로 전달하지 않고 항상 텍스트 또는 아이콘을 함께 표시한다.

### 4.2 Light Surface 대응

MVP의 기본 테마는 Dark지만, 긴 문서와 표 검토를 위한 Light theme 확장이 가능하도록 semantic token을 사용한다. 컴포넌트 코드에 직접 hex 값을 작성하지 않는다.

```yaml
light-colors:
  canvas: "#F4F6F8"
  surface-1: "#FFFFFF"
  surface-2: "#F8F9FB"
  surface-3: "#EEF1F4"
  text-primary: "#171A1F"
  text-secondary: "#4D5561"
  text-muted: "#747D89"
  border-subtle: "#E2E6EB"
  border-default: "#CDD3DA"
```

### 4.3 Typography

BMW Type Next Latin은 사용하지 않는다. 한글은 Pretendard를 기본으로 하고 사용할 수 없으면 SUIT, `Noto Sans KR`, 시스템 sans-serif 순으로 대체한다. 영문과 숫자는 동일 stack 또는 Inter를 사용할 수 있다.

```yaml
typography:
  font-family: "Pretendard, SUIT, Inter, Noto Sans KR, sans-serif"

  display:
    size: 32px
    weight: 700
    line-height: 1.25
    use: "페이지의 최상위 제목, 제한적으로 사용"

  heading-1:
    size: 24px
    weight: 700
    line-height: 1.35
    use: "페이지 제목"

  heading-2:
    size: 20px
    weight: 700
    line-height: 1.4
    use: "주요 섹션 제목"

  heading-3:
    size: 16px
    weight: 650
    line-height: 1.45
    use: "카드 제목"

  body:
    size: 15px
    weight: 400
    line-height: 1.6
    use: "기본 본문과 설명"

  body-strong:
    size: 15px
    weight: 600
    line-height: 1.6
    use: "강조 본문과 핵심 값"

  label:
    size: 13px
    weight: 600
    line-height: 1.4
    use: "필드명, 탭, 버튼"

  caption:
    size: 12px
    weight: 400
    line-height: 1.5
    use: "최신성, 출처, 보조 정보"

  metric:
    size: 28px
    weight: 700
    line-height: 1.2
    use: "핵심 숫자"
```

#### 타이포그래피 규칙

- 업무 화면에서 32px보다 큰 제목을 사용하지 않는다.
- 본문에 300 Light weight를 사용하지 않는다. 장시간 읽기에 충분한 400 이상을 사용한다.
- 한글 제목은 문장형으로 쓰고 불필요한 영문 대문자를 사용하지 않는다.
- 숫자, 날짜, 상태값은 빠르게 비교할 수 있도록 가능한 한 같은 위치와 너비로 정렬한다.
- 코드, ID, API 값에만 monospace를 제한적으로 사용한다.

### 4.4 Spacing

```yaml
spacing:
  0: 0px
  1: 4px
  2: 8px
  3: 12px
  4: 16px
  5: 20px
  6: 24px
  8: 32px
  10: 40px
  12: 48px
  16: 64px
```

#### 여백 규칙

- 화면 좌우 gutter: Desktop 32px, Tablet 24px, Mobile 16px
- 주요 섹션 간격: 32~48px
- 카드 내부: 16px 또는 24px
- 카드 사이: 12~16px
- 라벨과 값 사이: 4~8px
- 관련 없는 기능 사이: 최소 24px
- 96px 마케팅 섹션 간격은 앱의 핵심 업무 화면에 사용하지 않는다.
- 정보 밀도가 높은 표라도 행 높이는 기본 44px 이상을 유지한다.

### 4.5 Radius, Border and Depth

```yaml
radius:
  none: 0px
  control: 4px
  card: 6px
  modal: 8px
  round: 9999px

border:
  default: "1px solid {colors.border-subtle}"
  emphasized: "1px solid {colors.border-default}"
  focus: "2px solid {colors.focus-ring}"
```

- 카드와 입력창은 4~6px radius를 기본으로 한다.
- 중요한 데이터 표와 구조 패널은 0~4px로 더 단단하게 표현할 수 있다.
- 원형은 avatar, icon-only button, 작은 status dot에만 사용한다.
- 기본 카드에는 drop shadow를 사용하지 않는다.
- Modal과 floating panel에만 낮은 shadow를 제한적으로 사용한다.
- 배경 이미지 위에 정보를 직접 올리는 방식은 마케팅·온보딩 화면으로 제한한다.

### 4.6 Iconography

- 1.5~2px stroke의 단순한 line icon을 사용한다.
- 장식적 3D icon이나 서로 다른 icon family를 혼합하지 않는다.
- 상태 icon에는 텍스트 label 또는 tooltip을 제공한다.
- Icon-only button은 최소 40×40px, 모바일에서는 44×44px 이상으로 한다.

## 5. Information Architecture

### 5.1 Global Navigation

```text
Home
My Work
Projects
Issues / Blocked
Decisions
Results
Briefs
AI Inbox
Admin
```

사용자 권한에 따라 메뉴를 숨긴다. 관리자에게만 필요한 Admin을 일반 사용자에게 노출하지 않는다.

### 5.2 Home / Management Overview 순서

1. **오늘 필요한 개입** — 관리자가 직접 처리해야 할 최대 3~5개 항목
2. **새로운 Blocked와 중요 Issue** — 영향과 경과시간 중심
3. **Decision 대기** — Needed By와 지연 영향 중심
4. **기한 위험** — 오늘, 3일 이내, 이미 초과
5. **Project Health 변화** — Red/Amber 및 전일·전주 대비 변화
6. **주요 Result** — 완료된 결과와 검증 근거
7. **데이터 최신성** — 오래된 Task, 동기화 상태, 확인 필요

전체 Task 수, 메시지 수, 문서 수 같은 활동량 지표는 첫 화면의 핵심 KPI로 사용하지 않는다.

### 5.3 Project Detail 순서

```text
Project 이름 / Health / Owner / Target Date
Objective
Success Criteria
현재 위험과 필요한 Decision
Milestone 및 주요 Task
Issues / Blocked
Actions
Results
Timeline / Audit / Source Links
```

### 5.4 Mobile 우선순위

모바일에서는 카드와 표를 단순히 축소하지 않는다. 다음 순서로 한 열에 쌓는다.

1. Status와 Due Date
2. Title과 Owner
3. 영향 또는 다음 행동
4. 근거와 부가 정보

## 6. Layout

### 6.1 App Shell

- Desktop: 240px 좌측 navigation + 가변 content 영역
- Collapsed Desktop: 72px icon navigation
- Header: 56px, 페이지명·검색·알림·사용자 메뉴
- Content max-width: 1600px
- Table과 timeline은 필요 시 content max-width 전체를 사용한다.
- 상세 화면은 12-column grid를 사용한다.
- 기본 grid gap은 16px이다.

### 6.2 Recommended Grid

```text
Desktop ≥ 1280px: 12 columns / 16px gap / 32px outer gutter
Tablet 768–1279px: 8 columns / 16px gap / 24px outer gutter
Mobile < 768px: 4 columns / 12px gap / 16px outer gutter
```

### 6.3 Dashboard Composition

- 최상단은 3~5개의 action card 또는 하나의 Decision Queue로 시작한다.
- KPI card는 한 행에 최대 4개만 배치한다.
- 같은 종류의 차트는 최대 2개까지만 한 화면에 나란히 배치한다.
- 긴 표 위에는 검색, 핵심 filter, saved view만 둔다.
- 오른쪽 rail은 AI 근거, activity, 관계 객체와 같은 보조 정보에 사용한다.
- 사진은 operational dashboard의 배경으로 사용하지 않는다.

## 7. Component Specifications

### 7.1 Status Badge

구조: `아이콘 + 상태명 + 선택적 보조문구`

예시:

- `● Blocked · 3일`
- `▲ 기한 위험 · D-2`
- `✓ Done`
- `? 확인 필요`

Badge 높이는 24~28px, 좌우 padding은 8px, radius는 4px로 한다. 전체 배경을 강한 원색으로 채우지 않고 soft surface와 선명한 text를 조합한다.

### 7.2 Intervention Card

관리자 Home에서 가장 중요한 카드다.

```text
[Severity] 판단이 필요한 제목                         [Needed By]
영향: 일정·고객·품질에 미치는 영향 한 문장
추천: 관리자가 취할 행동 한 문장
Owner · Project · 데이터 기준 시각                  [근거 보기] [행동]
```

- Critical/Warning indicator는 카드 좌측 3px border로 표시한다.
- 카드 전체를 빨강 또는 노랑으로 채우지 않는다.
- 기본 action은 한 개, secondary action은 최대 두 개로 제한한다.

### 7.3 Project Health Card

필수 정보:

- Project 이름
- Health label과 전주 대비 변화
- Owner와 Target Date
- 주요 위험 한 문장
- 다음 Milestone
- Last Meaningful Update

Health는 큰 숫자 점수로 표시하지 않는다. `Red`, `Amber`, `Green`, `Unknown`과 근거를 함께 표시한다.

### 7.4 Decision Card

```text
결정 질문
Needed By · Decision Owner · 지연 영향

선택지
A. ...
B. ...

담당자 추천안
근거 링크

[결정 확정] [추가 정보 요청]
```

AI 추천안은 `AI 제안` badge와 confidence를 표시하며 담당자 추천과 분리한다.

### 7.5 Task Row

Desktop column 순서:

```text
Status | Task | Project | Owner | Due Date | Priority | Next Action | Updated
```

- 기본 행 높이 48px
- Blocked 행은 상태 label과 좌측 indicator만 강조한다.
- Hover에서 quick action을 표시하되 핵심 정보 위치는 움직이지 않는다.
- 긴 제목은 2줄까지 허용하고 이후 생략한다.
- `Updated`는 `2시간 전`, `3일 전`과 같은 상대시간을 우선 표시하고 tooltip에 정확한 시각을 제공한다.

### 7.6 Issue / Blocked Panel

다음을 접기 전에 항상 노출한다.

- Severity와 경과시간
- 관찰된 문제
- 일정·품질·고객 영향
- Help Needed From
- Next Check Date
- 연결된 Decision과 Action

Root Cause와 상세 history는 펼침 영역에 둔다.

### 7.7 Result Card

- 결과 제목과 관련 Project/Task
- 결론 및 조직적 가치
- Acceptance Evidence
- 연구기록 또는 산출물 링크
- 완료자와 완료일

단순한 `완료했습니다`보다 무엇이 검증되었는지 먼저 보여준다.

### 7.8 AI Suggestion

```text
[AI 제안] [Confidence: 높음/중간/낮음]
제안 내용
추출된 필드
근거 원문 / Source Link
[승인] [수정 후 승인] [무시]
```

- AI 영역은 accent-soft surface와 `AI 제안` label로 구분한다.
- AI가 작성한 문장과 원문 사실을 같은 typographic style로 표시하지 않는다.
- Confidence는 정확도를 보장하는 점수로 표현하지 않고 높음/중간/낮음으로 단순화한다.
- 근거가 없으면 `근거 없음 · 확인 필요`를 표시하고 기본 승인 버튼을 비활성화한다.

### 7.9 Brief Section

Daily/Weekly Brief의 각 항목은 다음 구조를 사용한다.

```text
What changed
Why it matters
Recommended intervention
Owner / Due / Source / Data as of
```

사실은 기본 text, AI 해석은 accent label, 추천은 별도 action block으로 표시한다.

### 7.10 Forms

- 필수 필드에는 label 옆에 `필수`를 텍스트로 표시한다.
- Placeholder만으로 field label을 대체하지 않는다.
- 상태에 따라 필요한 조건부 필드만 점진적으로 노출한다.
- Blocked 선택 시 Issue 필드를 같은 흐름 안에서 보여준다.
- 저장 전 오류는 field 바로 아래에 원인과 수정방법을 표시한다.
- 파괴적 action은 별도 confirm dialog와 결과 설명을 요구한다.
- Form footer에는 `취소`와 하나의 primary action을 둔다.

### 7.11 Buttons

| 종류 | 용도 | 예시 |
|---|---|---|
| Primary | 화면의 핵심 행동 1개 | 결정 확정, 변경 저장 |
| Secondary | 보조 행동 | 추가 정보 요청, 근거 보기 |
| Tertiary | 낮은 우선순위 | 필터 초기화, 나중에 |
| Danger | 삭제·취소 등 파괴적 행동 | Project 취소 |
| Icon | 명확한 보조 기능 | 검색, 닫기, 더보기 |

- 기본 높이 40px, dense table 안에서는 32px, 모바일 primary는 44px 이상
- 버튼 문구는 명사보다 `동사 + 대상/결과`를 사용한다.
- 한 영역에 Primary button을 여러 개 두지 않는다.
- Disabled 상태만으로 이유를 숨기지 않고 tooltip 또는 보조문구를 제공한다.

### 7.12 Empty, Loading and Error States

- Empty state는 무엇이 없는지와 다음 행동을 한 문장으로 설명한다.
- 로봇 이미지는 로그인, 제품 소개 또는 의미 있는 empty state에만 제한적으로 사용한다.
- Loading은 전체 화면 spinner보다 skeleton을 우선한다.
- 동기화 실패 시 마지막 정상 데이터 시각과 재시도 방법을 표시한다.
- 권한 부족과 데이터 없음은 서로 다른 문구와 화면을 사용한다.

## 8. Copywriting

### 8.1 Voice

- 짧고 직접적이다.
- 관찰된 사실과 추론을 분리한다.
- 사용자를 비난하지 않는다.
- 활동이 아니라 결과와 영향을 말한다.
- 막힘을 실패처럼 표현하지 않는다.

### 8.2 제목 작성법

좋은 예:

- `오늘 결정이 필요한 항목 3개`
- `3일 이상 막힌 업무`
- `고객 일정에 영향을 줄 수 있습니다`
- `이번 주 확인된 주요 결과`
- `최신 정보가 필요한 Project`

피할 예:

- `Dashboard`
- `Important`
- `Warning!`
- `Status Overview`
- `사용자 미업데이트 발생`

### 8.3 행동 문구

좋은 예:

- `결정 확정`
- `지원 담당자 지정`
- `Due Date 조정 요청`
- `Result 등록`
- `근거 원문 보기`
- `수정 후 승인`

피할 예:

- `확인`
- `진행`
- `처리`
- `OK`
- `자세히`
- `Submit`

### 8.4 상태 및 안내 문구

```text
Blocked:
이 Task는 센서 동기화 오류로 진행할 수 없습니다.

Decision:
8월 12일까지 통신 구조를 결정해야 다음 Milestone을 유지할 수 있습니다.

Unknown:
5근무일 동안 의미 있는 업데이트가 없어 Health를 판단할 수 없습니다.

AI suggestion:
회의록에서 Action 후보를 찾았습니다. 승인 전에는 Notion에 반영되지 않습니다.
```

### 8.5 날짜와 시간

- 가까운 기한: `오늘`, `내일`, `D-3`
- 지난 기한: `2일 지남`
- 최신성: `2시간 전 업데이트`
- 상세·감사 화면: `2026-08-07 14:30 KST`
- 상대시간에는 hover/focus 시 절대시간을 제공한다.

## 9. Imagery

### 9.1 사용 방향

첨부 이미지처럼 다음 특성을 가진 이미지를 DivineTech의 제한적 브랜드 비주얼로 사용할 수 있다.

- 검정 또는 건메탈 소재
- 정밀한 관절, 구조, 연결부가 보이는 기계 형태
- 회색 또는 무채색 배경
- 강한 금속 반사와 선명한 silhouette
- 인간을 대체하는 감시 이미지가 아니라 도구와 지능을 상징하는 표현

### 9.2 허용 위치

- 로그인 또는 welcome 화면
- 제품 소개 페이지의 Hero
- 첫 설정 onboarding
- 데이터가 없는 초기 empty state
- 발표자료와 제품 소개 이미지

### 9.3 금지 위치

- Daily/Weekly Brief 본문 배경
- Project와 Task의 표 배경
- Decision Queue 뒤의 full-bleed 이미지
- Critical/Warning 상태의 장식 이미지
- 반복되는 모든 카드 thumbnail

업무 화면에서는 이미지보다 텍스트, 관계, 상태와 근거가 먼저 보여야 한다.

## 10. Data Visualization

- 차트는 질문에 답할 때만 사용한다.
- 동일 데이터를 카드 숫자와 차트로 중복 표현하지 않는다.
- 기본 chart 배경은 투명, grid line은 `border-subtle`을 사용한다.
- Red/Amber/Green을 연속적인 수치 palette로 사용하지 않는다.
- Project Health는 donut chart보다 상태 목록과 변화 이유를 우선한다.
- 추세는 line chart, 비교는 horizontal bar, 일정은 timeline을 우선한다.
- 3D chart, gauge cluster, 과도한 gradient와 animation을 사용하지 않는다.
- Chart에는 직접 label 또는 접근 가능한 data table을 제공한다.
- `No data`와 `0`을 구분한다.

## 11. Motion

- 기본 transition: 120~180ms
- Modal과 side panel: 180~240ms
- 상태 변화: opacity와 2~4px 이동만 사용
- 자동 재생 animation을 사용하지 않는다.
- Critical alert를 계속 깜박이게 하지 않는다.
- `prefers-reduced-motion` 설정을 지원한다.
- Brief 생성이나 동기화는 진행 상태와 취소 가능 여부를 텍스트로 안내한다.

## 12. Accessibility

- 일반 텍스트 대비는 WCAG AA 4.5:1 이상을 목표로 한다.
- 큰 텍스트 대비는 최소 3:1을 유지한다.
- Focus ring을 제거하지 않는다.
- 모든 기능은 키보드로 사용할 수 있어야 한다.
- 상태는 색상 외에 텍스트, 아이콘 또는 pattern을 제공한다.
- Screen reader가 객체 type, status, owner, due date를 의미 있는 순서로 읽게 한다.
- Modal이 열리면 focus를 내부에 유지하고 닫은 후 원래 위치로 돌려준다.
- Error summary와 field-level error를 함께 제공한다.
- 표에는 header scope와 caption을 제공한다.
- 터치 대상은 최소 44×44px를 권장한다.

## 13. Responsive Behavior

| 구간 | 너비 | 동작 |
|---|---:|---|
| Mobile | `< 768px` | 한 열 카드, bottom sheet filter, 핵심 열만 표시 |
| Tablet | `768–1279px` | 8-column, 접을 수 있는 navigation, 2열 카드 |
| Desktop | `1280–1599px` | 12-column, 고정 navigation, 3~4열 카드 |
| Wide | `≥ 1600px` | Content max-width 유지, 표와 timeline에 여유 배분 |

- Table은 작은 화면에서 무조건 가로 스크롤시키지 않고 중요 정보를 card row로 변환한다.
- Decision의 선택지와 근거는 모바일에서도 생략하지 않는다.
- Hover에만 존재하는 기능을 만들지 않는다.
- Desktop과 모바일의 정보 우선순위는 같아야 한다.

## 14. Do / Do Not

### 14.1 Do

- 차콜 배경과 밝은 텍스트로 정밀하고 차분한 화면을 만든다.
- 1px 경계선과 작은 명도 차이로 계층을 구분한다.
- 첫 화면에 필요한 개입, Blocked, Decision을 먼저 둔다.
- 카드마다 Owner, Status, Due Date, 최신성, 근거를 일관되게 표시한다.
- 위험색은 의미가 있는 항목에만 제한적으로 사용한다.
- 제목과 버튼에서 판단 또는 행동 결과를 직접 말한다.
- AI 제안과 확정된 사실을 시각적으로 구분한다.
- 로봇 이미지는 제한적인 브랜드 순간에만 사용한다.
- 한글 가독성과 장시간 사용을 우선한다.
- 직원의 입력 부담을 줄이는 quick action과 progressive disclosure를 제공한다.

### 14.2 Do Not

- BMW 로고, M 삼색 띠, BMW 전용 서체 또는 고유 문구를 복제하지 않는다.
- 운영 대시보드에 full-bleed 이미지를 반복하지 않는다.
- 80px 대문자 제목이나 300 Light 본문을 사용하지 않는다.
- 마케팅용 96px 여백을 업무 화면에 그대로 적용하지 않는다.
- 모든 카드에 강한 색, shadow, gradient를 넣지 않는다.
- 상태를 색상만으로 구분하지 않는다.
- 한 화면에 Project lifecycle 전체를 동일한 중요도로 펼치지 않는다.
- 메시지 수, 온라인 시간, 작성량을 성과 KPI처럼 시각화하지 않는다.
- AI 추천을 확정된 사실처럼 표시하지 않는다.
- `확인`, `처리`, `자세히`처럼 결과를 알 수 없는 버튼 문구를 사용하지 않는다.
- Blocked를 개인 실패처럼 표현하거나 공개적으로 순위를 매기지 않는다.

## 15. Page-level Requirements

### 15.1 Home / My Work

- 첫 요소는 오늘 사용자가 직접 해야 하는 Task, Review, Decision, Action이다.
- `2분 업데이트` quick action을 제공한다.
- `변경 없음`, `상태 갱신`, `Blocked 전환`, `Due Date 조정 요청`을 빠르게 선택할 수 있게 한다.
- 관리자가 아니면 조직 전체 Project Health를 기본 노출하지 않는다.

### 15.2 Management Overview

- 상단에 `오늘 필요한 개입`을 표시한다.
- Critical과 Amber를 먼저 정렬하되 사용자 지정 pin을 허용한다.
- Health 카드에는 상태보다 변화 이유를 더 중요하게 표시한다.
- 전사 활동량 대신 결과, 위험, 결정 지연과 데이터 품질을 보여준다.

### 15.3 Project Detail

- Objective와 Success Criteria를 접지 않고 상단에 둔다.
- Health 근거와 Owner 확인값이 다르면 두 값을 함께 표시한다.
- Task, Issue, Decision, Action, Result 사이 relation을 탐색할 수 있어야 한다.
- Timeline에는 의미 있는 변경만 기본 표시한다.

### 15.4 Decision Queue

- Needed By가 가까운 순서, 지연 영향이 큰 순서로 정렬한다.
- 결정 질문, 선택지, 추천안, 근거를 같은 화면에서 검토할 수 있게 한다.
- `Decided` 처리 시 결론과 Rationale을 요구한다.

### 15.5 Issues / Blocked

- Severity, 경과일, 영향, Help Needed From을 첫 행에서 읽을 수 있어야 한다.
- 오래된 Blocked를 큰 숫자보다 구체적인 기간으로 표시한다.
- 해결을 위한 연결 Decision과 Action을 바로 생성할 수 있게 한다.

### 15.6 Brief Center

- 사실, AI 해석, 추천을 각각 다른 label로 표시한다.
- 문단마다 source와 data-as-of를 연결한다.
- 발행 전 검토자와 변경사항을 보여준다.
- 중요 변화가 없으면 짧은 `중요 변화 없음` 상태를 사용한다.

### 15.7 AI Inbox

- 후보 type, confidence, 중복 가능성, source를 한눈에 보여준다.
- 승인보다 source 검토가 먼저 일어나도록 layout을 구성한다.
- Bulk approval은 동일 source와 낮은 위험의 후보에만 허용한다.
- Owner, Due Date, Decision은 개별 확인 없이 bulk approval할 수 없다.

## 16. Implementation Notes

### 16.1 CSS Semantic Variables

```css
:root {
  --color-canvas: #0b0d10;
  --color-surface-1: #111419;
  --color-surface-2: #171a20;
  --color-surface-3: #1e2229;
  --color-text-primary: #f4f6f8;
  --color-text-secondary: #c1c7d0;
  --color-text-muted: #858d99;
  --color-border-subtle: #262b33;
  --color-border-default: #343b46;
  --color-accent-primary: #4b8dff;
  --color-status-critical: #ff5c5c;
  --color-status-warning: #f2b84b;
  --color-status-success: #35c878;
  --color-status-unknown: #8c95a3;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  --space-12: 48px;

  --radius-control: 4px;
  --radius-card: 6px;
  --radius-modal: 8px;
}
```

### 16.2 Component Naming

표현보다 역할 중심의 이름을 사용한다.

좋은 예:

```text
InterventionCard
ProjectHealthCard
DecisionQueue
EvidenceLink
FreshnessIndicator
AISuggestionPanel
BlockedIssuePanel
```

피할 예:

```text
BlackCard
BMWPanel
RedBox
CoolDashboardTile
```

### 16.3 State Coverage

모든 주요 컴포넌트는 다음 상태를 정의한다.

```text
default
hover
focus-visible
selected
loading
empty
error
disabled
read-only
permission-denied
stale-data
```

## 17. Design Acceptance Criteria

### DAC-01 정보 우선순위

- 관리자는 Home 진입 후 스크롤 없이 필요한 개입, 신규 Blocked, 대기 Decision 중 최소 하나를 확인할 수 있다.

### DAC-02 상태 판독

- 모든 Health, Priority, Status는 색상을 제거해도 텍스트 또는 아이콘으로 구분할 수 있다.

### DAC-03 입력 시간

- 기존 Task의 의미 있는 상태 갱신은 일반 사용자 테스트 중앙값 2분 이내에 완료된다.

### DAC-04 Blocked 등록

- Task에서 Blocked 전환과 Issue 필수정보 입력을 별도 페이지 이동 없이 3분 이내 완료할 수 있다.

### DAC-05 근거 추적

- Brief와 AI 제안의 모든 중요 주장에는 한 번의 동작으로 열 수 있는 source 또는 `근거 없음` 표시가 있다.

### DAC-06 AI 구분

- 사용자는 5초 이내에 확정된 데이터와 AI 제안을 시각적으로 구분할 수 있다.

### DAC-07 접근성

- 핵심 사용자 흐름은 키보드만으로 수행 가능하고 text contrast는 WCAG AA를 충족한다.

### DAC-08 반응형

- 360px 너비에서 가로 페이지 스크롤 없이 My Work, Decision 검토와 Blocked 등록이 가능하다.

### DAC-09 데이터 최신성

- Project, Task, Brief 화면은 마지막 의미 있는 업데이트 또는 데이터 기준 시각을 항상 표시한다.

### DAC-10 브랜드 독립성

- 배포 화면에는 BMW 로고, M 삼색 띠, BMW 전용 서체, BMW 고유 문구가 포함되지 않는다.

### DAC-11 경고 절제

- Critical 카드가 아닌 일반 카드의 90% 이상은 원색 배경을 사용하지 않는다.

### DAC-12 문구 명확성

- 주요 버튼은 행동 결과가 드러나는 동사형 문구를 사용하며 `확인`, `처리`, `자세히`, `Submit`을 단독 label로 사용하지 않는다.

## 18. 최종 디자인 판단

MIS는 BMW M 마케팅 화면을 닮은 제품이 아니라, 첨부 이미지가 전달하는 **정밀한 기계 구조와 절제된 힘**을 업무 정보 구조로 번역한 제품이어야 한다. 어두운 차콜 화면, 날카로운 정보 계층, 얇은 경계선과 제한된 강조색은 채택한다. 전면 사진, 거대한 대문자, 과도한 여백과 브랜드 삼색 장식은 배제한다.

최종 결과는 사용자가 화면의 분위기보다 `어떤 결정과 행동이 필요한지`를 먼저 기억하게 해야 한다.
