'use strict';

const crypto = require('node:crypto');
const { analyzeDocument, sha256 } = require('./analyzer');
const { ConnectorError } = require('./http-client');
const { normalizePage } = require('./connectors/notion');

function connectorError(error) {
  return {
    code: error.code || 'CONNECTOR_ERROR',
    message: error.message,
    retryable: Boolean(error.retryable),
    details: error.details || null
  };
}

function addDays(date, days) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString();
}

const PROPERTY_ALIASES = [
  ['Name', 'Title', '이름', '제목'],
  ['Owner', '담당자', '책임자', 'Decision Owner', '결정권자'],
  ['Status', '상태'],
  ['Due Date', '기한'],
  ['Next Action', '다음 행동'],
  ['Blocker Summary', 'Blocker 요약', '장애물 요약'],
  ['Result Summary', '결과 요약'],
  ['Reviewer', '검토자'],
  ['Updated Reason', '변경 사유'],
  ['Related Project/Task', 'Related Task', '관련 업무'],
  ['Severity', '심각도'],
  ['Description', '설명'],
  ['Impact', '영향'],
  ['Target Resolution Date', '목표 해결일'],
  ['Help Needed From', '지원 필요'],
  ['Next Check Date', '다음 확인일'],
  ['Source Links', 'Source Link', '원문 링크'],
  ['Issue', 'Blocked Issue', '연결 이슈'],
  ['Needed By', '필요 시점']
];

function findProperty(schema, names) {
  const candidates = new Set(names);
  for (const aliases of PROPERTY_ALIASES) {
    if (aliases.some(name => candidates.has(name))) aliases.forEach(name => candidates.add(name));
  }
  for (const name of candidates) if (schema[name]) return [name, schema[name]];
  return null;
}

function notionValue(property, value) {
  if (value == null || value === '') return null;
  switch (property.type) {
    case 'title': return { title: [{ text: { content: String(value).slice(0, 2000) } }] };
    case 'rich_text': return { rich_text: [{ text: { content: String(value).slice(0, 2000) } }] };
    case 'status': return { status: { name: String(value) } };
    case 'select': return { select: { name: String(value) } };
    case 'date': return { date: { start: String(value) } };
    case 'url': return { url: String(value) };
    case 'people': return { people: [{ object: 'user', id: String(value) }] };
    case 'relation': return { relation: (Array.isArray(value) ? value : [value]).map(id => ({ id: String(id) })) };
    default: return null;
  }
}

function assignMapped(properties, schema, names, value) {
  const found = findProperty(schema, names);
  if (!found || value == null || value === '') return;
  const [name, property] = found;
  const encoded = notionValue(property, value);
  if (encoded) properties[name] = encoded;
}

class MisService {
  constructor({ config, store, notion, graph }) {
    this.config = config;
    this.store = store;
    this.notion = notion;
    this.graph = graph;
  }

  configuredStatus() {
    const notion = this.notion.configuration();
    const email = this.graph.emailConfiguration();
    const teams = this.graph.teamsConfiguration();
    const saved = this.store.snapshot().connectors;
    const notionBase = { state: notion.configured ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED', ...notion, checkedAt: null };
    return {
      notion: this.config.notion.token && saved.notion
        ? { ...saved.notion, state: notion.configured ? saved.notion.state : 'NOT_CONFIGURED', missing: notion.missing, researchState: notion.researchRootCount ? saved.notion.researchState : 'NOT_CONFIGURED' }
        : notionBase,
      email: email.state === 'CONFIGURED_UNVERIFIED' ? saved.email || { ...email, checkedAt: null } : { ...email, checkedAt: null },
      teams: teams.state === 'CONFIGURED_UNVERIFIED' ? saved.teams || { ...teams, checkedAt: null } : { ...teams, checkedAt: null },
      analyzer: { state: 'CONNECTED', checkedAt: new Date().toISOString(), identity: 'Local rule analyzer', scopes: ['candidate_only'] }
    };
  }

  async saveConnector(name, result) {
    await this.store.mutate(state => { state.connectors[name] = result; });
    return result;
  }

  async verify(name) {
    let result;
    try {
      if (name === 'notion') result = await this.notion.verify();
      else if (name === 'email') result = await this.graph.verifyEmail();
      else if (name === 'teams') result = await this.graph.verifyTeams();
      else throw new ConnectorError('Unknown connector.', { code: 'UNKNOWN_CONNECTOR', status: 404 });
    } catch (error) {
      const state = error.code === 'NOT_CONFIGURED' ? 'NOT_CONFIGURED'
        : error.code === 'DISABLED' ? 'DISABLED'
          : error.status === 401 || error.status === 403 ? 'FAILED' : 'DEGRADED';
      result = { state, checkedAt: new Date().toISOString(), error: connectorError(error) };
    }
    return this.saveConnector(name, result);
  }

  async runSync(name, actor = 'system') {
    const job = {
      id: crypto.randomUUID(),
      connector: name,
      status: 'SYNCING',
      startedAt: new Date().toISOString(),
      finishedAt: null,
      read: 0,
      created: 0,
      updated: 0,
      skipped: 0,
      conflicts: 0,
      failed: 0,
      cursor: null,
      error: null,
      dataAsOf: null
    };
    await this.store.mutate(state => {
      state.syncJobs.unshift(job);
      state.syncJobs = state.syncJobs.slice(0, 500);
      state.connectors[name] = { ...(state.connectors[name] || {}), state: 'SYNCING', checkedAt: job.startedAt, jobId: job.id };
    });

    try {
      if (name === 'notion') await this.syncNotion(job);
      else if (name === 'email') await this.syncEmail(job);
      else if (name === 'teams') await this.syncTeams(job);
      else throw new ConnectorError('Unknown connector.', { code: 'UNKNOWN_CONNECTOR', status: 404 });
      job.status = 'COMPLETED';
    } catch (error) {
      job.status = 'FAILED';
      job.failed += 1;
      job.error = connectorError(error);
    }
    job.finishedAt = new Date().toISOString();
    job.dataAsOf = job.finishedAt;
    const stateName = job.status === 'COMPLETED' ? 'CONNECTED'
      : job.error?.code === 'NOT_CONFIGURED' ? 'NOT_CONFIGURED'
        : job.error?.code === 'DISABLED' ? 'DISABLED'
          : job.error?.retryable ? 'DEGRADED' : 'FAILED';
    await this.store.mutate(state => {
      const index = state.syncJobs.findIndex(item => item.id === job.id);
      if (index >= 0) state.syncJobs[index] = job;
      state.connectors[name] = {
        ...(state.connectors[name] || {}),
        state: stateName,
        checkedAt: job.finishedAt,
        lastSuccessfulSync: job.status === 'COMPLETED' ? job.finishedAt : state.connectors[name]?.lastSuccessfulSync || null,
        jobId: job.id,
        error: job.error
      };
    });
    await this.store.audit({ actor, action: job.status === 'COMPLETED' ? 'SYNC_COMPLETED' : 'SYNC_FAILED', targetType: 'CONNECTOR', targetId: name, after: job });
    return job;
  }

  async syncNotion(job) {
    const result = await this.notion.sync(this.config.maxSyncPages);
    await this.saveConnector('notion', result.verification);
    if (result.verification.state !== 'CONNECTED') throw new ConnectorError('Notion is not connected.', { code: result.verification.state, status: 503, details: result.verification.missing });
    job.read = result.objects.length;
    await this.store.mutate(state => {
      for (const incoming of result.objects) {
        const index = state.workObjects.findIndex(item => item.notionPageId === incoming.notionPageId);
        if (index < 0) {
          state.workObjects.push(incoming);
          job.created += 1;
          continue;
        }
        const current = state.workObjects[index];
        if (current.sourceVersion === incoming.sourceVersion) {
          job.skipped += 1;
          continue;
        }
        state.workObjects[index] = incoming;
        job.updated += 1;
      }
    });
    if (result.researchDocuments?.length) await this.ingestDocuments(result.researchDocuments, job);
    job.researchDocuments = result.researchDocuments?.length || 0;
    job.cursor = result.truncated ? 'TRUNCATED_MAX_PAGES' : 'COMPLETE';
  }

  async ingestDocuments(documents, job) {
    const retentionUntil = addDays(new Date(), this.config.retentionDays);
    await this.store.mutate(state => {
      for (const input of documents) {
        job.read += 1;
        const contentHash = sha256(`${input.title}\n${input.excerpt}`);
        const existing = state.sourceDocuments.find(item => item.sourceType === input.sourceType && item.externalId === input.externalId);
        if (existing?.contentHash === contentHash) {
          job.skipped += 1;
          continue;
        }
        const document = {
          id: existing?.id || crypto.randomUUID(),
          ...input,
          contentHash,
          retentionUntil,
          ingestedAt: new Date().toISOString()
        };
        if (existing) Object.assign(existing, document);
        else state.sourceDocuments.push(document);
        existing ? job.updated += 1 : job.created += 1;
        for (const candidate of analyzeDocument(document)) {
          if (!state.candidates.some(item => item.fingerprint === candidate.fingerprint)) state.candidates.unshift(candidate);
        }
      }
    });
  }

  async syncEmail(job) {
    const snapshot = this.store.snapshot();
    const result = await this.graph.collectEmail(snapshot.cursors.email || {}, this.config.maxSyncPages);
    await this.saveConnector('email', result.verification);
    if (result.verification.state !== 'CONNECTED') throw new ConnectorError('Email connector is not connected.', { code: result.verification.state, status: 503, details: result.verification });
    await this.ingestDocuments(result.documents, job);
    await this.store.mutate(state => { state.cursors.email = result.cursors; });
    job.cursor = Object.keys(result.cursors).length ? 'DELTA_LINK_SAVED' : 'NO_DELTA_LINK';
  }

  async syncTeams(job) {
    const result = await this.graph.collectTeams(this.config.maxSyncPages);
    await this.saveConnector('teams', result.verification);
    if (result.verification.state !== 'CONNECTED') throw new ConnectorError('Teams connector is not connected.', { code: result.verification.state, status: 503, details: result.verification });
    await this.ingestDocuments(result.documents, job);
    job.cursor = 'LATEST_PAGE_COMPLETE';
  }

  listCandidates(status = 'PENDING') {
    return this.store.snapshot().candidates.filter(item => !status || item.status === status);
  }

  dashboard() {
    const snapshot = this.store.snapshot();
    const now = Date.now();
    const inSevenDays = now + 7 * 24 * 60 * 60 * 1000;
    const active = snapshot.workObjects.filter(item => !item.inTrash && !['Done', 'Completed', 'Cancelled', 'Closed', 'Final'].includes(item.status));
    const projects = active.filter(item => item.type === 'PROJECT');
    const health = { Red: 0, Amber: 0, Green: 0, Unknown: 0 };
    for (const project of projects) {
      const value = project.attributes?.Health || project.attributes?.건강도 || 'Unknown';
      health[Object.hasOwn(health, value) ? value : 'Unknown'] += 1;
    }
    return {
      dataAsOf: snapshot.connectors.notion?.lastSuccessfulSync || null,
      source: 'NOTION',
      counts: {
        activeProjects: projects.length,
        blocked: active.filter(item => item.type === 'TASK' && item.status === 'Blocked').length,
        pendingDecisions: active.filter(item => item.type === 'DECISION' && item.status === 'Pending').length,
        dueWithinSevenDays: active.filter(item => {
          const due = item.dueOrTargetAt ? Date.parse(item.dueOrTargetAt) : NaN;
          return Number.isFinite(due) && due <= inSevenDays;
        }).length,
        pendingCandidates: snapshot.candidates.filter(item => item.status === 'PENDING').length
      },
      health
    };
  }

  async ingestManualNote({ text, title = '회의 메모', sourceUrl = null, projectId = null }, actor = 'user') {
    if (!text || !text.trim()) throw new ConnectorError('Meeting note text is required.', { code: 'TEXT_REQUIRED', status: 400 });
    const job = { read: 0, created: 0, updated: 0, skipped: 0 };
    await this.ingestDocuments([{
      sourceType: 'MANUAL_NOTE',
      externalId: crypto.randomUUID(),
      sourceScope: `actor:${actor}`,
      projectId,
      title,
      excerpt: text.trim().slice(0, 1200),
      author: actor,
      url: sourceUrl,
      sourceTimestamp: new Date().toISOString(),
      accessScope: `actor:${actor}`
    }], job);
    await this.store.audit({ actor, action: 'MEETING_NOTE_EXTRACTED', targetType: 'SOURCE_DOCUMENT', targetId: title, after: job });
    return { ...job, candidates: this.listCandidates('PENDING') };
  }

  async updateWorkObject(id, changes, actor, idempotencyKey) {
    if (!idempotencyKey) throw new ConnectorError('Idempotency-Key is required.', { code: 'IDEMPOTENCY_KEY_REQUIRED', status: 400 });
    const cacheKey = `transition:${idempotencyKey}`;
    const snapshot = this.store.snapshot();
    if (snapshot.idempotency[cacheKey]) return snapshot.idempotency[cacheKey];
    const workObject = snapshot.workObjects.find(item => item.id === id || item.notionPageId === id);
    if (!workObject) throw new ConnectorError('Work object was not found.', { code: 'NOT_FOUND', status: 404 });
    if (workObject.type !== 'TASK') throw new ConnectorError('This transition endpoint currently accepts Task objects.', { code: 'INVALID_TYPE', status: 422 });

    const status = changes.status;
    const allowed = ['Not Started', 'In Progress', 'Blocked', 'Review', 'Done', 'Cancelled'];
    if (!allowed.includes(status)) throw new ConnectorError('Unsupported Task status.', { code: 'INVALID_STATUS', status: 422, details: allowed });
    const missing = [];
    if (['In Progress', 'Blocked'].includes(status) && !changes.nextAction) missing.push('nextAction');
    if (status === 'Blocked') {
      for (const field of ['blockerSummary', 'impact', 'severity', 'helpNeededFrom', 'nextCheckDate']) if (!changes[field]) missing.push(field);
      if (!workObject.owner?.id) missing.push('taskOwnerNotionUserId');
    }
    if (status === 'Review' && !changes.reviewerNotionUserId) missing.push('reviewerNotionUserId');
    if (status === 'Done' && !changes.resultSummary) missing.push('resultSummary');
    if (missing.length) throw new ConnectorError('Required transition fields are missing.', { code: 'TRANSITION_FIELDS_REQUIRED', status: 422, details: missing });

    const currentPage = await this.notion.getPage(workObject.notionPageId);
    if (currentPage.last_edited_time !== workObject.sourceVersion) {
      throw new ConnectorError('Notion has a newer user change. Sync before updating.', {
        code: 'SOURCE_VERSION_CONFLICT', status: 409, details: { stored: workObject.sourceVersion, notion: currentPage.last_edited_time }
      });
    }

    const taskDataSourceId = this.config.notion.dataSources.TASK;
    const taskSchema = (await this.notion.request(`/data_sources/${encodeURIComponent(taskDataSourceId)}`)).body.properties || {};
    const taskProperties = {};
    assignMapped(taskProperties, taskSchema, ['Status', '상태'], status);
    assignMapped(taskProperties, taskSchema, ['Due Date', '기한'], changes.dueDate);
    assignMapped(taskProperties, taskSchema, ['Next Action', '다음 행동'], changes.nextAction);
    assignMapped(taskProperties, taskSchema, ['Blocker Summary', 'Blocker 요약'], changes.blockerSummary);
    assignMapped(taskProperties, taskSchema, ['Result Summary', 'Result 요약'], changes.resultSummary);
    assignMapped(taskProperties, taskSchema, ['Reviewer', '검토자'], changes.reviewerNotionUserId);
    assignMapped(taskProperties, taskSchema, ['Updated Reason', '변경 사유'], changes.updatedReason);

    let issuePage = null;
    if (status === 'Blocked') {
      const issueDataSourceId = this.config.notion.dataSources.ISSUE;
      const issueSchema = (await this.notion.request(`/data_sources/${encodeURIComponent(issueDataSourceId)}`)).body.properties || {};
      const issueProperties = {};
      assignMapped(issueProperties, issueSchema, ['Name', 'Title', '이름', '제목'], `${workObject.title} Blocker`);
      assignMapped(issueProperties, issueSchema, ['Related Project/Task', 'Related Task', '관련 업무'], workObject.notionPageId);
      assignMapped(issueProperties, issueSchema, ['Owner', '담당자', '책임자'], workObject.owner.id);
      assignMapped(issueProperties, issueSchema, ['Status', '상태'], 'Open');
      assignMapped(issueProperties, issueSchema, ['Severity', '심각도'], changes.severity);
      assignMapped(issueProperties, issueSchema, ['Description', '설명'], changes.blockerSummary);
      assignMapped(issueProperties, issueSchema, ['Impact', '영향'], changes.impact);
      assignMapped(issueProperties, issueSchema, ['Target Resolution Date', '목표 해결일'], changes.nextCheckDate);
      assignMapped(issueProperties, issueSchema, ['Help Needed From', '지원 필요'], changes.helpNeededFrom);
      assignMapped(issueProperties, issueSchema, ['Next Check Date', '다음 확인일'], changes.nextCheckDate);
      assignMapped(issueProperties, issueSchema, ['Source Links', 'Source Link', '원문 링크'], workObject.sourceUrl);
      issuePage = await this.notion.createPage(issueDataSourceId, issueProperties);
      assignMapped(taskProperties, taskSchema, ['Issue', 'Blocked Issue', '연결 이슈'], issuePage.id);
    }

    if (!Object.keys(taskProperties).length) throw new ConnectorError('Task schema mapping produced no writable properties.', { code: 'SCHEMA_MAPPING_FAILED', status: 422 });
    const updatedPage = await this.notion.updatePage(workObject.notionPageId, taskProperties);
    const updatedObject = normalizePage(updatedPage, 'TASK');
    const result = { workObject: updatedObject, issue: issuePage ? { id: issuePage.id, url: issuePage.url } : null };
    await this.store.mutate(state => {
      const index = state.workObjects.findIndex(item => item.notionPageId === workObject.notionPageId);
      state.workObjects[index] = updatedObject;
      state.idempotency[cacheKey] = result;
    });
    await this.store.audit({ actor, action: 'TASK_TRANSITION', targetType: 'TASK', targetId: workObject.id, before: workObject, after: result });
    return result;
  }

  async reviewCandidate(id, action, body, actor, idempotencyKey) {
    if (!idempotencyKey) throw new ConnectorError('Idempotency-Key is required.', { code: 'IDEMPOTENCY_KEY_REQUIRED', status: 400 });
    const snapshot = this.store.snapshot();
    const cacheKey = `candidate:${id}:${action}:${idempotencyKey}`;
    if (snapshot.idempotency[cacheKey]) return snapshot.idempotency[cacheKey];
    const candidate = snapshot.candidates.find(item => item.id === id);
    if (!candidate) throw new ConnectorError('Candidate was not found.', { code: 'NOT_FOUND', status: 404 });
    if (candidate.status !== 'PENDING') throw new ConnectorError('Candidate is no longer pending.', { code: 'INVALID_STATE', status: 409 });

    let result;
    if (action === 'reject') {
      result = { ...candidate, status: 'REJECTED', reviewedBy: actor, reviewedAt: new Date().toISOString(), reviewReason: body.reason || null };
    } else if (action === 'approve') {
      const merged = { ...candidate, title: body.edits?.title || candidate.title, proposedFields: { ...candidate.proposedFields, ...(body.edits || {}) } };
      const required = [];
      if (['ACTION', 'TASK'].includes(merged.candidateType)) {
        if (!merged.proposedFields.ownerNotionUserId) required.push('ownerNotionUserId');
        if (!merged.proposedFields.dueDate) required.push('dueDate');
      }
      if (merged.candidateType === 'DECISION') {
        if (!merged.proposedFields.ownerNotionUserId) required.push('ownerNotionUserId');
        if (!merged.proposedFields.dueDate) required.push('neededBy');
        if (!merged.proposedFields.options) required.push('options');
        if (!merged.proposedFields.recommendation) required.push('recommendation');
      }
      if (required.length) throw new ConnectorError('Human confirmation fields are required before approval.', { code: 'CONFIRMATION_REQUIRED', status: 422, details: required });
      const page = await this.createNotionCandidate(merged);
      result = { ...merged, status: 'APPROVED', reviewedBy: actor, reviewedAt: new Date().toISOString(), notionPageId: page.id, notionUrl: page.url };
    } else {
      throw new ConnectorError('Unsupported review action.', { code: 'INVALID_ACTION', status: 400 });
    }

    await this.store.mutate(state => {
      const index = state.candidates.findIndex(item => item.id === id);
      state.candidates[index] = result;
      state.idempotency[cacheKey] = result;
    });
    await this.store.audit({ actor, action: `CANDIDATE_${action.toUpperCase()}`, targetType: 'AI_CANDIDATE', targetId: id, before: candidate, after: result });
    return result;
  }

  async createNotionCandidate(candidate) {
    const type = candidate.candidateType === 'TASK' ? 'TASK' : candidate.candidateType;
    const dataSourceId = this.config.notion.dataSources[type];
    if (!dataSourceId) throw new ConnectorError(`No Notion data source is configured for ${type}.`, { code: 'NOT_CONFIGURED', status: 503 });
    const schema = (await this.notion.request(`/data_sources/${encodeURIComponent(dataSourceId)}`)).body.properties || {};
    const values = candidate.proposedFields;
    const properties = {};
    const assignments = [
      [findProperty(schema, ['Name', 'Title', '이름', '제목']), candidate.title],
      [findProperty(schema, ['Status', '상태']), type === 'DECISION' ? 'Draft' : type === 'RESULT' ? 'Draft' : type === 'ISSUE' ? 'Open' : 'Open'],
      [findProperty(schema, ['Owner', '담당자', '책임자', 'Decision Owner']), values.ownerNotionUserId],
      [findProperty(schema, ['Due Date', 'Needed By', 'Target Resolution Date', '기한', '필요 시점']), values.dueDate],
      [findProperty(schema, ['Source Link', 'Source Links', '원문 링크']), values.sourceUrl]
    ];
    for (const [found, value] of assignments) {
      if (!found) continue;
      const [name, property] = found;
      const encoded = notionValue(property, value);
      if (encoded) properties[name] = encoded;
    }
    if (!Object.keys(properties).length) throw new ConnectorError('Notion schema mapping produced no writable properties.', { code: 'SCHEMA_MAPPING_FAILED', status: 422 });
    return this.notion.createPage(dataSourceId, properties);
  }
}

module.exports = { MisService };
