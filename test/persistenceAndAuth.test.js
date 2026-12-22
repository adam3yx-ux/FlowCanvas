import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  InMemoryWorkflowRepository,
  FileWorkflowRepository
} from '../src/repositories/workflowRepository.js';
import {
  InMemoryExecutionRepository,
  FileExecutionRepository
} from '../src/repositories/executionRepository.js';
import {
  SupabaseWorkflowRepository,
  SupabaseNotConfiguredError,
  mapWorkflowRowToDomain,
  mapExecutionRowToDomain
} from '../src/repositories/supabaseRepository.js';
import { WorkflowService, HttpError } from '../src/services/workflowService.js';
import { NODE_TYPES } from '../public/js/engine/nodes.js';

const SAMPLE_GRAPH = {
  nodes: [
    { id: 's', type: NODE_TYPES.START, title: 'Start', config: {} },
    { id: 'i', type: NODE_TYPES.INPUT, title: 'Input', config: { value: 10, valueType: 'number' } },
    { id: 'm', type: NODE_TYPES.MATH, title: 'Multiply', config: { operation: 'multiply', operand: 2 } },
    { id: 'o', type: NODE_TYPES.OUTPUT, title: 'Output', config: {} }
  ],
  edges: [
    { id: 'e1', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'i', targetPortId: 'in' },
    { id: 'e2', sourceNodeId: 'i', sourcePortId: 'out', targetNodeId: 'm', targetPortId: 'in' },
    { id: 'e3', sourceNodeId: 'm', sourcePortId: 'out', targetNodeId: 'o', targetPortId: 'in' }
  ]
};

test('Persistence - FileWorkflowRepository and FileExecutionRepository persist across instances', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'flowcanvas-test-'));
  const wfFile = path.join(tmpDir, 'workflows.json');
  const exFile = path.join(tmpDir, 'executions.json');

  try {
    const wfRepo1 = new FileWorkflowRepository(wfFile);
    const created = await wfRepo1.create({
      ownerId: 'user-adam',
      name: 'Adam Workflow',
      graph: SAMPLE_GRAPH
    });
    assert.ok(created.id.startsWith('wf_'));

    // New instance reads persisted data
    const wfRepo2 = new FileWorkflowRepository(wfFile);
    const list = await wfRepo2.listByOwner('user-adam');
    assert.equal(list.length, 1);
    assert.equal(list[0].name, 'Adam Workflow');

    const updated = await wfRepo2.update(created.id, { name: 'Renamed Workflow' });
    assert.equal(updated.name, 'Renamed Workflow');

    const exRepo1 = new FileExecutionRepository(exFile);
    const execRec = await exRepo1.create({
      workflowId: created.id,
      workflowName: 'Renamed Workflow',
      ownerId: 'user-adam',
      triggerType: 'manual',
      status: 'success',
      finalOutputs: { o: { title: 'Output', value: 20 } }
    });

    const exRepo2 = new FileExecutionRepository(exFile);
    const exList = await exRepo2.listByOwner('user-adam');
    assert.equal(exList.length, 1);
    assert.equal(exList[0].id, execRec.id);

    assert.equal(await wfRepo2.delete(created.id), true);
    assert.equal((await wfRepo2.listByOwner('user-adam')).length, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Multi-User Authorization - Enforces strict owner isolation on workflows and executions', async () => {
  const workflowRepo = new InMemoryWorkflowRepository();
  const executionRepo = new InMemoryExecutionRepository();
  const service = new WorkflowService({ workflowRepo, executionRepo });

  const adam = { id: 'user-adam', name: 'Adam' };
  const maha = { id: 'user-maha', name: 'Maha' };

  const wf = await service.createWorkflow(adam, {
    name: 'Adam Private Workflow',
    graph: SAMPLE_GRAPH
  });

  // Adam can execute and view history
  const execOutcome = await service.executeSavedWorkflow(wf.id, adam);
  assert.equal(execOutcome.result.success, true);
  assert.equal(execOutcome.execution.ownerId, 'user-adam');

  // Maha does NOT see Adam's workflow or execution in her lists
  assert.equal((await service.listWorkflows(maha)).length, 0);
  assert.equal((await service.listExecutions(maha)).length, 0);

  // Maha receives 403 Forbidden on read, update, delete, execute, and execution lookup
  await assert.rejects(() => service.getWorkflow(wf.id, maha), (err) => err instanceof HttpError && err.statusCode === 403);
  await assert.rejects(() => service.updateWorkflow(wf.id, maha, { name: 'Hijack' }), (err) => err instanceof HttpError && err.statusCode === 403);
  await assert.rejects(() => service.deleteWorkflow(wf.id, maha), (err) => err instanceof HttpError && err.statusCode === 403);
  await assert.rejects(() => service.executeSavedWorkflow(wf.id, maha), (err) => err instanceof HttpError && err.statusCode === 403);
  await assert.rejects(() => service.getExecution(execOutcome.execution.id, maha), (err) => err instanceof HttpError && err.statusCode === 403);
});

test('Supabase Adapter Skeleton - Fails closed without credentials and maps PostgreSQL rows cleanly', async () => {
  const repo = new SupabaseWorkflowRepository({ url: '', anonKey: '' });
  await assert.rejects(() => repo.listByOwner('uuid-1'), (err) => err instanceof SupabaseNotConfiguredError);

  const mappedWf = mapWorkflowRowToDomain({
    id: 'uuid-wf',
    owner_id: 'uuid-user',
    name: 'Cloud Flow',
    description: 'Test',
    graph: { nodes: [], edges: [] },
    is_public: false,
    created_at: '2026-12-07T00:00:00Z',
    updated_at: '2026-12-07T00:00:00Z'
  });
  assert.equal(mappedWf.ownerId, 'uuid-user');
  assert.equal(mappedWf.isPublic, false);

  const mappedExec = mapExecutionRowToDomain({
    id: 'uuid-ex',
    workflow_id: 'uuid-wf',
    workflow_name: 'Cloud Flow',
    owner_id: 'uuid-user',
    trigger_type: 'form',
    status: 'success',
    started_at: '2026-12-07T00:00:00Z',
    completed_at: '2026-12-07T00:00:01Z',
    duration_ms: 1000,
    error_message: null
  });
  assert.equal(mappedExec.triggerType, 'form');
  assert.equal(mappedExec.durationMs, 1000);
});
