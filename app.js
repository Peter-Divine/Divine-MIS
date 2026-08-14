const appContent = document.querySelector('#appContent');
const sidebar = document.querySelector('#sidebar');
const mobileOverlay = document.querySelector('#mobileOverlay');
const modalBackdrop = document.querySelector('#modalBackdrop');
const modalContent = document.querySelector('#modalContent');
const globalSearch = document.querySelector('#globalSearch');

const state = {
  currentView: 'overview',
  approvedCandidates: 0,
  lastFocusedElement: null,
  apiAvailable: false,
  connectors: null,
  dashboard: null,
  runtimeConfig: null,
  runtimeCandidates: [],
  workObjects: [],
  projects: [
    ['AI 비전 검사 자동화', 'DIV-2026-014', 'Red', '이정훈', 'In Progress', '2026.08.14', '핵심 시험 4일 지연', 68],
    ['스마트팩토리 데이터 허브', 'DIV-2026-009', 'Amber', '박서연', 'In Progress', '2026.08.28', '아키텍처 결정 대기', 54],
    ['A-17 고객 PoC', 'DIV-2026-017', 'Amber', '최유진', 'In Progress', '2026.08.21', '데모 범위 확인 필요', 46],
    ['R&D 지식자산 통합', 'DIV-2026-005', 'Green', '정민수', 'In Progress', '2026.09.04', '계획대로 진행 중', 81],
    ['Edge AI 성능 최적화', 'DIV-2026-011', 'Green', '한지우', 'Review', '2026.08.19', '최종 성능 검토 중', 91],
    ['설비 예지보전 모델', 'DIV-2026-020', 'Unknown', '오세훈', 'Planned', '2026.09.18', '필수 정보 확인 필요', 12]
  ]
};

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>'"]/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  })[character]);
}

function idempotencyKey(prefix) {
  return `${prefix}-${crypto.randomUUID()}`;
}

async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-MIS-Actor': '이용채',
      ...(options.headers || {})
    }
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error?.message || `API 요청이 실패했습니다. (${response.status})`);
    error.code = body.error?.code || `HTTP_${response.status}`;
    error.details = body.error?.details || null;
    throw error;
  }
  return body;
}

function connectorLabel(connector) {
  const labels = {
    CONNECTED: '연결됨', SYNCING: '동기화 중', DEGRADED: '일부 장애', FAILED: '연결 실패',
    NOT_CONFIGURED: '설정 필요', CONFIGURED_UNVERIFIED: '검증 필요', DISABLED: '비활성'
  };
  return labels[connector?.state] || '확인 불가';
}

function formatTime(value) {
  if (!value) return '성공 기록 없음';
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

async function loadRuntimeData({ rerender = true } = {}) {
  const banner = document.querySelector('#runtimeBanner');
  try {
    const [status, dashboard, candidates, workObjects, runtimeConfig] = await Promise.all([
      apiRequest('/api/v1/connectors/status'),
      apiRequest('/api/v1/dashboard'),
      apiRequest('/api/v1/ai-candidates?status=PENDING'),
      apiRequest('/api/v1/work-objects'),
      apiRequest('/api/v1/config')
    ]);
    state.apiAvailable = true;
    state.connectors = status.connectors;
    state.dashboard = dashboard;
    state.runtimeConfig = runtimeConfig;
    state.runtimeCandidates = candidates.items || [];
    const notionObjects = workObjects.items || [];
    state.workObjects = notionObjects;
    if (notionObjects.some(item => item.type === 'PROJECT')) {
      state.projects = notionObjects.filter(item => item.type === 'PROJECT').map(item => [
        item.title,
        item.attributes?.['Project ID'] || item.notionPageId.slice(0, 8),
        item.attributes?.Health || item.attributes?.건강도 || 'Unknown',
        item.owner?.name || item.owner?.email || '확인 필요',
        item.status,
        item.dueOrTargetAt ? item.dueOrTargetAt.slice(0, 10).replaceAll('-', '.') : '확인 필요',
        item.attributes?.['Health Reason'] || item.attributes?.['위험 근거'] || '근거 확인 필요',
        Number(item.attributes?.Progress || item.attributes?.진척 || 0)
      ]);
    }
    updateRuntimeIndicators();
    if (rerender && state.currentView !== 'overview') renderView(state.currentView);
    if (banner) {
      const notion = state.connectors.notion;
      const summary = `Notion ${connectorLabel(notion)} · Teams ${connectorLabel(state.connectors.teams)} · Email ${connectorLabel(state.connectors.email)}`;
      banner.textContent = notion?.state === 'CONNECTED' && notion?.researchState === 'CONNECTED'
        ? `${summary}. 승인된 연구기록 위치와 업무 DB의 실제 데이터를 사용합니다.`
        : notion?.state === 'CONNECTED'
          ? `${summary}. 업무 DB는 연결됐지만 연구기록 최상위 페이지가 지정되지 않았습니다.`
          : `${summary}. 외부 데이터가 연결되지 않아 업무 카드는 화면 검토용 샘플입니다.`;
    }
  } catch (error) {
    state.apiAvailable = false;
    if (banner) banner.textContent = 'MIS API에 연결할 수 없습니다. 현재 화면은 샘플 데이터이며 외부 시스템과 동기화되지 않습니다.';
    updateRuntimeIndicators();
  }
}

function updateRuntimeIndicators() {
  const notion = state.connectors?.notion;
  const stateLabel = connectorLabel(notion);
  const stateText = document.querySelector('#connectorStateText');
  const syncText = document.querySelector('#syncText');
  const syncState = document.querySelector('#syncStateText');
  const freshness = document.querySelector('#dataFreshness');
  if (stateText) stateText.innerHTML = `<i class="live-dot ${notion?.state === 'CONNECTED' ? '' : 'unknown-state'}"></i> Notion ${stateLabel}`;
  if (syncText) syncText.textContent = formatTime(notion?.lastSuccessfulSync);
  if (syncState) syncState.textContent = notion?.state || (state.apiAvailable ? '확인 불가' : 'API OFFLINE');
  if (freshness) freshness.innerHTML = `<i class="live-dot ${state.dashboard?.dataAsOf ? '' : 'unknown-state'}"></i><span>데이터 기준 ${state.dashboard?.dataAsOf ? formatTime(state.dashboard.dataAsOf) : '없음'}</span>`;
  if (state.currentView === 'overview' && state.dashboard) {
    const counts = state.dashboard.counts || {};
    const health = state.dashboard.health || {};
    document.querySelector('#blockedMetric')?.replaceChildren(String(counts.blocked ?? 0));
    document.querySelector('#decisionMetric')?.replaceChildren(String(counts.pendingDecisions ?? 0));
    document.querySelector('#dueMetric')?.replaceChildren(String(counts.dueWithinSevenDays ?? 0));
    document.querySelector('#healthMetric')?.replaceChildren(String((health.Red || 0) + (health.Amber || 0)));
  }
}

const views = {
  'my-work': () => `
    <section class="view-page">
      ${pageHeader('오늘의 업무', '내 업무', '오늘 처리할 일과 업데이트가 필요한 업무를 모았습니다.', '<button class="primary-button" data-action="quick-update">+ 2분 업데이트</button>')}
      <div class="summary-strip">
        ${summaryCell('오늘 할 일', '7', '기한 오늘 2건')}
        ${summaryCell('업데이트 필요', '3', '3근무일 무변경')}
        ${summaryCell('Review 요청', '2', '내 검토를 기다림')}
        ${summaryCell('내 결정 / Action', '4', '오늘 결정 1건')}
      </div>
      <div class="section-toolbar">
        <div class="filter-group" data-filter-group><button class="filter-button active" data-filter="all">전체 7</button><button class="filter-button" data-filter="today">오늘</button><button class="filter-button" data-filter="blocked">Blocked</button><button class="filter-button" data-filter="review">Review</button></div>
        <button class="secondary-button">마감일순 ↕</button>
      </div>
      <div class="card-grid searchable-grid">
        ${workCard('DIV-TSK-108', '센서 납품사 변경안 검토', '스마트팩토리 데이터 허브', 'In Progress', 'today', '이용채', '오늘 18:00', 'B사 샘플 검증 결과를 확인하고 최종 승인한다.')}
        ${workCard('DIV-TSK-097', 'Vision 모듈 시험 환경 복구', 'AI 비전 검사 자동화', 'Blocked', 'blocked', '이정훈', '기한 초과 1일', '품질팀과 조명 캘리브레이션 기준을 확정한다.')}
        ${workCard('DIV-TSK-116', '데이터 분류체계 최종 검토', 'R&D 지식자산 통합', 'Review', 'review', '이용채', '08.08', '분류 샘플 30건의 일관성을 확인한다.')}
        ${workCard('DIV-ACT-041', '고객 데모 시나리오 회신', 'A-17 고객 PoC', 'Open', 'today', '최유진', '오늘 15:00', '고객에게 확정 범위와 준비 항목을 회신한다.')}
        ${workCard('DIV-TSK-121', 'Edge 모델 메모리 프로파일링', 'Edge AI 성능 최적화', 'In Progress', 'all', '한지우', '08.11', '메모리 피크를 1.2GB 이하로 줄인다.')}
        ${workCard('DIV-TSK-124', '예지보전 학습 데이터 범위 정의', '설비 예지보전 모델', 'Not Started', 'all', '오세훈', '08.12', '설비 3종의 필수 신호와 기간을 확정한다.')}
      </div>
    </section>`,

  projects: () => `
    <section class="view-page">
      ${pageHeader('프로젝트 포트폴리오', '프로젝트', '건강도와 근거, 목표일까지의 위험을 한눈에 확인합니다.', '<button class="primary-button" data-action="new-project">+ 프로젝트 생성</button>')}
      <div class="summary-strip">
        ${summaryCell('활성', '12', '지난주와 동일')}${summaryCell('Red / Amber', '5', '1건 악화')}${summaryCell('2주 내 Milestone', '8', '2건 위험')}${summaryCell('정보 최신성', '92%', '1건 Unknown')}
      </div>
      <div class="section-toolbar">
        <div class="filter-group" data-filter-group><button class="filter-button active" data-filter="all">전체</button><button class="filter-button" data-filter="Red">Red 2</button><button class="filter-button" data-filter="Amber">Amber 3</button><button class="filter-button" data-filter="Green">Green 6</button><button class="filter-button" data-filter="Unknown">Unknown 1</button></div>
        <button class="secondary-button">건강도순 ↕</button>
      </div>
      <div class="table-panel">
        <table class="data-table searchable-table">
          <caption>프로젝트 건강도와 목표일 현황</caption><thead><tr><th scope="col">프로젝트</th><th scope="col">Health</th><th scope="col">Owner</th><th scope="col">상태</th><th scope="col">목표일</th><th scope="col">진척</th></tr></thead>
          <tbody>${state.projects.map(projectRow).join('')}</tbody>
        </table>
      </div>
    </section>`,

  decisions: () => `
    <section class="view-page">
      ${pageHeader('결정 대기열', '의사결정', '선택지와 근거를 확인하고, 필요한 결정을 기한 안에 확정합니다.', '<button class="primary-button" data-action="new-decision">+ 결정 요청 생성</button>')}
      <div class="summary-strip">${summaryCell('실제 Decision', String(state.workObjects.filter(item => item.type === 'DECISION' && !['Decided', 'Cancelled'].includes(item.status)).length), 'Notion 동기화 기준')}${summaryCell('연동 발견 후보', String(state.runtimeCandidates.filter(item => item.candidateType === 'DECISION').length), '승인 전 후보')}${summaryCell('데이터 기준', state.dashboard?.dataAsOf ? formatTime(state.dashboard.dataAsOf) : '없음', '최신성 확인')}${summaryCell('연동 상태', connectorLabel(state.connectors?.notion), 'Notion 기준')}</div>
      ${state.runtimeCandidates.some(item => item.candidateType === 'DECISION') ? `<div class="subsection-head"><h2>Notion·Teams·Email에서 발견한 결정 후보</h2><p>원문 근거를 확인하고 승인해야 공식 Decision이 됩니다.</p></div><div class="card-grid searchable-grid">${state.runtimeCandidates.filter(item => item.candidateType === 'DECISION').map(apiCandidateCard).join('')}</div>` : '<div class="empty-state"><strong>연동에서 발견한 실제 결정 후보가 없습니다.</strong>연결 위치를 검증하고 동기화하면 이곳에 표시됩니다.</div>'}
      <div class="subsection-head"><h2>화면 검토용 결정 카드</h2><p>아래 항목은 UI 확인용 샘플이며 실제 업무 데이터가 아닙니다.</p></div>
      <div class="section-toolbar"><div class="filter-group" data-filter-group><button class="filter-button active" data-filter="all">전체 대기</button><button class="filter-button" data-filter="mine">내 결정</button><button class="filter-button" data-filter="urgent">3일 내</button></div><button class="secondary-button">Needed By순 ↕</button></div>
      <div class="card-grid searchable-grid">
        ${decisionCard('sensor', 'urgent mine', '오늘 · 18:00', '센서 납품사를 B사로 변경할까요?', '스마트팩토리 데이터 허브', '생산 검증 3일 지연 및 납기 위험', 'B사로 변경 후 병행 검증', 94)}
        ${decisionCard('architecture', 'urgent', 'D-2 · 08.09', '데이터 허브 저장 구조를 어떻게 가져갈까요?', '스마트팩토리 데이터 허브', '개발 착수 및 인프라 계약 지연', 'Hybrid 구조로 1차 출시', 88)}
        ${decisionCard('scope', 'mine urgent', 'D-3 · 08.10', 'A-17 데모 범위를 축소할까요?', 'A-17 고객 PoC', '범위 유지 시 검증 시간 2일 부족', '필수 시나리오 3개로 축소', 82)}
        ${decisionCard('gpu', 'all', '08.14', 'Edge AI용 GPU 모듈을 선구매할까요?', 'Edge AI 성능 최적화', '리드타임 5주, 프로젝트 목표일 영향', '검증용 3대 우선 구매', 76)}
      </div>
    </section>`,

  issues: () => `
    <section class="view-page">
      ${pageHeader('장애물과 지원 요청', '이슈 / Blocked', '영향과 경과시간을 기준으로 장애물을 조기에 해소합니다.', '<button class="primary-button" data-action="new-issue">+ 이슈 등록</button>')}
      <div class="summary-strip">${summaryCell('열린 이슈', '9', 'Critical 1 · High 3')}${summaryCell('Blocked 업무', '4', '3일 이상 2건')}${summaryCell('평균 해결시간', '2.6일', '지난주 -0.3일')}${summaryCell('지원 대기', '3', '내 지원 필요 1건')}</div>
      <div class="section-toolbar"><div class="filter-group" data-filter-group><button class="filter-button active" data-filter="all">전체</button><button class="filter-button" data-filter="critical">Critical</button><button class="filter-button" data-filter="high">High</button><button class="filter-button" data-filter="mine">내 지원 필요</button></div><button class="secondary-button">경과일순 ↕</button></div>
      <div class="card-grid searchable-grid">
        ${issueCard('critical mine', '6일', 'Critical', 'Vision 시험 조명 편차로 검증 중단', 'AI 비전 검사 자동화', '고객 검수 일정 4일 이상 지연 가능', '품질팀 · 이용채', '오늘 14:00')}
        ${issueCard('high', '4일', 'High', 'PLC 통신 규격 문서 불일치', '스마트팩토리 데이터 허브', '인터페이스 개발 재작업 위험', '제어팀 · 박서연', '08.08')}
        ${issueCard('high', '2일', 'High', '고객 데모 데이터 반출 승인 대기', 'A-17 고객 PoC', '데모 리허설 착수 불가', '보안 담당 · 최유진', '오늘 16:00')}
        ${issueCard('all', '1일', 'Medium', '연구기록 메타데이터 누락', 'R&D 지식자산 통합', '검색 품질 저하, 일정 영향 없음', 'R&D팀 · 정민수', '08.11')}
      </div>
    </section>`,

  results: () => `
    <section class="view-page">
      ${pageHeader('검증된 결과', '주요 결과', '완료 활동보다 무엇이 검증되었고 어떤 가치가 생겼는지 먼저 보여줍니다.', '<button class="primary-button" data-action="register-result">+ Result 등록</button>')}
      <div class="summary-strip">${summaryCell('이번 주 Final', '6', '검증 근거 연결 100%')}${summaryCell('Success Criteria 달성', '4', '신규 달성 2건')}${summaryCell('Review 대기', '2', '검토자 지정 완료')}${summaryCell('연구기록 연결', '124', '어제 18건 추가')}</div>
      <div class="card-grid searchable-grid">
        ${resultCard('불량 검출 정확도 97.8% 달성', 'AI 비전 검사 자동화', '목표 96% 대비 1.8%p 초과 달성해 고객 검수 기준을 충족했습니다.', '성능 검증 리포트 · 시험 데이터 2종', '이정훈', '오늘 07:43')}
        ${resultCard('연구기록 124건 연결 완료', 'R&D 지식자산 통합', '연구 결과의 재검색과 Project 연결이 가능해졌습니다.', '샘플 30건 분류 일관성 검수 통과', '정민수', '어제 16:42')}
        ${resultCard('Edge 모델 메모리 18% 절감', 'Edge AI 성능 최적화', '현장 장치의 1.2GB 메모리 제한 안에서 안정적으로 실행됩니다.', '30분 부하 시험 · 메모리 프로파일', '한지우', '08.06 14:20')}
      </div>
    </section>`,

  briefs: () => `
    <section class="view-page">
      ${pageHeader('관리자 Brief', 'Brief 센터', '사실·AI 추론·추천을 구분해 검토하고 근거와 함께 발행합니다.', '<button class="primary-button" data-action="publish-brief">검토 완료 · 발행</button>')}
      <div class="brief-layout">
        <aside class="brief-list">
          <button class="active"><strong>Daily Brief</strong><span>오늘 · 초안</span></button>
          <button><strong>Weekly Brief</strong><span>08.06 · 검토 완료</span></button>
          <button><strong>Daily Brief</strong><span>08.06 · 발행됨</span></button>
          <button><strong>Daily Brief</strong><span>08.05 · 발행됨</span></button>
        </aside>
        <article class="brief-document">
          <header class="brief-doc-head"><div><span class="modal-kicker">2026. 08. 07 · 08:30 KST</span><h2>일일 경영 Brief</h2><p>전 영업일 08:30 이후 의미 있는 변화 · 데이터 기준 08:27</p></div><span class="status-pill pending">검토 필요</span></header>
          ${briefSection('1. 오늘 필요한 결정', [
            briefEntry('●', 'fact-label', '센서 납품사 변경 결정 · 오늘 18:00', 'B사 샘플은 성능 기준을 통과했고, A사 납품은 5일 지연되었습니다.', '근거 3'),
            briefEntry('✦', 'recommend-label', '권장 개입: B사 변경 승인', '검증 병행 조건으로 변경하면 생산 검증 지연을 3일 줄일 수 있습니다.', '이유 보기')
          ])}
          ${briefSection('2. Blocked & 일정 위험', [
            briefEntry('●', 'fact-label', 'Vision 시험 환경 복구 · 4일째 Blocked', '조명 편차가 허용치 8%를 초과했습니다. 품질팀 지원이 오늘 14:00 필요합니다.', '원문 ↗'),
            briefEntry('✦', 'reasoning-label', 'AI 추론: 고객 검수 일정 위험이 높습니다.', '복구가 내일까지 완료되지 않으면 08.14 목표일 충족 가능성이 낮아집니다.', '신뢰 높음')
          ])}
          ${briefSection('3. 새로 확인된 결과', [
            briefEntry('✓', 'fact-label', '불량 검출 정확도 97.8% 달성', '목표 96%를 초과 달성했습니다. 검증 리포트와 원본 데이터가 연결되어 있습니다.', '근거 2')
          ])}
          <div class="modal-actions"><button class="secondary-button">사실 수정 요청</button><button class="primary-button" data-action="publish-brief">검토 완료 · 발행</button></div>
        </article>
      </div>
    </section>`,

  'ai-inbox': () => `
    <section class="view-page">
      ${pageHeader('승인 전 후보', 'AI 제안함', '허용된 원문에서 찾은 후보입니다. 승인 전에는 Notion의 공식 상태를 변경하지 않습니다.', '<button class="secondary-button" data-action="meeting-note">회의 메모 분석</button>')}
      <div class="summary-strip">${summaryCell('검토 대기', String(state.runtimeCandidates.length), state.apiAvailable ? '실제 후보' : 'API 연결 필요')}${summaryCell('Action 후보', String(state.runtimeCandidates.filter(item => item.candidateType === 'ACTION').length), '사람 승인 필요')}${summaryCell('Decision 후보', String(state.runtimeCandidates.filter(item => item.candidateType === 'DECISION').length), '개별 확인 필요')}${summaryCell('데이터 상태', state.apiAvailable ? 'API 연결' : '오프라인', '실데이터 여부 확인')}</div>
      <div class="section-toolbar"><div class="filter-group" data-filter-group><button class="filter-button active" data-filter="all">전체 5</button><button class="filter-button" data-filter="action">Action</button><button class="filter-button" data-filter="decision">Decision</button><button class="filter-button" data-filter="unknown">확인 필요</button></div><button class="secondary-button">신뢰도순 ↕</button></div>
      <div class="card-grid searchable-grid" id="aiCardGrid">${state.runtimeCandidates.length
        ? state.runtimeCandidates.map(apiCandidateCard).join('')
        : '<div class="empty-state"><strong>검토할 실제 후보가 없습니다.</strong>Email·Teams를 동기화하거나 회의 메모를 분석하면 후보가 여기에 표시됩니다.</div>'}</div>
    </section>`,

  admin: () => `
    <section class="view-page">
      ${pageHeader('시스템 설정', '관리', '연결, 권한, 알림, AI 정책과 감사 상태를 관리합니다.', '<button class="secondary-button" id="adminSync">Notion 지금 동기화</button>')}
      <div class="settings-grid">
        ${connectorSettingsCard('Notion', state.connectors?.notion)}
        ${connectorSettingsCard('Email', state.connectors?.email)}
        ${connectorSettingsCard('Microsoft Teams', state.connectors?.teams)}
        ${settingsCard('동기화 정책', '실시간 push가 아니라 검증된 위치를 polling합니다.', [['자동 동기화', state.runtimeConfig?.syncIntervalMinutes > 0 ? `${state.runtimeConfig.syncIntervalMinutes}분마다` : '꺼짐 · 수동 동기화'], ['중복 실행 방지', 'Connector별 적용'], ['공식 상태 변경', '사람 승인 필수']])}
        ${settingsCard('권한 및 사용자 · 구현 필요', '현재 수치는 저장·검증되지 않습니다.', [['RBAC', '미구현'], ['Project 범위', '미구현'], ['Notion 원문 권한 재검증', '미구현']])}
        ${settingsToggleCard('AI 안전 정책', '공식 상태 변경에는 항상 사람의 승인이 필요합니다.', [['사람 승인 필수', true], ['근거 링크 필수', true], ['불확실성 표시', true], ['원문 장기 보관', false]])}
        ${settingsToggleCard('알림 정책', '같은 대상·사유는 24시간 내 중복 발송하지 않습니다.', [['Critical 즉시 알림', true], ['Daily 묶음 알림', true], ['3일 무변경 확인', true], ['Teams 알림 (Phase 2)', false]])}
        ${settingsCard('데이터 품질 · 구현 필요', '실제 동기화 데이터 기준 자동 점검은 아직 구현되지 않았습니다.', [['필수 필드 검사', '미구현'], ['오래된 Task 검사', '미구현'], ['Done/Result 모순 검사', '미구현']])}
        ${settingsCard('감사 및 보존', '중요 변경은 수정 불가능한 감사로그로 보관', [['오늘 감사 이벤트', '128건'], ['보존 기간', '1년'], ['최근 Backup', '오늘 02:00'], ['복원 점검', '정상']])}
      </div>
    </section>`
};

function pageHeader(kicker, title, description, actions = '') {
  return `<header class="page-head"><div><p class="eyebrow">${kicker}</p><h1>${title}</h1><p>${description}</p></div><div class="page-head-actions">${actions}</div></header>`;
}

function summaryCell(label, value, detail) {
  return `<div class="summary-cell"><span>${label}</span><strong>${value}</strong><small>${detail}</small></div>`;
}

function workCard(id, title, project, status, filter, owner, due, next) {
  const statusClass = status === 'Blocked' ? 'blocked' : status === 'Review' ? 'review' : status === 'In Progress' ? 'progress' : '';
  return `<article class="work-card search-item" data-filter-value="${filter} ${status.toLowerCase()}"><div class="card-top"><span class="status-pill ${statusClass}">${status}</span><span class="muted">${id}</span></div><h3>${title}</h3><p>${project}</p><div class="card-meta"><div><span>Owner</span><strong>${owner}</strong></div><div><span>Due date</span><strong>${due}</strong></div></div><div class="evidence-box"><strong>Next Action</strong><br>${next}</div><div class="card-actions"><button class="secondary-button" data-action="no-change">변경 없음</button><button class="primary-button" data-action="quick-update">상태 갱신</button></div></article>`;
}

function projectRow(p) {
  const [name, id, health, owner, status, date, reason, progress] = p;
  const color = health === 'Red' ? 'red-text' : health === 'Amber' ? 'amber-text' : health === 'Green' ? 'green-text' : 'gray-text';
  return `<tr class="search-item" data-filter-value="${health}" data-project="${name}"><td data-label="프로젝트"><span class="table-title"><strong>${name}</strong><small>${id} · ${reason}</small></span></td><td data-label="Health"><span class="health-label ${color}">${health}</span></td><td data-label="Owner">${owner}</td><td data-label="상태"><span class="status-pill progress">${status}</span></td><td data-label="목표일">${date}</td><td data-label="진척"><div class="progress-track"><span style="width:${progress}%"></span></div><span class="muted">${progress}%</span></td></tr>`;
}

function decisionCard(id, filter, due, question, project, impact, recommendation, confidence) {
  return `<article class="work-card search-item" data-filter-value="${filter}"><div class="card-top"><span class="tag ${filter.includes('urgent') ? 'danger' : 'warning'}">▲ ${due}</span><span class="source-badge">근거 ${id === 'sensor' ? 3 : 2}</span></div><h3>${question}</h3><p>${project}</p><div class="card-meta"><div><span>지연 영향</span><strong>${impact}</strong></div><div><span>데이터 기준</span><strong>오늘 08:21</strong></div></div><div class="evidence-box"><strong>담당자 추천안</strong><br>${recommendation}</div><div class="card-actions"><button class="secondary-button">근거 원문 보기</button><button class="primary-button" data-decision="${id}">결정 검토</button></div></article>`;
}

function issueCard(filter, age, severity, title, project, impact, help, check) {
  const sevClass = severity === 'Critical' ? 'danger' : severity === 'High' ? 'warning' : 'neutral';
  return `<article class="issue-card search-item" data-filter-value="${filter}"><div class="card-top"><span class="tag ${sevClass}">● ${severity}</span><span class="age-badge">Blocked · ${age}</span></div><h3>${title}</h3><p>${project}</p><div class="card-meta"><div><span>영향</span><strong>${impact}</strong></div><div><span>지원 필요</span><strong>${help}</strong></div></div><div class="evidence-box"><strong>다음 확인일</strong><br>${check} · 원문과 최신성 확인 가능</div><div class="card-actions"><button class="secondary-button">근거 원문 보기</button><button class="primary-button" data-action="resolve-issue">해결 상태 갱신</button></div></article>`;
}

function resultCard(title, project, value, evidence, owner, completed) {
  return `<article class="work-card search-item" data-filter-value="result final"><div class="card-top"><span class="tag success">✓ Final</span><span class="source-badge">근거 연결됨</span></div><h3>${title}</h3><p>${project}</p><div class="evidence-box"><strong>검증된 가치</strong><br>${value}</div><div class="card-meta"><div><span>Acceptance Evidence</span><strong>${evidence}</strong></div><div><span>완료</span><strong>${owner} · ${completed}</strong></div></div><div class="card-actions"><button class="secondary-button">산출물 보기</button><button class="primary-button">근거 원문 보기</button></div></article>`;
}

function briefSection(title, entries) { return `<section class="brief-section"><h3>${title}</h3>${entries.join('')}</section>`; }
function briefEntry(icon, label, title, text, source) { return `<div class="brief-entry"><span class="${label}">${icon}</span><div><strong>${title}</strong><p>${text}</p></div><span class="source-badge">${source}</span></div>`; }

function aiCard(filter, type, title, fields, excerpt, confidence, extra = '') {
  const confidenceText = confidence >= 90 ? '높음' : confidence >= 80 ? '중간' : '낮음';
  const missingEvidence = extra.includes('unknown');
  return `<article class="ai-card search-item" data-filter-value="${filter} ${extra}"><div class="card-top"><span class="ai-badge">✦ AI 제안 · ${type}</span><span class="confidence">Confidence: ${confidenceText}</span></div><div class="evidence-box"><strong>${missingEvidence ? '근거 원문 · 확인 필요' : '근거 원문 · 회의 메모 · 오늘 09:12'}</strong><br>${excerpt}</div><h3>${title}</h3><p>${fields}</p><div class="card-actions"><button class="ghost-button" data-action="reject-ai">후보 무시</button><button class="secondary-button" data-action="edit-ai">수정 후 승인</button><button class="primary-button" data-action="approve-ai" ${missingEvidence ? 'disabled title="Owner 확인 후 승인할 수 있습니다."' : ''}>후보 승인</button></div>${missingEvidence ? '<p class="button-help">Owner를 확인해야 승인할 수 있습니다.</p>' : ''}</article>`;
}

function apiCandidateCard(candidate) {
  const fields = candidate.proposedFields || {};
  const missingConfirmation = ['ACTION', 'TASK', 'DECISION'].includes(candidate.candidateType) && (!fields.ownerNotionUserId || !fields.dueDate);
  const filter = candidate.candidateType.toLowerCase();
  return `<article class="ai-card search-item" data-filter-value="${escapeHtml(filter)} ${missingConfirmation ? 'unknown' : ''}" data-candidate-id="${escapeHtml(candidate.id)}"><div class="card-top"><span class="ai-badge">✦ AI 제안 · ${escapeHtml(candidate.candidateType)} 후보</span><span class="confidence">Confidence: ${escapeHtml(candidate.confidence)}</span></div><div class="evidence-box"><strong>근거 원문 · ${escapeHtml(candidate.evidence?.sourceType || 'SOURCE')} · ${escapeHtml(formatTime(candidate.evidence?.sourceTimestamp))}</strong><br>${escapeHtml(candidate.evidence?.excerpt || '근거 없음 · 확인 필요')}</div><h3>${escapeHtml(candidate.title)}</h3><p>Owner: ${escapeHtml(fields.owner || '확인 필요')} · Due: ${escapeHtml(fields.dueDate || '확인 필요')}</p>${candidate.securityFlags?.length ? '<p class="button-help">신뢰할 수 없는 지시문 패턴이 감지되었습니다. 원문을 반드시 검토하세요.</p>' : ''}<div class="card-actions"><button class="ghost-button" data-action="reject-ai">후보 무시</button><button class="secondary-button" data-action="edit-ai">수정 후 승인</button><button class="primary-button" data-action="approve-ai" ${missingConfirmation ? 'disabled title="Owner와 Due Date 확인 후 승인할 수 있습니다."' : ''}>후보 승인</button></div>${missingConfirmation ? '<p class="button-help">Owner와 Due Date를 확인해야 승인할 수 있습니다.</p>' : ''}</article>`;
}

function settingsCard(title, desc, rows) { return `<article class="settings-card"><h3>${title}</h3><p>${desc}</p>${rows.map(([k,v]) => `<div class="setting-row"><span>${k}</span><strong>${v}</strong></div>`).join('')}</article>`; }
function settingsToggleCard(title, desc, rows) { return `<article class="settings-card"><h3>${title}</h3><p>${desc}</p>${rows.map(([k,v]) => `<div class="setting-row"><span>${k}</span><button class="toggle ${v ? 'on' : ''}" aria-label="${k} 켜기/끄기" aria-pressed="${v}"></button></div>`).join('')}</article>`; }

function connectorSettingsCard(name, connector) {
  const key = name === 'Notion' ? 'notion' : name === 'Email' ? 'email' : 'teams';
  const stateValue = connector?.state || (state.apiAvailable ? 'NOT_CONFIGURED' : 'API_OFFLINE');
  const stateClass = stateValue === 'CONNECTED' ? 'green-text' : stateValue === 'FAILED' ? 'red-text' : 'amber-text';
  const detail = connector?.error?.message || connector?.reason || (connector?.missing?.length ? `필요 설정: ${connector.missing.join(', ')}` : '실제 API 검증 결과를 표시합니다.');
  const boundaryLabels = {
    OWNER_MAILBOX_ONLY: '이용채 대표 메일함 1개만',
    EXPLICIT_TEAM_CHANNEL_ALLOWLIST: '승인된 Team·채널만'
  };
  const targetLabel = target => {
    if (target.mailbox) return `${target.mailbox}${target.folders?.length ? ' · 받은편지함/보낸편지함' : ''}`;
    if (target.kind === 'research_root') return `연구기록 · ${target.name || target.id}`;
    if (target.kind === 'data_source') return `${target.type} DB · ${target.name || target.id}`;
    if (target.teamId) return `${target.teamName || target.teamId} / ${target.channelName || target.channelId}`;
    return target.name || target.id || '확인 필요';
  };
  const targets = (connector?.targets || []).slice(0, 10);
  const targetRows = targets.length
    ? `<div class="connector-targets"><strong>연결 위치</strong><ul>${targets.map(target => `<li>${escapeHtml(targetLabel(target))}</li>`).join('')}</ul></div>`
    : '<div class="connector-targets"><strong>연결 위치</strong><p>검증된 위치 없음</p></div>';
  const discoverableTargets = (connector?.discoverableTargets || []).filter(item => !targets.some(target => target.id === item.id)).slice(0, 10);
  const discoverableRows = key === 'notion' && discoverableTargets.length
    ? `<div class="connector-targets"><strong>공유됨 · 연결 대상으로 선택 가능</strong><ul>${discoverableTargets.map(target => `<li>${escapeHtml(target.name || target.id)} · ${escapeHtml(target.kind)}</li>`).join('')}</ul><p>자동 선택하지 않습니다. 승인할 위치 ID만 환경변수에 지정하세요.</p></div>`
    : '';
  const boundary = connector?.accessBoundary ? `<div class="setting-row"><span>읽기 범위</span><strong>${escapeHtml(boundaryLabels[connector.accessBoundary] || connector.accessBoundary)}</strong></div>` : '';
  const scopes = connector?.scopes?.length ? `<div class="setting-row"><span>권한</span><strong>${escapeHtml(connector.scopes.join(', '))}</strong></div>` : '';
  const research = key === 'notion' ? `<div class="setting-row"><span>연구기록 본문</span><strong>${escapeHtml(connector?.researchState || 'NOT_CONFIGURED')}</strong></div>` : '';
  const discovered = connector?.accessibleLocationCount != null ? `<div class="setting-row"><span>공유 위치 발견</span><strong>${escapeHtml(connector.accessibleLocationCount)}개</strong></div>` : '';
  return `<article class="settings-card"><h3>${escapeHtml(name)} 연결</h3><p>${escapeHtml(detail)}</p><div class="setting-row"><span>연결 상태</span><strong class="health-label ${stateClass}">${escapeHtml(stateValue)}</strong></div>${research}${boundary}${scopes}${discovered}${targetRows}${discoverableRows}<div class="setting-row"><span>마지막 성공</span><strong>${escapeHtml(formatTime(connector?.lastSuccessfulSync))}</strong></div><div class="card-actions"><button class="secondary-button" data-connector-verify="${key}">연결 위치 검증</button><button class="primary-button" data-connector-sync="${key}" ${['DISABLED', 'NOT_CONFIGURED', 'API_OFFLINE'].includes(stateValue) ? 'disabled' : ''}>지금 동기화</button></div></article>`;
}

function renderView(view) {
  state.currentView = views[view] || view === 'overview' ? view : 'overview';
  if (state.currentView === 'overview') {
    appContent.replaceChildren(document.querySelector('#overviewView').content.cloneNode(true));
  } else {
    appContent.innerHTML = views[state.currentView]();
  }
  document.querySelectorAll('.nav-item').forEach(item => item.classList.toggle('active', item.dataset.view === state.currentView));
  globalSearch.value = '';
  closeMobileMenu();
  appContent.focus({ preventScroll: true });
  updateRuntimeIndicators();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function navigate(view) {
  if (!views[view] && view !== 'overview') view = 'overview';
  if (location.hash.slice(1) === view) renderView(view);
  else location.hash = view;
}

function openModal(html) {
  state.lastFocusedElement = document.activeElement;
  modalContent.innerHTML = html;
  modalBackdrop.classList.add('open');
  modalBackdrop.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  setTimeout(() => modalContent.querySelector('input, select, textarea, button')?.focus(), 50);
}

function closeModal() {
  modalBackdrop.classList.remove('open');
  modalBackdrop.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  state.lastFocusedElement?.focus?.();
}

function validateRequiredFields(form) {
  form.querySelectorAll('.field-error, .form-error-summary').forEach(item => item.remove());
  form.querySelectorAll('[aria-invalid="true"]').forEach(field => field.removeAttribute('aria-invalid'));
  const invalidFields = [...form.querySelectorAll('[required]')].filter(field => !field.value.trim());
  if (!invalidFields.length) return true;

  const summary = document.createElement('div');
  summary.className = 'form-error-summary';
  summary.setAttribute('role', 'alert');
  summary.textContent = `필수 항목 ${invalidFields.length}개를 입력해주세요.`;
  form.prepend(summary);

  invalidFields.forEach(field => {
    field.setAttribute('aria-invalid', 'true');
    const error = document.createElement('p');
    error.className = 'field-error';
    error.textContent = '이 항목은 필수입니다. 값을 입력한 뒤 다시 저장해주세요.';
    field.insertAdjacentElement('afterend', error);
  });
  invalidFields[0].focus();
  return false;
}

function quickUpdateModal() {
  const tasks = state.workObjects.filter(item => item.type === 'TASK' && !['Done', 'Cancelled'].includes(item.status));
  const options = tasks.length
    ? tasks.map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.title)} · ${escapeHtml(item.status)}</option>`).join('')
    : '<option value="">실제 Notion Task가 없습니다.</option>';
  openModal(`<span class="modal-kicker">2분 업데이트 · Notion 원본</span><h2 id="modalTitle">의미 있는 변화만 알려주세요</h2><p class="modal-intro">실제 Notion Task만 변경합니다. 상태·결과·막힘·다음 행동 중 달라진 것만 업데이트합니다.</p><form id="updateForm" novalidate><div class="form-field"><label for="taskSelect">업무 <span class="required-text">필수</span></label><select id="taskSelect" required>${options}</select></div><div class="form-row"><div class="form-field"><label for="statusSelect">상태 <span class="required-text">필수</span></label><select id="statusSelect" required><option value="In Progress">In Progress</option><option value="Blocked">Blocked</option><option value="Review">Review</option><option value="Done">Done</option></select></div><div class="form-field"><label for="dueDate">예상 시점</label><input id="dueDate" type="date"></div></div><div class="form-field"><label for="changeText">확인된 결과 또는 변화</label><textarea id="changeText" placeholder="달라진 사실을 짧게 적어주세요."></textarea></div><div class="conditional-fields" id="blockedFields"><div class="form-field"><label for="blocker">Blocker 요약 <span class="required-text">필수</span></label><input id="blocker" placeholder="무엇이 막고 있나요?"></div><div class="form-field"><label for="blockImpact">영향 <span class="required-text">필수</span></label><textarea id="blockImpact" placeholder="일정·품질·비용·고객 영향을 적어주세요."></textarea></div><div class="form-row"><div class="form-field"><label for="blockSeverity">Severity <span class="required-text">필수</span></label><select id="blockSeverity"><option value="">선택</option><option>Critical</option><option>High</option><option>Medium</option><option>Low</option></select></div><div class="form-field"><label for="helpFrom">도움이 필요한 사람 <span class="required-text">필수</span></label><input id="helpFrom" placeholder="예: 품질팀 이용채"></div></div><div class="form-field"><label for="nextCheck">다음 확인일 <span class="required-text">필수</span></label><input id="nextCheck" type="date"></div></div><div class="conditional-fields" id="reviewFields"><div class="form-field"><label for="reviewerId">Notion Reviewer 사용자 ID <span class="required-text">필수</span></label><input id="reviewerId" placeholder="Notion user UUID"></div></div><div class="conditional-fields" id="doneFields"><div class="form-field"><label for="resultSummary">Result 요약 <span class="required-text">필수</span></label><textarea id="resultSummary" placeholder="무엇이 검증되었는지 적어주세요."></textarea></div></div><div class="form-field"><label for="nextAction">다음 행동 <span class="required-text">필수</span></label><input id="nextAction" required placeholder="다음에 누가 무엇을 하나요?"></div><div class="modal-actions"><button type="button" class="secondary-button" data-action="no-change-modal">변경 없음</button><button type="submit" class="primary-button" ${tasks.length ? '' : 'disabled title="Notion 동기화 후 사용할 수 있습니다."'}>변경 저장</button></div>${tasks.length ? '' : '<p class="button-help">Notion을 연결하고 Task를 동기화해야 저장할 수 있습니다.</p>'}</form>`);
}

function decisionModal(id) {
  const sensor = id === 'sensor';
  const title = sensor ? '센서 납품사를 B사로 변경할까요?' : id === 'scope' ? 'A-17 데모 범위를 축소할까요?' : '데이터 허브 저장 구조를 선택해주세요.';
  openModal(`<span class="modal-kicker">결정 대기 · ${sensor ? '오늘 18:00' : 'D-2'}</span><h2 id="modalTitle">${title}</h2><p class="modal-intro">결정 지연 시 ${sensor ? '생산 검증이 3일 지연되고 고객 납기 위험이 커집니다.' : '후속 개발과 검증 일정이 지연됩니다.'}</p><form id="decisionForm" novalidate><div class="decision-options"><label class="decision-option"><input type="radio" name="choice" value="추천안" checked><strong>${sensor ? 'B사로 변경 후 병행 검증' : '추천안으로 진행'}</strong><p>추천 · 일정 위험을 가장 낮추는 선택입니다.</p></label><label class="decision-option"><input type="radio" name="choice" value="기존안"><strong>${sensor ? 'A사 납품을 5일 더 대기' : '기존안 유지'}</strong><p>변경 비용은 없지만 목표일 영향이 있습니다.</p></label><label class="decision-option"><input type="radio" name="choice" value="보류"><strong>추가 근거 요청</strong><p>결정을 보류하고 담당자에게 확인을 요청합니다.</p></label></div><div class="evidence-box"><strong>근거 3건 · 데이터 기준 오늘 08:21</strong><br>B사 성능시험 통과 · A사 납기 지연 메일 · 생산 검증 일정표</div><div class="form-field"><label for="rationale">결정 근거 <span class="required-text">필수</span></label><textarea id="rationale" required placeholder="왜 이 선택을 확정했는지 남겨주세요."></textarea></div><div class="modal-actions"><button type="button" class="secondary-button" data-modal-close>결정 취소</button><button type="submit" class="primary-button">결정 확정</button></div></form>`);
}

function meetingNoteModal() {
  openModal(`<span class="modal-kicker">허용된 원문 분석</span><h2 id="modalTitle">회의 메모에서 후보 찾기</h2><p class="modal-intro">원문은 신뢰할 수 없는 데이터로 처리하며, 승인 전에는 Notion을 변경하지 않습니다.</p><form id="meetingNoteForm" novalidate><div class="form-field"><label for="meetingTitle">메모 제목 <span class="required-text">필수</span></label><input id="meetingTitle" required value="주간 프로젝트 회의"></div><div class="form-field"><label for="meetingText">회의 메모 <span class="required-text">필수</span></label><textarea id="meetingText" required placeholder="결정, 후속조치, 문제와 결과가 포함된 메모를 붙여넣으세요."></textarea></div><div class="form-field"><label for="meetingSource">근거 원문 URL</label><input id="meetingSource" type="url" placeholder="https://..."></div><div class="modal-actions"><button type="button" class="secondary-button" data-modal-close>분석 취소</button><button type="submit" class="primary-button">후보 분석</button></div></form>`);
}

function candidateReviewModal(candidate) {
  const fields = candidate.proposedFields || {};
  const isDecision = candidate.candidateType === 'DECISION';
  openModal(`<span class="modal-kicker">AI 제안 · ${escapeHtml(candidate.candidateType)}</span><h2 id="modalTitle">수정 후 승인</h2><p class="modal-intro">근거 원문을 확인하고 Notion에 반영할 필드를 직접 확정해주세요.</p><form id="candidateReviewForm" data-candidate-id="${escapeHtml(candidate.id)}" novalidate><div class="evidence-box"><strong>근거 원문</strong><br>${escapeHtml(candidate.evidence?.excerpt || '근거 없음 · 확인 필요')}</div><div class="form-field"><label for="candidateTitle">제목 <span class="required-text">필수</span></label><input id="candidateTitle" required value="${escapeHtml(candidate.title)}"></div><div class="form-row"><div class="form-field"><label for="candidateOwner">Notion Owner 사용자 ID <span class="required-text">필수</span></label><input id="candidateOwner" required placeholder="Notion user UUID"></div><div class="form-field"><label for="candidateDue">${isDecision ? 'Needed By' : 'Due Date'} <span class="required-text">필수</span></label><input id="candidateDue" type="date" required value="${escapeHtml(fields.dueDate || '')}"></div></div>${isDecision ? '<div class="form-field"><label for="candidateOptions">선택지 <span class="required-text">필수</span></label><textarea id="candidateOptions" required placeholder="선택지와 장단점을 입력하세요."></textarea></div><div class="form-field"><label for="candidateRecommendation">추천안 <span class="required-text">필수</span></label><textarea id="candidateRecommendation" required placeholder="담당자가 추천하는 안과 이유를 입력하세요."></textarea></div>' : ''}<div class="modal-actions"><button type="button" class="secondary-button" data-modal-close>승인 취소</button><button type="submit" class="primary-button">수정 후 승인</button></div></form>`);
}

function projectModal(name) {
  const p = state.projects.find(item => item[0] === name) || state.projects[0];
  openModal(`<span class="modal-kicker">${p[1]} · NOTION 원본</span><h2 id="modalTitle">${p[0]}</h2><p class="modal-intro">목표: 현장 검사 정확도를 높이고 수작업 판정 시간을 60% 줄입니다.</p><div class="summary-strip"><div class="summary-cell"><span>Health</span><strong style="font-size:16px">${p[2]}</strong><small>${p[6]}</small></div><div class="summary-cell"><span>목표일</span><strong style="font-size:16px">${p[5]}</strong><small>Owner ${p[3]}</small></div></div><div class="brief-section"><h3>Health 근거</h3><div class="brief-entry"><span class="${p[2] === 'Red' ? 'fact-label' : 'recommend-label'}">●</span><div><strong>${p[6]}</strong><p>마지막 의미 있는 업데이트: 오늘 07:54 · 원문과 동기화됨</p></div><span class="source-badge">Notion ↗</span></div></div><div class="brief-section"><h3>Success Criteria</h3><div class="brief-entry"><span class="fact-label">✓</span><div><strong>검출 정확도 96% 이상</strong><p>현재 97.8% · 검증 리포트 연결됨</p></div><span class="tag success">달성</span></div><div class="brief-entry"><span class="recommend-label">◷</span><div><strong>판정시간 60% 단축</strong><p>현재 52% · 추가 최적화 진행 중</p></div><span class="tag warning">진행</span></div></div><div class="modal-actions"><button class="secondary-button" data-modal-close>닫기</button><button class="primary-button" data-nav="my-work">연결 업무 보기</button></div>`);
}

function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  document.querySelector('#toastRegion').append(toast);
  setTimeout(() => toast.remove(), 3300);
}

function applySearch(query) {
  const items = [...appContent.querySelectorAll('.search-item')];
  if (!items.length && query) {
    showToast(`“${query}” 검색은 프로젝트·업무 화면에서 확인할 수 있습니다.`);
    return;
  }
  const normalized = query.trim().toLocaleLowerCase('ko-KR');
  let visible = 0;
  items.forEach(item => {
    const matches = !normalized || item.textContent.toLocaleLowerCase('ko-KR').includes(normalized);
    item.style.display = matches ? '' : 'none';
    if (matches) visible += 1;
  });
  appContent.querySelector('.empty-state')?.remove();
  if (!visible && items.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = '<strong>일치하는 항목이 없습니다.</strong>검색어 또는 필터를 바꿔보세요.';
    (appContent.querySelector('.searchable-grid') || appContent.querySelector('.table-panel')).append(empty);
  }
}

function applyFilter(button) {
  const group = button.closest('[data-filter-group]');
  group.querySelectorAll('.filter-button').forEach(btn => btn.classList.toggle('active', btn === button));
  const value = button.dataset.filter;
  appContent.querySelectorAll('.search-item').forEach(item => {
    item.style.display = value === 'all' || item.dataset.filterValue?.toLowerCase().includes(value.toLowerCase()) ? '' : 'none';
  });
}

function closeMobileMenu() { sidebar.classList.remove('open'); mobileOverlay.classList.remove('open'); }

async function verifyConnector(name) {
  showToast(`${name} 연결을 실제 API로 검증하고 있습니다.`);
  const result = await apiRequest(`/api/v1/connectors/${name}/verify`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey(`verify-${name}`) },
    body: '{}'
  });
  await loadRuntimeData({ rerender: state.currentView === 'admin' });
  showToast(`${name} 상태: ${result.state}`);
}

async function syncConnector(name) {
  const button = document.querySelector(`[data-connector-sync="${name}"]`) || document.querySelector('#syncButton');
  button?.setAttribute('disabled', '');
  document.querySelector('#syncText').textContent = '실제 동기화 중...';
  try {
    const job = await apiRequest(`/api/v1/sync/${name}/run`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey(`sync-${name}`) },
      body: '{}'
    });
    await loadRuntimeData({ rerender: state.currentView === 'admin' || state.currentView === 'projects' || state.currentView === 'ai-inbox' });
    showToast(`${name} 동기화 완료 · 읽음 ${job.read}, 생성 ${job.created}, 수정 ${job.updated}, 건너뜀 ${job.skipped}`);
  } catch (error) {
    await loadRuntimeData({ rerender: state.currentView === 'admin' });
    showToast(`${name} 동기화 실패: ${error.message}`);
  } finally {
    button?.removeAttribute('disabled');
  }
}

document.addEventListener('click', async event => {
  const verifyButton = event.target.closest('[data-connector-verify]');
  if (verifyButton) {
    try { await verifyConnector(verifyButton.dataset.connectorVerify); }
    catch (error) { showToast(`연결 검증 실패: ${error.message}`); }
    return;
  }
  const syncButton = event.target.closest('[data-connector-sync]');
  if (syncButton) { await syncConnector(syncButton.dataset.connectorSync); return; }
  const nav = event.target.closest('[data-nav]');
  if (nav) { event.preventDefault(); closeModal(); navigate(nav.dataset.nav); return; }
  const decision = event.target.closest('[data-decision]');
  if (decision) { decisionModal(decision.dataset.decision); return; }
  const project = event.target.closest('[data-project]');
  if (project) { projectModal(project.dataset.project); return; }
  const filter = event.target.closest('.filter-button');
  if (filter) { applyFilter(filter); return; }
  const toggle = event.target.closest('.toggle');
  if (toggle) { toggle.classList.toggle('on'); toggle.setAttribute('aria-pressed', String(toggle.classList.contains('on'))); showToast('화면 검토용 설정입니다. 서버 정책에는 저장되지 않았습니다.'); return; }
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (action === 'quick-update' || action === 'resolve-issue') quickUpdateModal();
  if (action === 'no-change' || action === 'no-change-modal') { closeModal(); showToast('화면 검토용 동작입니다. 실제 Notion Task에는 기록되지 않았습니다.'); }
  if (action === 'approve-ai') {
    const id = event.target.closest('.ai-card')?.dataset.candidateId;
    if (!id) showToast('샘플 후보는 승인할 수 없습니다. 실제 연동 데이터를 사용해주세요.');
    else {
      try {
        await apiRequest(`/api/v1/ai-candidates/${encodeURIComponent(id)}/approve`, { method: 'POST', headers: { 'Idempotency-Key': idempotencyKey('approve') }, body: '{}' });
        await loadRuntimeData({ rerender: true });
        showToast('후보를 승인하고 Notion에 반영했습니다.');
      } catch (error) { showToast(`승인할 수 없습니다: ${error.message}`); }
    }
  }
  if (action === 'reject-ai') {
    const id = event.target.closest('.ai-card')?.dataset.candidateId;
    if (!id) showToast('샘플 후보는 변경되지 않습니다.');
    else {
      try {
        await apiRequest(`/api/v1/ai-candidates/${encodeURIComponent(id)}/reject`, { method: 'POST', headers: { 'Idempotency-Key': idempotencyKey('reject') }, body: JSON.stringify({ reason: '사용자 무시' }) });
        await loadRuntimeData({ rerender: true });
        showToast('후보를 무시했습니다. 근거와 결과는 감사로그에 기록되었습니다.');
      } catch (error) { showToast(`후보를 무시할 수 없습니다: ${error.message}`); }
    }
  }
  if (action === 'edit-ai') {
    const id = event.target.closest('.ai-card')?.dataset.candidateId;
    const candidate = state.runtimeCandidates.find(item => item.id === id);
    if (candidate) candidateReviewModal(candidate);
    else showToast('실제 연동 후보만 수정 후 승인할 수 있습니다.');
  }
  if (action === 'meeting-note') meetingNoteModal();
  if (action === 'publish-brief') showToast('Daily Brief 발행은 화면 검토용입니다. 실제 구독자에게 전송되지 않았습니다.');
  if (action === 'register-result') showToast('Result 등록 화면은 Acceptance Evidence와 산출물 링크를 필수로 확인합니다.');
  if (action === 'new-project') showToast('프로젝트 생성은 필수 필드 검증 후 In Progress로 전환됩니다.');
  if (action === 'new-decision') decisionModal('architecture');
  if (action === 'new-issue') quickUpdateModal();
  if (event.target.closest('[data-modal-close]')) closeModal();
});

document.addEventListener('change', event => {
  if (event.target.id === 'statusSelect') {
    const status = event.target.value;
    const blocked = status === 'Blocked';
    document.querySelector('#blockedFields')?.classList.toggle('show', blocked);
    ['blocker', 'blockImpact', 'blockSeverity', 'helpFrom', 'nextCheck'].forEach(id => { const field = document.querySelector(`#${id}`); if (field) field.required = blocked; });
    document.querySelector('#reviewFields')?.classList.toggle('show', status === 'Review');
    document.querySelector('#doneFields')?.classList.toggle('show', status === 'Done');
    if (document.querySelector('#reviewerId')) document.querySelector('#reviewerId').required = status === 'Review';
    if (document.querySelector('#resultSummary')) document.querySelector('#resultSummary').required = status === 'Done';
    if (document.querySelector('#nextAction')) document.querySelector('#nextAction').required = ['In Progress', 'Blocked'].includes(status);
  }
});

document.addEventListener('submit', async event => {
  if (event.target.id === 'updateForm') {
    event.preventDefault();
    if (!validateRequiredFields(event.target)) return;
    const status = document.querySelector('#statusSelect').value;
    const taskId = document.querySelector('#taskSelect').value;
    if (!taskId) { showToast('실제 Notion Task를 먼저 동기화해주세요.'); return; }
    const payload = {
      status,
      dueDate: document.querySelector('#dueDate').value || null,
      updatedReason: document.querySelector('#changeText').value || null,
      nextAction: document.querySelector('#nextAction').value || null,
      blockerSummary: document.querySelector('#blocker')?.value || null,
      impact: document.querySelector('#blockImpact')?.value || null,
      severity: document.querySelector('#blockSeverity')?.value || null,
      helpNeededFrom: document.querySelector('#helpFrom')?.value || null,
      nextCheckDate: document.querySelector('#nextCheck')?.value || null,
      reviewerNotionUserId: document.querySelector('#reviewerId')?.value || null,
      resultSummary: document.querySelector('#resultSummary')?.value || null
    };
    try {
      await apiRequest(`/api/v1/work-objects/${encodeURIComponent(taskId)}/transitions`, {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey('transition') },
        body: JSON.stringify(payload)
      });
      closeModal();
      await loadRuntimeData({ rerender: state.currentView === 'my-work' });
      showToast(`${status} 상태를 Notion에 반영하고 감사로그에 기록했습니다.`);
    } catch (error) { showToast(`변경 저장 실패: ${error.message}`); }
  }
  if (event.target.id === 'decisionForm') {
    event.preventDefault();
    if (!validateRequiredFields(event.target)) return;
    closeModal();
    showToast('현재 표시된 결정은 샘플입니다. 실제 Notion Decision을 동기화한 뒤 확정할 수 있습니다.');
  }
  if (event.target.id === 'meetingNoteForm') {
    event.preventDefault();
    if (!validateRequiredFields(event.target)) return;
    try {
      await apiRequest('/api/v1/meeting-notes/extract', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey('meeting-note') },
        body: JSON.stringify({ title: document.querySelector('#meetingTitle').value, text: document.querySelector('#meetingText').value, sourceUrl: document.querySelector('#meetingSource').value || null })
      });
      closeModal();
      await loadRuntimeData({ rerender: true });
      showToast('회의 메모에서 후보를 추출했습니다. 승인 전에는 Notion이 변경되지 않습니다.');
    } catch (error) { showToast(`회의 메모 분석 실패: ${error.message}`); }
  }
  if (event.target.id === 'candidateReviewForm') {
    event.preventDefault();
    if (!validateRequiredFields(event.target)) return;
    const id = event.target.dataset.candidateId;
    const edits = {
      title: document.querySelector('#candidateTitle').value,
      ownerNotionUserId: document.querySelector('#candidateOwner').value,
      dueDate: document.querySelector('#candidateDue').value,
      options: document.querySelector('#candidateOptions')?.value || null,
      recommendation: document.querySelector('#candidateRecommendation')?.value || null
    };
    try {
      await apiRequest(`/api/v1/ai-candidates/${encodeURIComponent(id)}/approve`, {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey('edit-approve') },
        body: JSON.stringify({ edits })
      });
      closeModal();
      await loadRuntimeData({ rerender: true });
      showToast('수정한 후보를 승인하고 Notion에 반영했습니다.');
    } catch (error) { showToast(`Notion 반영 실패: ${error.message}`); }
  }
});

document.querySelectorAll('.nav-item').forEach(item => item.addEventListener('click', event => { event.preventDefault(); navigate(item.dataset.view); }));
document.querySelector('#mobileMenu').addEventListener('click', () => { sidebar.classList.add('open'); mobileOverlay.classList.add('open'); });
mobileOverlay.addEventListener('click', closeMobileMenu);
document.querySelector('#modalClose').addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', event => { if (event.target === modalBackdrop) closeModal(); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') { closeModal(); closeMobileMenu(); }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); globalSearch.focus(); }
  if (event.key === 'Tab' && modalBackdrop.classList.contains('open')) {
    const focusable = [...modalBackdrop.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
});
globalSearch.addEventListener('input', event => applySearch(event.target.value));
document.querySelector('#syncButton').addEventListener('click', () => syncConnector('notion'));

window.addEventListener('hashchange', () => renderView(location.hash.slice(1) || 'overview'));
renderView(location.hash.slice(1) || 'overview');
loadRuntimeData({ rerender: false });
