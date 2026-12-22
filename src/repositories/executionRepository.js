/**
 * FlowCanvas - Execution History Repository Boundary
 *
 * Stores execution run records (workflow reference, user ownership, status,
 * timestamps, results, logs, and errors).
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/**
 * Abstract ExecutionRepository interface.
 */
export class ExecutionRepository {
  async create(_record) {
    throw new Error('ExecutionRepository.create() not implemented.');
  }
  async listByOwner(_ownerId, _filters = {}) {
    throw new Error('ExecutionRepository.listByOwner() not implemented.');
  }
  async findById(_executionId) {
    throw new Error('ExecutionRepository.findById() not implemented.');
  }
}

function buildExecutionRecord(data) {
  return {
    id: data.id || `exec_${crypto.randomUUID()}`,
    workflowId: data.workflowId || null,
    workflowName: String(data.workflowName || 'Untitled Workflow'),
    ownerId: data.ownerId,
    triggerType: data.triggerType || 'manual', // 'manual' | 'form'
    status: data.status || 'failed', // 'success' | 'failed' | 'validation_error'
    startedAt: data.startedAt || new Date().toISOString(),
    completedAt: data.completedAt || new Date().toISOString(),
    durationMs: Number(data.durationMs || 0),
    inputPayload: data.inputPayload !== undefined ? structuredClone(data.inputPayload) : null,
    finalOutputs: structuredClone(data.finalOutputs || {}),
    logs: structuredClone(data.logs || []),
    error: data.error || null
  };
}

export class InMemoryExecutionRepository extends ExecutionRepository {
  constructor(initialRecords = []) {
    super();
    this.store = new Map();
    for (const rec of initialRecords) {
      this.store.set(rec.id, structuredClone(rec));
    }
  }

  async create(data) {
    const record = buildExecutionRecord(data);
    this.store.set(record.id, record);
    return structuredClone(record);
  }

  async listByOwner(ownerId, { workflowId = null, limit = 50 } = {}) {
    let items = Array.from(this.store.values()).filter(r => r.ownerId === ownerId);
    if (workflowId) {
      items = items.filter(r => r.workflowId === workflowId);
    }
    items.sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
    return items.slice(0, Math.max(1, Number(limit) || 50)).map(r => structuredClone(r));
  }

  async findById(executionId) {
    const rec = this.store.get(executionId);
    return rec ? structuredClone(rec) : null;
  }
}

export class FileExecutionRepository extends ExecutionRepository {
  constructor(filePath) {
    super();
    this.filePath = filePath;
    this.ensureFile();
  }

  ensureFile() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, '[]', 'utf-8');
    }
  }

  readAll() {
    this.ensureFile();
    try {
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  writeAll(records) {
    this.ensureFile();
    fs.writeFileSync(this.filePath, JSON.stringify(records, null, 2), 'utf-8');
  }

  async create(data) {
    const records = this.readAll();
    const record = buildExecutionRecord(data);
    records.push(record);
    // Cap local file history at 500 records to prevent unbounded growth
    if (records.length > 500) {
      records.splice(0, records.length - 500);
    }
    this.writeAll(records);
    return record;
  }

  async listByOwner(ownerId, { workflowId = null, limit = 50 } = {}) {
    let items = this.readAll().filter(r => r.ownerId === ownerId);
    if (workflowId) {
      items = items.filter(r => r.workflowId === workflowId);
    }
    items.sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
    return items.slice(0, Math.max(1, Number(limit) || 50));
  }

  async findById(executionId) {
    return this.readAll().find(r => r.id === executionId) || null;
  }
}
