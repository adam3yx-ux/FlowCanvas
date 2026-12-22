/**
 * FlowCanvas - Workflow Application Service
 *
 * Orchestrates authorization, server-side validation, workflow execution,
 * form trigger submission handling, and execution history recording.
 */

import { NODE_TYPES, validateFormSubmission } from '../../public/js/engine/nodes.js';
import { executeWorkflow, validateWorkflow } from '../../public/js/engine/workflowEngine.js';

export class HttpError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function extractFormDefinition(graph) {
  const nodes = Array.isArray(graph?.nodes) ? graph.nodes : [];
  const formTriggers = nodes.filter(n => n.type === NODE_TYPES.FORM_TRIGGER);

  if (formTriggers.length > 0) {
    const primary = formTriggers[0];
    return {
      sourceType: 'form_trigger',
      nodeId: primary.id,
      formTitle: primary.config?.formTitle || primary.title || 'Workflow Form',
      fields: Array.isArray(primary.config?.fields) ? primary.config.fields : []
    };
  }

  const inputNodes = nodes.filter(n => n.type === NODE_TYPES.INPUT);
  if (inputNodes.length > 0) {
    return {
      sourceType: 'input_nodes',
      nodeId: null,
      formTitle: 'Workflow Inputs',
      fields: inputNodes.map(n => ({
        name: n.id,
        label: n.title || n.id,
        type: n.config?.valueType === 'text' ? 'text' : 'number',
        required: true,
        defaultValue: n.config?.value ?? ''
      }))
    };
  }

  return {
    sourceType: 'none',
    nodeId: null,
    formTitle: 'No Configurable Inputs',
    fields: []
  };
}

export class WorkflowService {
  constructor({ workflowRepo, executionRepo }) {
    this.workflowRepo = workflowRepo;
    this.executionRepo = executionRepo;
  }

  assertCanRead(workflow, user) {
    if (!workflow) {
      throw new HttpError(404, 'Workflow not found.');
    }
    if (workflow.ownerId !== user.id && !workflow.isPublic) {
      throw new HttpError(403, 'Forbidden: you do not have access to this private workflow.');
    }
  }

  assertIsOwner(workflow, user) {
    if (!workflow) {
      throw new HttpError(404, 'Workflow not found.');
    }
    if (workflow.ownerId !== user.id) {
      throw new HttpError(403, 'Forbidden: only the workflow owner can modify or delete this workflow.');
    }
  }

  validateWorkflowPayload({ name, graph }) {
    if (name !== undefined && (typeof name !== 'string' || name.trim().length === 0)) {
      throw new HttpError(400, 'Workflow name must be a non-empty string.');
    }
    if (name !== undefined && name.trim().length > 120) {
      throw new HttpError(400, 'Workflow name cannot exceed 120 characters.');
    }
    if (!graph || typeof graph !== 'object' || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) {
      throw new HttpError(400, 'Workflow graph must include "nodes" and "edges" arrays.');
    }
  }

  async listWorkflows(user) {
    return this.workflowRepo.listByOwner(user.id);
  }

  async getWorkflow(workflowId, user) {
    const workflow = await this.workflowRepo.findById(workflowId);
    this.assertCanRead(workflow, user);
    return workflow;
  }

  async createWorkflow(user, payload) {
    const name = payload?.name || 'Untitled Workflow';
    const description = payload?.description || '';
    const graph = payload?.graph || { nodes: payload?.nodes, edges: payload?.edges };
    const isPublic = Boolean(payload?.isPublic);

    this.validateWorkflowPayload({ name, graph });
    return this.workflowRepo.create({
      ownerId: user.id,
      name,
      description,
      graph,
      isPublic
    });
  }

  async updateWorkflow(workflowId, user, payload) {
    const existing = await this.workflowRepo.findById(workflowId);
    this.assertIsOwner(existing, user);

    const patch = {};
    if (payload.name !== undefined) {
      if (typeof payload.name !== 'string' || payload.name.trim().length === 0) {
        throw new HttpError(400, 'Workflow name must be a non-empty string.');
      }
      patch.name = payload.name;
    }
    if (payload.description !== undefined) {
      patch.description = String(payload.description);
    }
    if (payload.isPublic !== undefined) {
      patch.isPublic = Boolean(payload.isPublic);
    }
    if (payload.graph !== undefined || (payload.nodes && payload.edges)) {
      const nextGraph = payload.graph || { nodes: payload.nodes, edges: payload.edges };
      this.validateWorkflowPayload({ graph: nextGraph });
      patch.graph = nextGraph;
    }

    return this.workflowRepo.update(workflowId, patch);
  }

  async deleteWorkflow(workflowId, user) {
    const existing = await this.workflowRepo.findById(workflowId);
    this.assertIsOwner(existing, user);
    await this.workflowRepo.delete(workflowId);
    return { deleted: true, id: workflowId };
  }

  async getFormSchema(workflowId, user) {
    const workflow = await this.workflowRepo.findById(workflowId);
    this.assertCanRead(workflow, user);
    return {
      workflowId: workflow.id,
      workflowName: workflow.name,
      ...extractFormDefinition(workflow.graph)
    };
  }

  async executeAndRecord({
    user,
    workflowId = null,
    workflowName = 'Canvas Workflow',
    graph,
    triggerType = 'manual',
    executionOptions = {},
    inputPayload = null
  }) {
    this.validateWorkflowPayload({ graph });

    const result = await executeWorkflow(graph, executionOptions);
    const status = result.success
      ? 'success'
      : result.validationFailed
        ? 'validation_error'
        : 'failed';

    const errorMessage = result.success
      ? null
      : (result.errors && result.errors.join(' | ')) || result.error || 'Workflow execution failed.';

    const executionRecord = await this.executionRepo.create({
      workflowId,
      workflowName,
      ownerId: user.id,
      triggerType,
      status,
      startedAt: result.startedAt,
      completedAt: result.completedAt,
      durationMs: result.durationMs,
      inputPayload,
      finalOutputs: result.finalOutputs || {},
      logs: result.logs || [],
      error: errorMessage
    });

    return {
      execution: executionRecord,
      result
    };
  }

  async executeSavedWorkflow(workflowId, user, options = {}) {
    const workflow = await this.workflowRepo.findById(workflowId);
    this.assertCanRead(workflow, user);

    return this.executeAndRecord({
      user,
      workflowId: workflow.id,
      workflowName: workflow.name,
      graph: workflow.graph,
      triggerType: options.triggerType || 'manual',
      executionOptions: options.executionOptions || {},
      inputPayload: options.inputPayload || null
    });
  }

  async submitForm(workflowId, user, body = {}) {
    let workflow = null;
    let graph = null;
    let workflowName = body.workflowName || 'Form Workflow';

    if (workflowId && workflowId !== 'draft') {
      workflow = await this.workflowRepo.findById(workflowId);
      this.assertCanRead(workflow, user);
      graph = workflow.graph;
      workflowName = workflow.name;
    } else if (body.graph) {
      this.validateWorkflowPayload({ graph: body.graph });
      graph = body.graph;
    } else {
      throw new HttpError(400, 'Workflow ID or draft workflow graph is required.');
    }

    const graphValidation = validateWorkflow(graph);
    if (!graphValidation.valid) {
      throw new HttpError(400, 'Workflow validation failed before form submission.', {
        errors: graphValidation.errors
      });
    }

    const formDef = extractFormDefinition(graph);
    if (formDef.fields.length === 0) {
      throw new HttpError(400, 'This workflow does not have a Form Trigger or Input node with configurable fields.');
    }

    const rawValues = body.values && typeof body.values === 'object' ? body.values : body;
    const formValidation = validateFormSubmission(formDef.fields, rawValues);
    if (!formValidation.valid) {
      throw new HttpError(400, 'Submitted form data is invalid.', {
        errors: formValidation.errors,
        fieldErrors: formValidation.fieldErrors
      });
    }

    const executionOptions =
      formDef.sourceType === 'form_trigger'
        ? { formData: formValidation.values }
        : { inputOverrides: formValidation.values };

    return this.executeAndRecord({
      user,
      workflowId: workflow ? workflow.id : null,
      workflowName,
      graph,
      triggerType: 'form',
      executionOptions,
      inputPayload: formValidation.values
    });
  }

  async listExecutions(user, filters = {}) {
    return this.executionRepo.listByOwner(user.id, filters);
  }

  async getExecution(executionId, user) {
    const execution = await this.executionRepo.findById(executionId);
    if (!execution) {
      throw new HttpError(404, 'Execution record not found.');
    }
    if (execution.ownerId !== user.id) {
      throw new HttpError(403, 'Forbidden: you do not have access to this execution record.');
    }
    return execution;
  }
}
