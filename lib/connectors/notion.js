'use strict';

const { fetchJson, ConnectorError } = require('../http-client');

const API_BASE = 'https://api.notion.com/v1';

function plainText(items = []) {
  return items.map(item => item?.plain_text || item?.text?.content || '').join('').trim();
}

function propertyValue(property) {
  if (!property || !property.type) return null;
  const value = property[property.type];
  switch (property.type) {
    case 'title':
    case 'rich_text': return plainText(value);
    case 'status':
    case 'select': return value?.name || null;
    case 'multi_select': return (value || []).map(item => item.name);
    case 'date': return value?.start || null;
    case 'people': return (value || []).map(person => ({ id: person.id, name: person.name || null, email: person.person?.email || null }));
    case 'relation': return (value || []).map(item => item.id);
    case 'url':
    case 'email':
    case 'phone_number':
    case 'number':
    case 'checkbox':
    case 'created_time':
    case 'last_edited_time': return value;
    case 'unique_id': return value ? `${value.prefix || ''}${value.number}` : null;
    case 'formula': return value ? value[value.type] : null;
    default: return null;
  }
}

function firstProperty(properties, names) {
  for (const name of names) if (Object.hasOwn(properties, name)) return propertyValue(properties[name]);
  return null;
}

function objectTitle(object) {
  if (object.object === 'data_source') return plainText(object.title) || '(이름 없는 data source)';
  const titleProperty = Object.values(object.properties || {}).find(property => property?.type === 'title');
  return titleProperty ? plainText(titleProperty.title) || '(제목 없음)' : '(제목 없음)';
}

function blockText(block) {
  if (!block?.type) return '';
  if (block.type === 'child_page') return block.child_page?.title || '';
  if (block.type === 'child_database') return block.child_database?.title || '';
  const value = block[block.type] || {};
  return plainText(value.rich_text || value.caption || []);
}

function normalizePage(page, type) {
  const properties = page.properties || {};
  const attributes = Object.fromEntries(Object.entries(properties).map(([name, property]) => [name, propertyValue(property)]));
  const canonicalAttributes = [
    ['Health', ['Health', '건강도']],
    ['Health Reason', ['Health Reason', '위험 근거']]
  ];
  for (const [canonical, names] of canonicalAttributes) {
    const value = firstProperty(properties, names);
    if (value != null) attributes[canonical] = value;
  }
  const owner = firstProperty(properties, ['Owner', '담당자', '책임자']);
  return {
    id: page.id,
    type,
    notionPageId: page.id,
    title: firstProperty(properties, ['Name', 'Title', '이름', '제목']) || '(제목 없음)',
    status: firstProperty(properties, ['Status', '상태']) || 'Unknown',
    priorityOrSeverity: firstProperty(properties, ['Priority', 'Severity', '우선순위', '심각도']),
    owner: Array.isArray(owner) ? owner[0] || null : owner,
    dueOrTargetAt: firstProperty(properties, ['Due Date', 'Target Date', 'Needed By', '기한', '목표일', '필요 시점']),
    sourceOfTruth: 'NOTION',
    sourceVersion: page.last_edited_time,
    sourceUrl: page.url,
    lastMeaningfulUpdateAt: firstProperty(properties, ['Last Meaningful Update', '최종 의미 변경']) || page.last_edited_time,
    attributes,
    inTrash: Boolean(page.in_trash),
    updatedAt: new Date().toISOString()
  };
}

class NotionConnector {
  constructor(config) { this.config = config; }

  configuration() {
    const missingDataSources = Object.entries(this.config.dataSources).filter(([, value]) => !value).map(([key]) => key);
    const targets = Object.entries(this.config.dataSources)
      .filter(([, value]) => Boolean(value))
      .map(([type, id]) => ({ kind: 'data_source', type, id }));
    targets.push(...this.config.researchRootPageIds.map(id => ({ kind: 'research_root', id })));
    return {
      configured: Boolean(this.config.token && missingDataSources.length === 0),
      missing: [!this.config.token ? 'NOTION_TOKEN' : null, ...missingDataSources.map(key => `NOTION_${key}_DATA_SOURCE_ID`)].filter(Boolean),
      researchState: this.config.researchRootPageIds.length ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED',
      researchRootCount: this.config.researchRootPageIds.length,
      targets
    };
  }

  async request(path, { method = 'GET', body } = {}) {
    if (!this.config.token) throw new ConnectorError('Notion token is not configured.', { code: 'NOT_CONFIGURED', status: 503 });
    return fetchJson(`${API_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.config.token}`,
        'Notion-Version': this.config.version,
        'Content-Type': 'application/json'
      },
      body: body ? JSON.stringify(body) : undefined
    }, this.config.requestTimeoutMs);
  }

  async verify() {
    const configuration = this.configuration();
    if (!this.config.token) return { state: 'NOT_CONFIGURED', missing: configuration.missing, checkedAt: new Date().toISOString(), researchState: configuration.researchState, targets: configuration.targets };
    const identity = (await this.request('/users/me')).body;
    const schemas = {};
    const targets = [];
    for (const [type, dataSourceId] of Object.entries(this.config.dataSources)) {
      if (!dataSourceId) continue;
      const dataSource = (await this.request(`/data_sources/${encodeURIComponent(dataSourceId)}`)).body;
      schemas[type] = { id: dataSource.id, name: plainText(dataSource.title) || type, properties: Object.keys(dataSource.properties || {}) };
      targets.push({ kind: 'data_source', type, id: dataSource.id, name: plainText(dataSource.title) || type });
    }
    for (const pageId of this.config.researchRootPageIds) {
      const page = await this.getPage(pageId);
      targets.push({ kind: 'research_root', id: page.id, name: objectTitle(page), url: page.url || null });
    }
    const accessibleLocations = await this.discoverAccessibleLocations(3);
    return {
      state: configuration.configured ? 'CONNECTED' : 'NOT_CONFIGURED',
      checkedAt: new Date().toISOString(),
      missing: configuration.missing,
      targetId: identity.workspace_id || identity.id,
      identity: identity.name || identity.type || 'Notion connection',
      scopes: ['read_content', 'approved_write'],
      schemas,
      researchState: this.config.researchRootPageIds.length ? 'CONNECTED' : 'NOT_CONFIGURED',
      targets,
      accessibleLocationCount: accessibleLocations.length,
      discoverableTargets: accessibleLocations.slice(0, 30)
    };
  }

  async discoverAccessibleLocations(maxPages = 3) {
    const locations = [];
    let cursor = null;
    let pages = 0;
    do {
      const response = (await this.request('/search', {
        method: 'POST',
        body: {
          page_size: 100,
          sort: { direction: 'descending', timestamp: 'last_edited_time' },
          ...(cursor ? { start_cursor: cursor } : {})
        }
      })).body;
      for (const item of response.results || []) {
        if (!['page', 'data_source'].includes(item.object)) continue;
        locations.push({
          kind: item.object,
          id: item.id,
          name: objectTitle(item),
          url: item.url || null,
          parent: item.parent || null,
          lastEditedAt: item.last_edited_time || null
        });
      }
      cursor = response.has_more ? response.next_cursor : null;
      pages += 1;
    } while (cursor && pages < maxPages);
    return locations;
  }

  async listBlockChildren(blockId, maxPages = 20) {
    const blocks = [];
    let cursor = null;
    let pages = 0;
    do {
      const suffix = new URLSearchParams({ page_size: '100', ...(cursor ? { start_cursor: cursor } : {}) });
      const response = (await this.request(`/blocks/${encodeURIComponent(blockId)}/children?${suffix}`)).body;
      blocks.push(...(response.results || []));
      cursor = response.has_more ? response.next_cursor : null;
      pages += 1;
    } while (cursor && pages < maxPages);
    return blocks;
  }

  async readPageContent(pageId, depth, maxDepth, maxPages, visited) {
    if (depth > maxDepth || visited.has(pageId)) return [];
    visited.add(pageId);
    const lines = [];
    const childPages = [];
    const walk = async (blockId, nestedDepth) => {
      if (nestedDepth > maxDepth) return;
      for (const block of await this.listBlockChildren(blockId, maxPages)) {
        const text = blockText(block);
        if (text) lines.push(text);
        if (block.type === 'child_page') childPages.push({ id: block.id, title: block.child_page?.title || '(제목 없음)' });
        else if (block.has_children) await walk(block.id, nestedDepth + 1);
      }
    };
    await walk(pageId, depth);
    return { lines, childPages };
  }

  async collectResearchDocuments(maxPages = 20) {
    const documents = [];
    const visited = new Set();
    const visitPage = async (pageId, rootId, depth, titleHint = null) => {
      if (depth > this.config.researchMaxDepth || visited.has(pageId)) return;
      const page = await this.getPage(pageId);
      const content = await this.readPageContent(pageId, depth, this.config.researchMaxDepth, maxPages, visited);
      documents.push({
        sourceType: 'NOTION_RESEARCH',
        externalId: page.id,
        sourceScope: `notion-root:${rootId}`,
        projectId: null,
        title: objectTitle(page) || titleHint || '(제목 없음)',
        excerpt: content.lines.join('\n').trim().slice(0, 8000),
        author: page.last_edited_by?.id || null,
        url: page.url || null,
        sourceTimestamp: page.last_edited_time,
        accessScope: `notion-root:${rootId}`
      });
      for (const child of content.childPages) await visitPage(child.id, rootId, depth + 1, child.title);
    };
    for (const rootId of this.config.researchRootPageIds) await visitPage(rootId, rootId, 0);
    return documents;
  }

  async queryDataSource(type, dataSourceId, startCursor = null, maxPages = 20) {
    const pages = [];
    let cursor = startCursor;
    let pageCount = 0;
    do {
      const response = (await this.request(`/data_sources/${encodeURIComponent(dataSourceId)}/query`, {
        method: 'POST',
        body: { page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) }
      })).body;
      pages.push(...(response.results || []).filter(item => item.object === 'page').map(page => normalizePage(page, type)));
      cursor = response.has_more ? response.next_cursor : null;
      pageCount += 1;
    } while (cursor && pageCount < maxPages);
    return { objects: pages, cursor, truncated: Boolean(cursor) };
  }

  async sync(maxPages = 20) {
    const verification = await this.verify();
    if (verification.state !== 'CONNECTED') return { verification, objects: [], researchDocuments: [], truncated: false };
    const objects = [];
    let truncated = false;
    for (const [type, dataSourceId] of Object.entries(this.config.dataSources)) {
      const result = await this.queryDataSource(type, dataSourceId, null, maxPages);
      objects.push(...result.objects);
      truncated ||= result.truncated;
    }
    const researchDocuments = this.config.researchRootPageIds.length ? await this.collectResearchDocuments(maxPages) : [];
    return { verification, objects, researchDocuments, truncated };
  }

  async updatePage(pageId, properties) {
    return (await this.request(`/pages/${encodeURIComponent(pageId)}`, { method: 'PATCH', body: { properties } })).body;
  }

  async getPage(pageId) { return (await this.request(`/pages/${encodeURIComponent(pageId)}`)).body; }

  async createPage(dataSourceId, properties) {
    return (await this.request('/pages', { method: 'POST', body: { parent: { type: 'data_source_id', data_source_id: dataSourceId }, properties } })).body;
  }
}

module.exports = { NotionConnector, normalizePage, propertyValue, blockText, objectTitle };
