/**
 * FlowCanvas - Supabase Repository Integration Skeleton (Owner: Adam Abdelazim)
 *
 * Implements the WorkflowRepository and ExecutionRepository contracts using
 * Supabase PostgreSQL REST API (PostgREST) with user JWT pass-through so Row Level
 * Security (RLS) policies on `auth.uid()` are enforced directly by PostgreSQL.
 *
 * NOTE: This adapter is NOT active unless STORAGE_DRIVER=supabase and real
 * SUPABASE_URL + SUPABASE_ANON_KEY environment variables are provided.
 */

import { WorkflowRepository } from './workflowRepository.js';
import { ExecutionRepository } from './executionRepository.js';

export class SupabaseNotConfiguredError extends Error {
  constructor(message = 'Supabase storage is selected (STORAGE_DRIVER=supabase), but SUPABASE_URL or SUPABASE_ANON_KEY is missing.') {
    super(message);
    this.name = 'SupabaseNotConfiguredError';
    this.statusCode = 503;
  }
}

export function mapWorkflowRowToDomain(row) {
  if (!row) return null;
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    description: row.description || '',
    graph: row.graph || { nodes: [], edges: [] },
    isPublic: Boolean(row.is_public),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function mapExecutionRowToDomain(row) {
  if (!row) return null;
  return {
    id: row.id,
    workflowId: row.workflow_id,
    workflowName: row.workflow_name,
    ownerId: row.owner_id,
    triggerType: row.trigger_type,
    status: row.status,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    durationMs: row.duration_ms,
    inputPayload: row.input_payload ?? null,
    finalOutputs: row.final_outputs || {},
    logs: row.logs || [],
    error: row.error_message || null
  };
}

function assertSupabaseConfig(supabaseConfig) {
  if (!supabaseConfig?.url || !supabaseConfig?.anonKey) {
    throw new SupabaseNotConfiguredError();
  }
}

export class SupabaseWorkflowRepository extends WorkflowRepository {
  constructor(supabaseConfig) {
    super();
    this.config = supabaseConfig;
  }

  headers(accessToken) {
    assertSupabaseConfig(this.config);
    const key = this.config.serviceRoleKey || this.config.anonKey;
    return {
      'Content-Type': 'application/json',
      apikey: this.config.anonKey,
      Authorization: `Bearer ${accessToken || key}`,
      Prefer: 'return=representation'
    };
  }

  baseUrl(path) {
    assertSupabaseConfig(this.config);
    return `${this.config.url.replace(/\/+$/, '')}/rest/v1/${path}`;
  }

  async listByOwner(ownerId, accessToken = null) {
    const url = this.baseUrl(`workflows?owner_id=eq.${encodeURIComponent(ownerId)}&order=updated_at.desc`);
    const res = await fetch(url, { headers: this.headers(accessToken) });
    if (!res.ok) throw new Error(`Supabase listByOwner failed (${res.status})`);
    const rows = await res.json();
    return rows.map(mapWorkflowRowToDomain);
  }

  async findById(workflowId, accessToken = null) {
    const url = this.baseUrl(`workflows?id=eq.${encodeURIComponent(workflowId)}&limit=1`);
    const res = await fetch(url, { headers: this.headers(accessToken) });
    if (!res.ok) throw new Error(`Supabase findById failed (${res.status})`);
    const rows = await res.json();
    return mapWorkflowRowToDomain(rows[0] || null);
  }

  async create({ ownerId, name, description = '', graph, isPublic = false }, accessToken = null) {
    const url = this.baseUrl('workflows');
    const res = await fetch(url, {
      method: 'POST',
      headers: this.headers(accessToken),
      body: JSON.stringify({
        owner_id: ownerId,
        name: String(name).trim(),
        description: String(description || ''),
        graph,
        is_public: Boolean(isPublic)
      })
    });
    if (!res.ok) throw new Error(`Supabase create workflow failed (${res.status})`);
    const rows = await res.json();
    return mapWorkflowRowToDomain(rows[0]);
  }

  async update(workflowId, patch, accessToken = null) {
    const body = {};
    if (patch.name !== undefined) body.name = String(patch.name).trim();
    if (patch.description !== undefined) body.description = String(patch.description);
    if (patch.graph !== undefined) body.graph = patch.graph;
    if (patch.isPublic !== undefined) body.is_public = Boolean(patch.isPublic);

    const url = this.baseUrl(`workflows?id=eq.${encodeURIComponent(workflowId)}`);
    const res = await fetch(url, {
      method: 'PATCH',
      headers: this.headers(accessToken),
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error(`Supabase update workflow failed (${res.status})`);
    const rows = await res.json();
    return mapWorkflowRowToDomain(rows[0] || null);
  }

  async delete(workflowId, accessToken = null) {
    const url = this.baseUrl(`workflows?id=eq.${encodeURIComponent(workflowId)}`);
    const res = await fetch(url, {
      method: 'DELETE',
      headers: this.headers(accessToken)
    });
    if (!res.ok) throw new Error(`Supabase delete workflow failed (${res.status})`);
    const rows = await res.json();
    return Array.isArray(rows) && rows.length > 0;
  }
}

export class SupabaseExecutionRepository extends ExecutionRepository {
  constructor(supabaseConfig) {
    super();
    this.config = supabaseConfig;
  }

  headers(accessToken) {
    assertSupabaseConfig(this.config);
    const key = this.config.serviceRoleKey || this.config.anonKey;
    return {
      'Content-Type': 'application/json',
      apikey: this.config.anonKey,
      Authorization: `Bearer ${accessToken || key}`,
      Prefer: 'return=representation'
    };
  }

  baseUrl(path) {
    assertSupabaseConfig(this.config);
    return `${this.config.url.replace(/\/+$/, '')}/rest/v1/${path}`;
  }

  async create(record, accessToken = null) {
    const url = this.baseUrl('execution_history');
    const res = await fetch(url, {
      method: 'POST',
      headers: this.headers(accessToken),
      body: JSON.stringify({
        workflow_id: record.workflowId || null,
        workflow_name: record.workflowName,
        owner_id: record.ownerId,
        trigger_type: record.triggerType,
        status: record.status,
        started_at: record.startedAt,
        completed_at: record.completedAt,
        duration_ms: record.durationMs,
        input_payload: record.inputPayload,
        final_outputs: record.finalOutputs,
        logs: record.logs,
        error_message: record.error
      })
    });
    if (!res.ok) throw new Error(`Supabase create execution failed (${res.status})`);
    const rows = await res.json();
    return mapExecutionRowToDomain(rows[0]);
  }

  async listByOwner(ownerId, { workflowId = null, limit = 50 } = {}, accessToken = null) {
    let query = `execution_history?owner_id=eq.${encodeURIComponent(ownerId)}&order=started_at.desc&limit=${Number(limit) || 50}`;
    if (workflowId) {
      query += `&workflow_id=eq.${encodeURIComponent(workflowId)}`;
    }
    const res = await fetch(this.baseUrl(query), { headers: this.headers(accessToken) });
    if (!res.ok) throw new Error(`Supabase list executions failed (${res.status})`);
    const rows = await res.json();
    return rows.map(mapExecutionRowToDomain);
  }

  async findById(executionId, accessToken = null) {
    const url = this.baseUrl(`execution_history?id=eq.${encodeURIComponent(executionId)}&limit=1`);
    const res = await fetch(url, { headers: this.headers(accessToken) });
    if (!res.ok) throw new Error(`Supabase find execution failed (${res.status})`);
    const rows = await res.json();
    return mapExecutionRowToDomain(rows[0] || null);
  }
}
