'use strict';

const fs = require('node:fs');
const path = require('node:path');

const workspaceRoot = path.resolve(__dirname, '..');

function loadLocalEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const separator = line.indexOf('=');
    if (separator < 1) continue;
    const name = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (!Object.hasOwn(process.env, name)) process.env[name] = value;
  }
}

loadLocalEnv(path.join(workspaceRoot, '.env'));

function bool(name, fallback = false) {
  const value = process.env[name];
  if (value == null || value === '') return fallback;
  return /^(1|true|yes|on)$/i.test(value);
}

function list(name) {
  return (process.env[name] || '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);
}

function json(name, fallback) {
  const raw = process.env[name];
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`${name} must be valid JSON.`);
  }
}

const notionDataSources = {
  PROJECT: process.env.NOTION_PROJECT_DATA_SOURCE_ID || '',
  TASK: process.env.NOTION_TASK_DATA_SOURCE_ID || '',
  ISSUE: process.env.NOTION_ISSUE_DATA_SOURCE_ID || '',
  DECISION: process.env.NOTION_DECISION_DATA_SOURCE_ID || '',
  ACTION: process.env.NOTION_ACTION_DATA_SOURCE_ID || '',
  RESULT: process.env.NOTION_RESULT_DATA_SOURCE_ID || ''
};

const legacyMailboxes = list('MS_EMAIL_MAILBOXES');
const emailOwner = (process.env.MS_EMAIL_OWNER || '').trim();

const config = Object.freeze({
  port: Number(process.env.PORT || 4173),
  host: process.env.HOST || '127.0.0.1',
  workspaceRoot,
  dataDir: path.resolve(process.env.MIS_DATA_DIR || path.join(__dirname, '..', '.data')),
  apiToken: process.env.MIS_API_TOKEN || '',
  devMode: bool('MIS_DEV_MODE', process.env.NODE_ENV !== 'production'),
  retentionDays: Number(process.env.MIS_SOURCE_RETENTION_DAYS || 30),
  requestTimeoutMs: Number(process.env.MIS_REQUEST_TIMEOUT_MS || 15000),
  maxSyncPages: Number(process.env.MIS_MAX_SYNC_PAGES || 20),
  syncIntervalMinutes: Number(process.env.MIS_SYNC_INTERVAL_MINUTES || 0),
  notion: Object.freeze({
    token: process.env.NOTION_TOKEN || '',
    version: process.env.NOTION_VERSION || '2026-03-11',
    requestTimeoutMs: Number(process.env.MIS_REQUEST_TIMEOUT_MS || 15000),
    dataSources: Object.freeze(notionDataSources),
    researchRootPageIds: Object.freeze(list('NOTION_RESEARCH_ROOT_PAGE_IDS')),
    researchMaxDepth: Number(process.env.NOTION_RESEARCH_MAX_DEPTH || 8)
  }),
  graph: Object.freeze({
    tenantId: process.env.MS_TENANT_ID || '',
    clientId: process.env.MS_CLIENT_ID || '',
    clientSecret: process.env.MS_CLIENT_SECRET || '',
    emailEnabled: bool('MS_EMAIL_ENABLED'),
    emailPolicyApproved: bool('MS_EMAIL_POLICY_APPROVED'),
    emailOwnerOnlyApproved: bool('MS_EMAIL_OWNER_ONLY_APPROVED'),
    emailOwner,
    mailboxes: Object.freeze(emailOwner ? [emailOwner] : legacyMailboxes),
    teamsEnabled: bool('MS_TEAMS_ENABLED'),
    teamsPolicyApproved: bool('MS_TEAMS_POLICY_APPROVED'),
    teamsPermissionMode: (process.env.MS_TEAMS_PERMISSION_MODE || 'RSC').toUpperCase(),
    teamsTargets: Object.freeze(json('MS_TEAMS_TARGETS', [])),
    requestTimeoutMs: Number(process.env.MIS_REQUEST_TIMEOUT_MS || 15000)
  })
});

function publicConfig() {
  return {
    devMode: config.devMode,
    retentionDays: config.retentionDays,
    syncIntervalMinutes: config.syncIntervalMinutes,
    notion: {
      configured: Boolean(config.notion.token && Object.values(config.notion.dataSources).every(Boolean)),
      version: config.notion.version,
      dataSources: Object.fromEntries(Object.entries(config.notion.dataSources).map(([key, value]) => [key, Boolean(value)])),
      configuredResearchRoots: config.notion.researchRootPageIds.length
    },
    email: {
      enabled: config.graph.emailEnabled,
      policyApproved: config.graph.emailPolicyApproved,
      ownerOnlyApproved: config.graph.emailOwnerOnlyApproved,
      ownerConfigured: Boolean(config.graph.emailOwner),
      configuredMailboxes: config.graph.mailboxes.length
    },
    teams: {
      enabled: config.graph.teamsEnabled,
      policyApproved: config.graph.teamsPolicyApproved,
      permissionMode: config.graph.teamsPermissionMode,
      configuredTargets: config.graph.teamsTargets.length
    }
  };
}

module.exports = { config, publicConfig };
