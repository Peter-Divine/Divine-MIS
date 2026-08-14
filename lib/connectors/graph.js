'use strict';

const { fetchJson, ConnectorError } = require('../http-client');

const GRAPH_BASE = 'https://graph.microsoft.com/v1.0';

function stripHtml(value = '') {
  return String(value)
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch { return null; }
}

class GraphConnector {
  constructor(config) {
    this.config = config;
    this.tokenCache = null;
  }

  baseConfiguration() {
    const missing = [
      !this.config.tenantId ? 'MS_TENANT_ID' : null,
      !this.config.clientId ? 'MS_CLIENT_ID' : null,
      !this.config.clientSecret ? 'MS_CLIENT_SECRET' : null
    ].filter(Boolean);
    return { configured: missing.length === 0, missing };
  }

  emailConfiguration() {
    const details = {
      accessBoundary: 'OWNER_MAILBOX_ONLY',
      targets: this.config.emailOwner ? [{ mailbox: this.config.emailOwner, role: 'executive-owner', folders: ['inbox', 'sentitems'] }] : []
    };
    if (!this.config.emailEnabled) return { state: 'DISABLED', reason: 'MS_EMAIL_ENABLED=false', ...details };
    if (!this.config.emailPolicyApproved) return { state: 'DISABLED', reason: 'MS_EMAIL_POLICY_APPROVED=false', ...details };
    if (!this.config.emailOwnerOnlyApproved) return { state: 'DISABLED', reason: 'MS_EMAIL_OWNER_ONLY_APPROVED=false', ...details };
    const base = this.baseConfiguration();
    const ownerMatches = this.config.emailOwner && this.config.mailboxes.length === 1
      && this.config.mailboxes[0].toLowerCase() === this.config.emailOwner.toLowerCase();
    const missing = [
      ...base.missing,
      ...(!this.config.emailOwner ? ['MS_EMAIL_OWNER'] : []),
      ...(ownerMatches ? [] : ['OWNER_ONLY_MAILBOX_CONFIGURATION'])
    ];
    return missing.length ? { state: 'NOT_CONFIGURED', missing, ...details } : { state: 'CONFIGURED_UNVERIFIED', ...details };
  }

  teamsConfiguration() {
    const validTargets = this.config.teamsTargets.filter(target => target?.teamId && target?.channelId);
    const details = {
      accessBoundary: 'EXPLICIT_TEAM_CHANNEL_ALLOWLIST',
      permissionMode: this.config.teamsPermissionMode,
      targets: validTargets.map(value => ({ teamId: value.teamId, channelId: value.channelId, projectId: value.projectId || null }))
    };
    if (!this.config.teamsEnabled) return { state: 'DISABLED', reason: 'MS_TEAMS_ENABLED=false', ...details };
    if (!this.config.teamsPolicyApproved) return { state: 'DISABLED', reason: 'MS_TEAMS_POLICY_APPROVED=false', ...details };
    const base = this.baseConfiguration();
    const missing = [...base.missing, ...(validTargets.length ? [] : ['MS_TEAMS_TARGETS'])];
    return missing.length ? { state: 'NOT_CONFIGURED', missing, ...details } : { state: 'CONFIGURED_UNVERIFIED', ...details };
  }

  async accessToken() {
    if (this.tokenCache && this.tokenCache.expiresAt > Date.now() + 60000) return this.tokenCache.value;
    const configuration = this.baseConfiguration();
    if (!configuration.configured) throw new ConnectorError('Microsoft Graph credentials are not configured.', { code: 'NOT_CONFIGURED', status: 503, details: configuration.missing });
    const form = new URLSearchParams({
      client_id: this.config.clientId,
      client_secret: this.config.clientSecret,
      scope: 'https://graph.microsoft.com/.default',
      grant_type: 'client_credentials'
    });
    const response = (await fetchJson(
      `https://login.microsoftonline.com/${encodeURIComponent(this.config.tenantId)}/oauth2/v2.0/token`,
      { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form.toString() },
      this.config.requestTimeoutMs
    )).body;
    this.tokenCache = { value: response.access_token, expiresAt: Date.now() + Number(response.expires_in || 3000) * 1000 };
    return this.tokenCache.value;
  }

  async request(url) {
    const token = await this.accessToken();
    const target = url.startsWith('https://') ? url : `${GRAPH_BASE}${url}`;
    return fetchJson(target, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } }, this.config.requestTimeoutMs);
  }

  async verifyEmail() {
    const configured = this.emailConfiguration();
    if (configured.state !== 'CONFIGURED_UNVERIFIED') return { ...configured, checkedAt: new Date().toISOString() };
    const mailbox = this.config.mailboxes[0];
    await this.request(`/users/${encodeURIComponent(mailbox)}/mailFolders/inbox/messages?$top=1&$select=id,receivedDateTime`);
    return {
      state: 'CONNECTED',
      checkedAt: new Date().toISOString(),
      targetId: mailbox,
      accessBoundary: 'OWNER_MAILBOX_ONLY',
      scopes: ['Mail.Read'],
      targets: [{ mailbox, role: 'executive-owner', folders: ['inbox', 'sentitems'] }]
    };
  }

  async describeTeamsTarget(target) {
    let teamName = null;
    let channelName = null;
    let membershipType = null;
    try {
      const team = (await this.request(`/teams/${encodeURIComponent(target.teamId)}?$select=id,displayName`)).body;
      teamName = team.displayName || null;
    } catch {}
    try {
      const channel = (await this.request(`/teams/${encodeURIComponent(target.teamId)}/channels/${encodeURIComponent(target.channelId)}?$select=id,displayName,membershipType`)).body;
      channelName = channel.displayName || null;
      membershipType = channel.membershipType || null;
    } catch {}
    return {
      teamId: target.teamId,
      channelId: target.channelId,
      teamName,
      channelName,
      membershipType,
      projectId: target.projectId || null,
      metadataState: teamName || channelName ? 'RESOLVED' : 'ID_ONLY'
    };
  }

  async verifyTeams() {
    const configured = this.teamsConfiguration();
    if (configured.state !== 'CONFIGURED_UNVERIFIED') return { ...configured, checkedAt: new Date().toISOString() };
    const target = this.config.teamsTargets[0];
    await this.request(`/teams/${encodeURIComponent(target.teamId)}/channels/${encodeURIComponent(target.channelId)}/messages?$top=1`);
    const targets = [];
    for (const configuredTarget of this.config.teamsTargets) targets.push(await this.describeTeamsTarget(configuredTarget));
    return {
      state: 'CONNECTED',
      checkedAt: new Date().toISOString(),
      targetId: `${target.teamId}/${target.channelId}`,
      accessBoundary: 'EXPLICIT_TEAM_CHANNEL_ALLOWLIST',
      permissionMode: this.config.teamsPermissionMode,
      scopes: [this.config.teamsPermissionMode === 'RSC' ? 'ChannelMessage.Read.Group' : 'ChannelMessage.Read.All'],
      targets
    };
  }

  async collectEmail(cursors = {}, maxPages = 20) {
    const verification = await this.verifyEmail();
    if (verification.state !== 'CONNECTED') return { verification, documents: [], cursors };
    const documents = [];
    const nextCursors = { ...cursors };
    for (const mailbox of this.config.mailboxes) {
      for (const folder of ['inbox', 'sentitems']) {
        const cursorKey = `${mailbox}:${folder}`;
        let url = cursors[cursorKey] || `/users/${encodeURIComponent(mailbox)}/mailFolders/${folder}/messages/delta?$select=id,subject,from,receivedDateTime,sentDateTime,lastModifiedDateTime,webLink,bodyPreview,body&$top=50`;
        let pages = 0;
        while (url && pages < maxPages) {
          const response = (await this.request(url)).body;
          for (const message of response.value || []) {
            if (message['@removed']) continue;
            documents.push({
              sourceType: 'EMAIL',
              externalId: message.id,
              sourceScope: `${mailbox}/${folder}`,
              projectId: null,
              title: message.subject || '(제목 없음)',
              excerpt: stripHtml(message.body?.content || message.bodyPreview || '').slice(0, 1200),
              author: message.from?.emailAddress?.address || null,
              url: safeUrl(message.webLink),
              sourceTimestamp: message.receivedDateTime || message.sentDateTime || message.lastModifiedDateTime,
              accessScope: `mailbox:${mailbox}`
            });
          }
          pages += 1;
          url = response['@odata.nextLink'] || null;
          if (url) nextCursors[cursorKey] = url;
          if (response['@odata.deltaLink']) nextCursors[cursorKey] = response['@odata.deltaLink'];
        }
      }
    }
    return { verification, documents, cursors: nextCursors };
  }

  async collectTeams(maxPages = 20) {
    const verification = await this.verifyTeams();
    if (verification.state !== 'CONNECTED') return { verification, documents: [] };
    const documents = [];
    for (const target of this.config.teamsTargets) {
      let url = `/teams/${encodeURIComponent(target.teamId)}/channels/${encodeURIComponent(target.channelId)}/messages?$top=50&$expand=replies`;
      let pages = 0;
      while (url && pages < maxPages) {
        const response = (await this.request(url)).body;
        for (const message of response.value || []) {
          for (const item of [message, ...(message.replies || [])]) {
            documents.push({
              sourceType: 'TEAMS',
              externalId: item.id,
              sourceScope: `${target.teamId}/${target.channelId}`,
              projectId: target.projectId || null,
              title: message.subject || (item.replyToId ? 'Teams 답글' : 'Teams 메시지'),
              excerpt: stripHtml(item.body?.content || item.summary || '').slice(0, 1200),
              author: item.from?.user?.displayName || item.from?.application?.displayName || null,
              url: safeUrl(item.webUrl || message.webUrl),
              sourceTimestamp: item.createdDateTime || item.lastModifiedDateTime,
              accessScope: `team:${target.teamId}:channel:${target.channelId}`
            });
          }
        }
        pages += 1;
        url = response['@odata.nextLink'] || null;
      }
    }
    return { verification, documents };
  }
}

module.exports = { GraphConnector, stripHtml };
