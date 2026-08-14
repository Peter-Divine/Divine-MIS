'use strict';

class ConnectorError extends Error {
  constructor(message, { code = 'CONNECTOR_ERROR', status = 502, retryable = false, details = null } = {}) {
    super(message);
    this.name = 'ConnectorError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
    this.details = details;
  }
}

async function fetchJson(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const text = await response.text();
    let body = null;
    if (text) {
      try { body = JSON.parse(text); } catch { body = { message: text.slice(0, 500) }; }
    }
    if (!response.ok) {
      const retryable = response.status === 429 || response.status >= 500;
      throw new ConnectorError(
        body?.message || body?.error?.message || `External API returned ${response.status}.`,
        {
          code: body?.code || body?.error?.code || `HTTP_${response.status}`,
          status: response.status,
          retryable,
          details: { requestId: response.headers.get('request-id') || response.headers.get('x-request-id') }
        }
      );
    }
    return { body, headers: response.headers, status: response.status };
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new ConnectorError('External API request timed out.', { code: 'TIMEOUT', status: 504, retryable: true });
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { fetchJson, ConnectorError };
