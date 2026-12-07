/**
 * FlowCanvas - Workflow Persistence Repository Boundary
 *
 * Defines a clean storage-agnostic interface so application services do not depend
 * directly on file storage or PostgreSQL/Supabase internals.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/**
 * Abstract WorkflowRepository interface.
 */
export class WorkflowRepository {
  async listByOwner(_ownerId) {
    throw new Error('WorkflowRepository.listByOwner() not implemented.');
  }
  async findById(_workflowId) {
    throw new Error('WorkflowRepository.findById() not implemented.');
  }
  async create(_workflowData) {
    throw new Error('WorkflowRepository.create() not implemented.');
  }
  async update(_workflowId, _patch) {
    throw new Error('WorkflowRepository.update() not implemented.');
  }
  async delete(_workflowId) {
    throw new Error('WorkflowRepository.delete() not implemented.');
  }
}

/**
 * In-memory repository for fast, isolated automated tests.
 */
export class InMemoryWorkflowRepository extends WorkflowRepository {
  constructor(initialRecords = []) {
    super();
    this.store = new Map();
    for (const rec of initialRecords) {
      this.store.set(rec.id, structuredClone(rec));
    }
  }

  async listByOwner(ownerId) {
    return Array.from(this.store.values())
      .filter(wf => wf.ownerId === ownerId)
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .map(wf => structuredClone(wf));
  }

  async findById(workflowId) {
    const wf = this.store.get(workflowId);
    return wf ? structuredClone(wf) : null;
  }

  async create({ ownerId, name, description = '', graph, isPublic = false }) {
    const now = new Date().toISOString();
    const record = {
      id: `wf_${crypto.randomUUID()}`,
      ownerId,
      name: String(name).trim(),
      description: String(description || ''),
      graph: structuredClone(graph),
      isPublic: Boolean(isPublic),
      createdAt: now,
      updatedAt: now
    };
    this.store.set(record.id, record);
    return structuredClone(record);
  }

  async update(workflowId, patch) {
    const existing = this.store.get(workflowId);
    if (!existing) return null;

    const updated = {
      ...existing,
      name: patch.name !== undefined ? String(patch.name).trim() : existing.name,
      description: patch.description !== undefined ? String(patch.description) : existing.description,
      graph: patch.graph !== undefined ? structuredClone(patch.graph) : existing.graph,
      isPublic: patch.isPublic !== undefined ? Boolean(patch.isPublic) : existing.isPublic,
      updatedAt: new Date().toISOString()
    };
    this.store.set(workflowId, updated);
    return structuredClone(updated);
  }

  async delete(workflowId) {
    return this.store.delete(workflowId);
  }
}

/**
 * Local JSON file-backed repository for persistent local runtime without external DB.
 */
export class FileWorkflowRepository extends WorkflowRepository {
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

  async listByOwner(ownerId) {
    return this.readAll()
      .filter(wf => wf.ownerId === ownerId)
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  async findById(workflowId) {
    return this.readAll().find(wf => wf.id === workflowId) || null;
  }

  async create({ ownerId, name, description = '', graph, isPublic = false }) {
    const records = this.readAll();
    const now = new Date().toISOString();
    const record = {
      id: `wf_${crypto.randomUUID()}`,
      ownerId,
      name: String(name).trim(),
      description: String(description || ''),
      graph: structuredClone(graph),
      isPublic: Boolean(isPublic),
      createdAt: now,
      updatedAt: now
    };
    records.push(record);
    this.writeAll(records);
    return record;
  }

  async update(workflowId, patch) {
    const records = this.readAll();
    const idx = records.findIndex(wf => wf.id === workflowId);
    if (idx === -1) return null;

    const existing = records[idx];
    const updated = {
      ...existing,
      name: patch.name !== undefined ? String(patch.name).trim() : existing.name,
      description: patch.description !== undefined ? String(patch.description) : existing.description,
      graph: patch.graph !== undefined ? structuredClone(patch.graph) : existing.graph,
      isPublic: patch.isPublic !== undefined ? Boolean(patch.isPublic) : existing.isPublic,
      updatedAt: new Date().toISOString()
    };
    records[idx] = updated;
    this.writeAll(records);
    return updated;
  }

  async delete(workflowId) {
    const records = this.readAll();
    const filtered = records.filter(wf => wf.id !== workflowId);
    if (filtered.length === records.length) return false;
    this.writeAll(filtered);
    return true;
  }
}
