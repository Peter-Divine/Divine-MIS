'use strict';

const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { config, publicConfig } = require('./lib/config');
const { JsonStore } = require('./lib/store');
const { NotionConnector } = require('./lib/connectors/notion');
const { GraphConnector } = require('./lib/connectors/graph');
const { MisService } = require('./lib/service');
const { ConnectorError } = require('./lib/http-client');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function sendJson(response, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  response.end(body);
}

function sendError(response, error, requestId) {
  const status = Number(error.status) || 500;
  sendJson(response, status, {
    error: {
      code: error.code || 'INTERNAL_ERROR',
      message: status >= 500 && !error.code ? 'Internal server error.' : error.message,
      retryable: Boolean(error.retryable),
      details: error.details || null,
      requestId
    }
  });
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1024 * 1024) throw new ConnectorError('Request body is too large.', { code: 'BODY_TOO_LARGE', status: 413 });
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new ConnectorError('Request body must be valid JSON.', { code: 'INVALID_JSON', status: 400 }); }
}

function actorFrom(request) {
  if (config.devMode) return request.headers['x-mis-actor'] || 'local-dev';
  const authorization = request.headers.authorization || '';
  if (!config.apiToken || authorization !== `Bearer ${config.apiToken}`) {
    throw new ConnectorError('Authentication is required.', { code: 'UNAUTHORIZED', status: 401 });
  }
  return request.headers['x-mis-actor'] || 'api-user';
}

function requireIdempotency(request) {
  const key = request.headers['idempotency-key'];
  if (!key || String(key).length < 8) throw new ConnectorError('Idempotency-Key with at least 8 characters is required.', { code: 'IDEMPOTENCY_KEY_REQUIRED', status: 400 });
  return String(key);
}

async function serveStatic(request, response, pathname) {
  const relative = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, '');
  if (relative.startsWith('.') || relative.includes('..') || !/^(index\.html|app\.js|styles\.css|assets[\\/][\w.-]+)$/.test(relative)) return false;
  const filePath = path.resolve(config.workspaceRoot, relative);
  if (!filePath.startsWith(config.workspaceRoot)) return false;
  try {
    const content = await fs.readFile(filePath);
    response.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Content-Length': content.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer'
    });
    response.end(request.method === 'HEAD' ? undefined : content);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

async function main() {
  if (!config.devMode && !config.apiToken) throw new Error('MIS_API_TOKEN is required when MIS_DEV_MODE is false.');
  const store = await new JsonStore(config.dataDir).init();
  const notion = new NotionConnector(config.notion);
  const graph = new GraphConnector(config.graph);
  const service = new MisService({ config, store, notion, graph });
  const scheduledConnectors = () => [
    notion.configuration().configured ? 'notion' : null,
    graph.emailConfiguration().state === 'CONFIGURED_UNVERIFIED' ? 'email' : null,
    graph.teamsConfiguration().state === 'CONFIGURED_UNVERIFIED' ? 'teams' : null
  ].filter(Boolean);
  const runningScheduledSyncs = new Set();

  const runScheduledSync = async () => {
    for (const name of scheduledConnectors()) {
      if (runningScheduledSyncs.has(name)) continue;
      runningScheduledSyncs.add(name);
      try { await service.runSync(name, 'scheduler'); }
      catch (error) { console.error(JSON.stringify({ level: 'error', message: 'Scheduled sync failed.', connector: name, code: error.code || 'INTERNAL_ERROR' })); }
      finally { runningScheduledSyncs.delete(name); }
    }
  };

  const server = http.createServer(async (request, response) => {
    const requestId = crypto.randomUUID();
    response.setHeader('X-Request-Id', requestId);
    try {
      const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
      const pathname = url.pathname.replace(/\/$/, '') || '/';

      if (!pathname.startsWith('/api/')) {
        if (request.method !== 'GET' && request.method !== 'HEAD') return sendJson(response, 405, { error: { code: 'METHOD_NOT_ALLOWED', requestId } });
        if (await serveStatic(request, response, pathname)) return;
        return sendJson(response, 404, { error: { code: 'NOT_FOUND', requestId } });
      }

      const actor = actorFrom(request);
      if (request.method === 'GET' && pathname === '/api/v1/health') {
        return sendJson(response, 200, { status: 'ok', service: 'Divine MIS', time: new Date().toISOString(), requestId });
      }
      if (request.method === 'GET' && pathname === '/api/v1/config') return sendJson(response, 200, publicConfig());
      if (request.method === 'GET' && pathname === '/api/v1/connectors/status') return sendJson(response, 200, { connectors: service.configuredStatus() });
      if (request.method === 'GET' && pathname === '/api/v1/sync/status') return sendJson(response, 200, { jobs: store.snapshot().syncJobs.slice(0, 50) });
      if (request.method === 'GET' && pathname === '/api/v1/dashboard') return sendJson(response, 200, service.dashboard());
      if (request.method === 'GET' && pathname === '/api/v1/work-objects') {
        const type = url.searchParams.get('type');
        const status = url.searchParams.get('status');
        const objects = store.snapshot().workObjects.filter(item => (!type || item.type === type) && (!status || item.status === status));
        return sendJson(response, 200, { items: objects, dataAsOf: store.snapshot().connectors.notion?.lastSuccessfulSync || null });
      }
      if (request.method === 'GET' && pathname === '/api/v1/ai-candidates') {
        return sendJson(response, 200, { items: service.listCandidates(url.searchParams.get('status') || 'PENDING') });
      }
      if (request.method === 'GET' && pathname === '/api/v1/audit-logs') return sendJson(response, 200, { items: store.snapshot().auditLogs.slice(0, 500) });

      const verifyMatch = pathname.match(/^\/api\/v1\/connectors\/(notion|email|teams)\/verify$/);
      if (request.method === 'POST' && verifyMatch) {
        const key = requireIdempotency(request);
        const cacheKey = `verify:${verifyMatch[1]}:${key}`;
        const cached = store.snapshot().idempotency[cacheKey];
        if (cached) return sendJson(response, 200, cached, { 'Idempotent-Replay': 'true' });
        const result = await service.verify(verifyMatch[1]);
        await store.mutate(state => { state.idempotency[cacheKey] = result; });
        return sendJson(response, 200, result);
      }

      const syncMatch = pathname.match(/^\/api\/v1\/sync\/(notion|email|teams)\/run$/);
      if (request.method === 'POST' && syncMatch) {
        const key = requireIdempotency(request);
        const cacheKey = `sync:${syncMatch[1]}:${key}`;
        const cached = store.snapshot().idempotency[cacheKey];
        if (cached) return sendJson(response, 200, cached, { 'Idempotent-Replay': 'true' });
        const result = await service.runSync(syncMatch[1], actor);
        await store.mutate(state => { state.idempotency[cacheKey] = result; });
        const status = result.status === 'COMPLETED' ? 200
          : result.error?.code === 'NOT_CONFIGURED' ? 503
            : result.error?.code === 'DISABLED' ? 409 : 502;
        return sendJson(response, status, result);
      }

      if (request.method === 'POST' && pathname === '/api/v1/meeting-notes/extract') {
        const key = requireIdempotency(request);
        const cacheKey = `meeting-note:${key}`;
        const cached = store.snapshot().idempotency[cacheKey];
        if (cached) return sendJson(response, 200, cached, { 'Idempotent-Replay': 'true' });
        const body = await readJson(request);
        const result = await service.ingestManualNote({ title: '회의 메모', ...body }, actor);
        await store.mutate(state => { state.idempotency[cacheKey] = result; });
        return sendJson(response, 201, result);
      }

      const transitionMatch = pathname.match(/^\/api\/v1\/work-objects\/([^/]+)\/transitions$/);
      if (request.method === 'POST' && transitionMatch) {
        const result = await service.updateWorkObject(
          decodeURIComponent(transitionMatch[1]),
          await readJson(request),
          actor,
          requireIdempotency(request)
        );
        return sendJson(response, 200, result);
      }

      const candidateMatch = pathname.match(/^\/api\/v1\/ai-candidates\/([^/]+)\/(approve|reject)$/);
      if (request.method === 'POST' && candidateMatch) {
        const result = await service.reviewCandidate(
          decodeURIComponent(candidateMatch[1]),
          candidateMatch[2],
          await readJson(request),
          actor,
          requireIdempotency(request)
        );
        return sendJson(response, 200, result);
      }

      return sendJson(response, 404, { error: { code: 'NOT_FOUND', requestId } });
    } catch (error) {
      console.error(JSON.stringify({ level: 'error', requestId, code: error.code || 'INTERNAL_ERROR', message: error.message }));
      return sendError(response, error, requestId);
    }
  });

  server.listen(config.port, config.host, () => {
    console.log(JSON.stringify({ level: 'info', message: 'Divine MIS server started.', url: `http://${config.host}:${config.port}`, devMode: config.devMode }));
  });
  if (Number.isFinite(config.syncIntervalMinutes) && config.syncIntervalMinutes > 0) {
    const timer = setInterval(runScheduledSync, config.syncIntervalMinutes * 60 * 1000);
    timer.unref();
  }
}

main().catch(error => {
  console.error(JSON.stringify({ level: 'fatal', message: error.message }));
  process.exitCode = 1;
});
