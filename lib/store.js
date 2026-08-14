'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const EMPTY_STATE = {
  version: 1,
  connectors: {},
  cursors: {},
  syncJobs: [],
  workObjects: [],
  sourceDocuments: [],
  candidates: [],
  auditLogs: [],
  idempotency: {}
};

class JsonStore {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.filePath = path.join(dataDir, 'state.json');
    this.state = structuredClone(EMPTY_STATE);
    this.writeChain = Promise.resolve();
  }

  async init() {
    await fs.mkdir(this.dataDir, { recursive: true });
    try {
      const parsed = JSON.parse(await fs.readFile(this.filePath, 'utf8'));
      this.state = { ...structuredClone(EMPTY_STATE), ...parsed };
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await this.persist();
    }
    return this;
  }

  snapshot() {
    return structuredClone(this.state);
  }

  async mutate(mutator) {
    const result = await mutator(this.state);
    await this.persist();
    return result;
  }

  async persist() {
    this.writeChain = this.writeChain.then(async () => {
      const temporary = `${this.filePath}.${process.pid}.tmp`;
      await fs.writeFile(temporary, `${JSON.stringify(this.state, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
      await fs.rename(temporary, this.filePath);
    });
    return this.writeChain;
  }

  async audit({ actor = 'system', action, targetType, targetId, before = null, after = null, requestId = crypto.randomUUID() }) {
    const entry = {
      id: crypto.randomUUID(),
      actor,
      action,
      targetType,
      targetId,
      before,
      after,
      requestId,
      createdAt: new Date().toISOString()
    };
    await this.mutate(state => {
      state.auditLogs.unshift(entry);
      state.auditLogs = state.auditLogs.slice(0, 5000);
    });
    return entry;
  }
}

module.exports = { JsonStore };
