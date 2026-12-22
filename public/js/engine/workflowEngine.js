/**
 * FlowCanvas - Workflow Execution Engine & Validator
 *
 * Implements:
 * 1. Connection & cycle validation (shared between UI and server)
 * 2. Pre-execution workflow validation (trigger check, config validation, wiring, safety limits)
 * 3. Deterministic topological DAG execution with Condition branching and bounded Loop subgraphs
 * 4. Defense-in-depth step limit (MAX_EXECUTION_STEPS) against runaway or infinite execution
 */

import {
  NODE_TYPES,
  NODE_SCHEMAS,
  MAX_LOOP_ITERATIONS,
  executeNode,
  resolveScalarValue,
  validateFormSubmission
} from './nodes.js';

export const MAX_EXECUTION_STEPS = 500;

/**
 * Determine if adding an edge sourceNodeId -> targetNodeId would create a cycle in the graph.
 */
export function wouldCreateCycle(nodes = [], edges = [], sourceNodeId, targetNodeId) {
  if (!sourceNodeId || !targetNodeId) return false;
  if (sourceNodeId === targetNodeId) return true;

  // Check if sourceNodeId is already reachable from targetNodeId
  const adj = new Map();
  for (const n of nodes) {
    adj.set(n.id, []);
  }
  for (const e of edges) {
    if (adj.has(e.sourceNodeId)) {
      adj.get(e.sourceNodeId).push(e.targetNodeId);
    }
  }

  const visited = new Set();
  const stack = [targetNodeId];

  while (stack.length > 0) {
    const current = stack.pop();
    if (current === sourceNodeId) return true;
    if (visited.has(current)) continue;
    visited.add(current);

    const neighbors = adj.get(current) || [];
    for (const next of neighbors) {
      if (!visited.has(next)) {
        stack.push(next);
      }
    }
  }

  return false;
}

/**
 * Validate a proposed connection between two node ports.
 */
export function validateConnection(nodes = [], edges = [], sourceNodeId, sourcePortId, targetNodeId, targetPortId) {
  if (!sourceNodeId || !targetNodeId) {
    return { valid: false, error: 'Source and target nodes are required.' };
  }
  if (sourceNodeId === targetNodeId) {
    return { valid: false, error: 'Cannot connect a node to itself.' };
  }

  const sourceNode = nodes.find(n => n.id === sourceNodeId);
  const targetNode = nodes.find(n => n.id === targetNodeId);
  if (!sourceNode || !targetNode) {
    return { valid: false, error: 'Source or target node does not exist.' };
  }

  const sourceSchema = NODE_SCHEMAS[sourceNode.type];
  const targetSchema = NODE_SCHEMAS[targetNode.type];
  if (!sourceSchema || !targetSchema) {
    return { valid: false, error: 'Unsupported node type in connection.' };
  }

  const validOutPort = (sourceSchema.outputs || []).some(p => p.id === sourcePortId);
  if (!validOutPort) {
    return { valid: false, error: `Invalid output port "${sourcePortId}" on "${sourceNode.title || sourceSchema.name}".` };
  }

  const validInPort = (targetSchema.inputs || []).some(p => p.id === targetPortId);
  if (!validInPort) {
    return { valid: false, error: `Invalid input port "${targetPortId}" on "${targetNode.title || targetSchema.name}".` };
  }

  const duplicate = edges.some(
    e =>
      e.sourceNodeId === sourceNodeId &&
      e.sourcePortId === sourcePortId &&
      e.targetNodeId === targetNodeId &&
      e.targetPortId === targetPortId
  );
  if (duplicate) {
    return { valid: false, error: 'This connection already exists.' };
  }

  if (wouldCreateCycle(nodes, edges, sourceNodeId, targetNodeId)) {
    return { valid: false, error: 'Cannot connect: this connection would create a circular loop.' };
  }

  return { valid: true, error: null };
}

/**
 * Validate a workflow before execution.
 *
 * @param {Object} workflow { nodes: Array, edges: Array }
 * @returns {Object} { valid: boolean, errors: Array<string>, warnings: Array<string> }
 */
export function validateWorkflow(workflow) {
  const errors = [];
  const warnings = [];

  if (!workflow || !Array.isArray(workflow.nodes)) {
    return { valid: false, errors: ['Workflow data is missing or invalid.'], warnings: [] };
  }

  const { nodes, edges = [] } = workflow;

  if (!Array.isArray(edges)) {
    return { valid: false, errors: ['Workflow edges must be an array.'], warnings: [] };
  }

  if (nodes.length === 0) {
    return { valid: false, errors: ['Canvas is empty. Please add nodes to create a workflow.'], warnings: [] };
  }

  // 1. Check for entry trigger node (Start or Form Trigger)
  const startNodes = nodes.filter(n => n.type === NODE_TYPES.START);
  const formTriggerNodes = nodes.filter(n => n.type === NODE_TYPES.FORM_TRIGGER);
  if (startNodes.length === 0 && formTriggerNodes.length === 0) {
    errors.push('Workflow must contain at least one "Start" or "Form Trigger" node to mark execution beginning.');
  } else if (startNodes.length > 1) {
    warnings.push('Multiple "Start" nodes detected. FlowCanvas will execute starting from the first Start node.');
  }

  // 2. Validate node configurations and schemas
  const nodeMap = new Map();
  for (const node of nodes) {
    if (!node.id) {
      errors.push('Encountered node without a unique ID.');
      continue;
    }
    if (nodeMap.has(node.id)) {
      errors.push(`Duplicate node ID detected: "${node.id}".`);
      continue;
    }
    nodeMap.set(node.id, node);

    const schema = NODE_SCHEMAS[node.type];
    if (!schema) {
      errors.push(`Node "${node.title || node.id}" has an unknown type: "${node.type}".`);
      continue;
    }

    const label = node.title || node.id;
    const cfg = node.config || {};

    if (node.type === NODE_TYPES.INPUT) {
      if (cfg.value === undefined || cfg.value === null || cfg.value === '') {
        errors.push(`Input node "${label}" has no value configured.`);
      } else if (cfg.valueType === 'number' && !Number.isFinite(Number(cfg.value))) {
        errors.push(`Input node "${label}" requires a valid numeric value.`);
      }
    } else if (node.type === NODE_TYPES.FORM_TRIGGER) {
      const fields = cfg.fields;
      if (!Array.isArray(fields) || fields.length === 0) {
        errors.push(`Form Trigger node "${label}" must define at least one form field.`);
      } else {
        const seenNames = new Set();
        for (const f of fields) {
          const fname = String(f.name || '').trim();
          if (!fname) {
            errors.push(`Form Trigger node "${label}" contains a field with an empty name.`);
          } else if (seenNames.has(fname)) {
            errors.push(`Form Trigger node "${label}" has duplicate field name "${fname}".`);
          }
          seenNames.add(fname);
        }
      }
    } else if (node.type === NODE_TYPES.TRANSFORM) {
      const op = cfg.operation || 'multiply';
      if (!['add', 'multiply', 'uppercase', 'lowercase', 'trim'].includes(op)) {
        errors.push(`Transform node "${label}" has unsupported operation "${op}".`);
      } else if ((op === 'add' || op === 'multiply') && (cfg.operand === undefined || !Number.isFinite(Number(cfg.operand)))) {
        errors.push(`Transform node "${label}" requires a valid numeric operand for "${op}".`);
      }
    } else if (node.type === NODE_TYPES.MATH) {
      const op = cfg.operation || 'add';
      if (!['add', 'subtract', 'multiply', 'divide'].includes(op)) {
        errors.push(`Math node "${label}" has unsupported operation "${op}".`);
      }
      const hasPortB = edges.some(e => e.targetNodeId === node.id && e.targetPortId === 'b');
      if (!hasPortB) {
        if (cfg.operand === undefined || cfg.operand === null || cfg.operand === '' || !Number.isFinite(Number(cfg.operand))) {
          errors.push(`Math node "${label}" requires a valid numeric operand (or connect port B).`);
        } else if (op === 'divide' && Number(cfg.operand) === 0) {
          errors.push(`Math node "${label}" cannot divide by zero.`);
        }
      }
    } else if (node.type === NODE_TYPES.CONDITION) {
      const op = cfg.operator || '>';
      if (!['>', '<', '==', '!=', '>=', '<='].includes(op)) {
        errors.push(`Condition node "${label}" has unsupported operator "${op}".`);
      }
      if (cfg.threshold === undefined || cfg.threshold === null || cfg.threshold === '' || (['>', '<', '>=', '<='].includes(op) && !Number.isFinite(Number(cfg.threshold)))) {
        errors.push(`Condition node "${label}" requires a valid numeric threshold.`);
      }
    } else if (node.type === NODE_TYPES.LOOP) {
      const mode = cfg.mode || 'repeat';
      if (mode === 'repeat') {
        const iterations = Number(cfg.iterations);
        if (!Number.isInteger(iterations) || iterations < 1 || iterations > MAX_LOOP_ITERATIONS) {
          errors.push(`Loop node "${label}" iterations must be an integer between 1 and ${MAX_LOOP_ITERATIONS}.`);
        }
      }
      const hasBodyPort = edges.some(e => e.sourceNodeId === node.id && e.sourcePortId === 'body');
      const stepOp = cfg.stepOperation || (hasBodyPort ? 'none' : 'add');
      if (!hasBodyPort && (stepOp === 'add' || stepOp === 'multiply') && (cfg.stepOperand === undefined || !Number.isFinite(Number(cfg.stepOperand)))) {
        errors.push(`Loop node "${label}" requires a valid numeric step operand.`);
      }
    }
  }

  // 3. Validate edges
  for (const edge of edges) {
    if (!nodeMap.has(edge.sourceNodeId)) {
      errors.push(`Edge connects from non-existent node ID: "${edge.sourceNodeId}".`);
    } else if (!nodeMap.has(edge.targetNodeId)) {
      errors.push(`Edge connects to non-existent node ID: "${edge.targetNodeId}".`);
    } else if (edge.sourceNodeId === edge.targetNodeId) {
      errors.push(`Node "${edge.sourceNodeId}" cannot connect to itself.`);
    } else {
      const srcSchema = NODE_SCHEMAS[nodeMap.get(edge.sourceNodeId).type];
      const tgtSchema = NODE_SCHEMAS[nodeMap.get(edge.targetNodeId).type];
      const srcPort = edge.sourcePortId || 'out';
      const tgtPort = edge.targetPortId || 'in';
      if (srcSchema && !(srcSchema.outputs || []).some(p => p.id === srcPort)) {
        errors.push(`Edge references invalid output port "${srcPort}" on "${edge.sourceNodeId}".`);
      }
      if (tgtSchema && !(tgtSchema.inputs || []).some(p => p.id === tgtPort)) {
        errors.push(`Edge references invalid input port "${tgtPort}" on "${edge.targetNodeId}".`);
      }
    }
  }

  // 4. Check for disconnected required inputs
  for (const node of nodes) {
    const schema = NODE_SCHEMAS[node.type];
    if (!schema) continue;

    const requiredInputs = (schema.inputs || []).filter(inp => !inp.optional);
    for (const reqPort of requiredInputs) {
      const hasEdge = edges.some(e => e.targetNodeId === node.id && (e.targetPortId || 'in') === reqPort.id);
      if (!hasEdge) {
        errors.push(`Node "${node.title || node.id}" (${schema.name}) requires an input connection on "${reqPort.label}".`);
      }
    }
  }

  // 5. Cycle Detection (DFS)
  const adjacency = new Map();
  for (const node of nodes) {
    adjacency.set(node.id, []);
  }
  for (const edge of edges) {
    if (adjacency.has(edge.sourceNodeId)) {
      adjacency.get(edge.sourceNodeId).push(edge.targetNodeId);
    }
  }

  const visited = new Set();
  const recursionStack = new Set();

  function hasCycle(nodeId) {
    visited.add(nodeId);
    recursionStack.add(nodeId);

    const neighbors = adjacency.get(nodeId) || [];
    for (const neighborId of neighbors) {
      if (!visited.has(neighborId)) {
        if (hasCycle(neighborId)) return true;
      } else if (recursionStack.has(neighborId)) {
        return true;
      }
    }

    recursionStack.delete(nodeId);
    return false;
  }

  for (const node of nodes) {
    if (!visited.has(node.id)) {
      if (hasCycle(node.id)) {
        errors.push('Workflow contains a circular dependency (loop). FlowCanvas only supports Directed Acyclic Graphs (DAG).');
        break;
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Collect all node IDs belonging to a forward subgraph starting from specific edges.
 */
function collectSubgraphNodeIds(startEdges, edges) {
  const subgraphIds = new Set();
  const stack = startEdges.map(e => e.targetNodeId);
  while (stack.length > 0) {
    const id = stack.pop();
    if (subgraphIds.has(id)) continue;
    subgraphIds.add(id);
    for (const edge of edges) {
      if (edge.sourceNodeId === id && !subgraphIds.has(edge.targetNodeId)) {
        stack.push(edge.targetNodeId);
      }
    }
  }
  return subgraphIds;
}

/**
 * Execute a bounded Loop node that has a connected `body` subgraph.
 */
function executeLoopWithBody({
  loopNode,
  initialInput,
  edges,
  nodeMap,
  runtimeContext,
  logs,
  nodeResults,
  executedNodeIds,
  finalOutputs,
  stepState
}) {
  const cfg = loopNode.config || {};
  const label = loopNode.title || loopNode.id;
  const resolved = resolveScalarValue(initialInput, cfg.inputField);
  if (!resolved.ok) {
    return { success: false, error: `Node "${label}": ${resolved.error}` };
  }

  const bodyStartEdges = edges.filter(e => e.sourceNodeId === loopNode.id && e.sourcePortId === 'body');
  const bodyNodeIds = collectSubgraphNodeIds(bodyStartEdges, edges);
  const bodyEdges = edges.filter(
    e =>
      (e.sourceNodeId === loopNode.id && e.sourcePortId === 'body') ||
      (bodyNodeIds.has(e.sourceNodeId) && bodyNodeIds.has(e.targetNodeId))
  );

  // Determine iterations
  const mode = cfg.mode || 'repeat';
  let items;
  if (mode === 'forEach') {
    items = Array.isArray(resolved.value)
      ? resolved.value
      : typeof resolved.value === 'string'
        ? resolved.value.split(',').map(s => s.trim()).filter(Boolean)
        : [resolved.value];
    if (items.length > MAX_LOOP_ITERATIONS) {
      return {
        success: false,
        error: `Node "${label}": Loop safety limit exceeded (${items.length} items > max ${MAX_LOOP_ITERATIONS}).`
      };
    }
  } else {
    const count = Number(cfg.iterations);
    if (!Number.isInteger(count) || count < 1 || count > MAX_LOOP_ITERATIONS) {
      return {
        success: false,
        error: `Node "${label}": Iterations must be an integer between 1 and ${MAX_LOOP_ITERATIONS}.`
      };
    }
    items = Array.from({ length: count }, (_, idx) => idx);
  }

  let currentValue = resolved.value;
  const collectedResults = [];

  for (let iterIdx = 0; iterIdx < items.length; iterIdx++) {
    if (stepState.count >= stepState.maxSteps) {
      return {
        success: false,
        error: `Execution step limit exceeded (${stepState.maxSteps} steps). Possible infinite loop prevented.`
      };
    }

    const iterSeed = mode === 'forEach' ? items[iterIdx] : currentValue;
    const localQueue = [];
    const localDelivered = new Map();

    for (const edge of bodyStartEdges) {
      if (!localDelivered.has(edge.targetNodeId)) {
        localDelivered.set(edge.targetNodeId, {});
        localQueue.push(edge.targetNodeId);
      }
      localDelivered.get(edge.targetNodeId)[edge.targetPortId || 'in'] = iterSeed;
    }

    let lastBodyOutput = iterSeed;

    while (localQueue.length > 0) {
      if (stepState.count >= stepState.maxSteps) {
        return {
          success: false,
          error: `Execution step limit exceeded (${stepState.maxSteps} steps). Possible infinite loop prevented.`
        };
      }

      const subNodeId = localQueue.shift();
      const subNode = nodeMap.get(subNodeId);
      if (!subNode) continue;

      const subRes = executeNode(subNode, localDelivered.get(subNodeId) || {}, runtimeContext);
      stepState.count++;

      logs.push({
        step: stepState.count,
        nodeId: subNode.id,
        nodeTitle: `${subNode.title || subNode.id} [Loop #${iterIdx + 1}]`,
        nodeType: subNode.type,
        success: subRes.success,
        output: subRes.output,
        details: subRes.details || subRes.error,
        timestamp: new Date().toLocaleTimeString()
      });

      if (!subRes.success) {
        nodeResults[subNode.id] = { status: 'error', error: subRes.error, output: null };
        return { success: false, error: subRes.error };
      }

      nodeResults[subNode.id] = {
        status: 'success',
        output: subRes.output,
        details: subRes.details,
        activeBranch: subRes.activeBranch,
        conditionResult: subRes.conditionResult
      };
      executedNodeIds.add(subNode.id);

      if (subNode.type === NODE_TYPES.OUTPUT) {
        finalOutputs[subNode.id] = {
          title: subNode.title || 'Final Output',
          value: subRes.output
        };
      }

      lastBodyOutput = subRes.output;

      const subOutgoing = bodyEdges.filter(e => {
        if (e.sourceNodeId !== subNode.id) return false;
        if (subNode.type === NODE_TYPES.CONDITION) return e.sourcePortId === subRes.activeBranch;
        return true;
      });

      for (const edge of subOutgoing) {
        if (!localDelivered.has(edge.targetNodeId)) {
          localDelivered.set(edge.targetNodeId, {});
          localQueue.push(edge.targetNodeId);
        }
        localDelivered.get(edge.targetNodeId)[edge.targetPortId || 'in'] = subRes.output;
      }
    }

    currentValue = lastBodyOutput;
    collectedResults.push(lastBodyOutput);
  }

  return {
    success: true,
    output: mode === 'forEach' ? collectedResults : currentValue,
    details: `Loop (${mode}) ran ${items.length} iteration(s) through body subgraph → ${JSON.stringify(mode === 'forEach' ? collectedResults : currentValue)}`,
    activeBranch: 'out',
    bodyNodeIds
  };
}

/**
 * Executes a workflow graph deterministically.
 *
 * @param {Object} workflow { nodes: Array, edges: Array }
 * @param {Object} options { formData?, formSubmissions?, inputOverrides?, maxSteps? }
 * @returns {Promise<Object>} Execution result object with logs, nodeResults, finalOutputs, timestamps
 */
export async function executeWorkflow(workflow, options = {}) {
  const startedAt = new Date().toISOString();
  const startTime = Date.now();

  const validation = validateWorkflow(workflow);
  if (!validation.valid) {
    const completedAt = new Date().toISOString();
    return {
      success: false,
      validationFailed: true,
      errors: validation.errors,
      warnings: validation.warnings,
      logs: validation.errors.map((err, idx) => ({
        step: idx + 1,
        type: 'error',
        message: err
      })),
      nodeResults: {},
      finalOutputs: {},
      startedAt,
      completedAt,
      durationMs: Date.now() - startTime
    };
  }

  const { nodes, edges = [] } = workflow;
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  const maxSteps = Number(options.maxSteps) > 0 ? Number(options.maxSteps) : MAX_EXECUTION_STEPS;

  const runtimeContext = {
    formData: options.formData || null,
    formSubmissions: options.formSubmissions || null,
    inputOverrides: options.inputOverrides || null
  };

  // Determine entry nodes:
  // Primary Start node (or Form Trigger nodes that have no incoming edges)
  const startNode = nodes.find(n => n.type === NODE_TYPES.START);
  const entryNodes = [];
  if (startNode) {
    entryNodes.push(startNode);
  }
  for (const n of nodes) {
    if (n.type === NODE_TYPES.FORM_TRIGGER) {
      const hasIncoming = edges.some(e => e.targetNodeId === n.id);
      if (!hasIncoming) {
        entryNodes.push(n);
      }
    }
  }

  // Also check if any Loop node owns a body subgraph so outer DAG ignores body-internal nodes
  const loopBodyNodeIds = new Set();
  for (const n of nodes) {
    if (n.type === NODE_TYPES.LOOP) {
      const bodyStartEdges = edges.filter(e => e.sourceNodeId === n.id && e.sourcePortId === 'body');
      const subIds = collectSubgraphNodeIds(bodyStartEdges, edges);
      for (const id of subIds) loopBodyNodeIds.add(id);
    }
  }

  // Track incoming edges per outer node to support multi-input joins (e.g. Math A + B)
  const activeIncomingEdges = new Map();
  const deliveredInputs = new Map();
  for (const n of nodes) {
    activeIncomingEdges.set(n.id, new Set());
    deliveredInputs.set(n.id, {});
  }
  for (const e of edges) {
    // Ignore loop body edges in outer dependency counting
    const srcNode = nodeMap.get(e.sourceNodeId);
    if (srcNode?.type === NODE_TYPES.LOOP && e.sourcePortId === 'body') continue;
    if (loopBodyNodeIds.has(e.sourceNodeId) || loopBodyNodeIds.has(e.targetNodeId)) continue;
    activeIncomingEdges.get(e.targetNodeId)?.add(e.id);
  }

  const resolvedEdgeIds = new Set();
  const skippedEdgeIds = new Set();

  const logs = [];
  const nodeResults = {};
  const finalOutputs = {};
  const stepState = { count: 0, maxSteps };
  const executedNodeIds = new Set();

  const queue = entryNodes.map(n => n.id);
  const queuedSet = new Set(queue);

  function markEdgeSkipped(edge) {
    if (skippedEdgeIds.has(edge.id) || resolvedEdgeIds.has(edge.id)) return;
    skippedEdgeIds.add(edge.id);

    const targetId = edge.targetNodeId;
    if (executedNodeIds.has(targetId) || queuedSet.has(targetId)) return;

    const incoming = activeIncomingEdges.get(targetId);
    if (!incoming) return;

    // If ALL incoming edges to target are skipped, propagate skip downstream
    const allIncomingSkipped = Array.from(incoming).every(id => skippedEdgeIds.has(id));
    if (incoming.size > 0 && allIncomingSkipped) {
      for (const outEdge of edges) {
        if (outEdge.sourceNodeId === targetId) {
          markEdgeSkipped(outEdge);
        }
      }
    }
  }

  while (queue.length > 0) {
    if (stepState.count >= maxSteps) {
      const errMsg = `Execution step limit exceeded (${maxSteps} steps). Possible infinite loop prevented.`;
      return {
        success: false,
        executionError: true,
        error: errMsg,
        logs,
        nodeResults,
        finalOutputs,
        startedAt,
        completedAt: new Date().toISOString(),
        durationMs: Date.now() - startTime
      };
    }

    const nodeId = queue.shift();
    if (executedNodeIds.has(nodeId)) continue;

    const currentNode = nodeMap.get(nodeId);
    if (!currentNode) continue;

    const inputValues = deliveredInputs.get(nodeId) || {};
    let result;

    if (currentNode.type === NODE_TYPES.LOOP) {
      const hasBodyEdges = edges.some(e => e.sourceNodeId === currentNode.id && e.sourcePortId === 'body');
      if (hasBodyEdges) {
        stepState.count++;
        const loopStartStep = stepState.count;
        const loopRes = executeLoopWithBody({
          loopNode: currentNode,
          initialInput: inputValues.in,
          edges,
          nodeMap,
          runtimeContext,
          logs,
          nodeResults,
          executedNodeIds,
          finalOutputs,
          stepState
        });

        // Insert summary log for the Loop node itself right after body steps
        logs.push({
          step: loopStartStep === stepState.count ? stepState.count : ++stepState.count,
          nodeId: currentNode.id,
          nodeTitle: currentNode.title || currentNode.id,
          nodeType: currentNode.type,
          success: loopRes.success,
          output: loopRes.output,
          details: loopRes.details || loopRes.error,
          timestamp: new Date().toLocaleTimeString()
        });

        result = loopRes;
      } else {
        result = executeNode(currentNode, inputValues, runtimeContext);
        stepState.count++;
        logs.push({
          step: stepState.count,
          nodeId: currentNode.id,
          nodeTitle: currentNode.title || currentNode.id,
          nodeType: currentNode.type,
          success: result.success,
          output: result.output,
          details: result.details || result.error,
          timestamp: new Date().toLocaleTimeString()
        });
      }
    } else {
      result = executeNode(currentNode, inputValues, runtimeContext);
      stepState.count++;
      logs.push({
        step: stepState.count,
        nodeId: currentNode.id,
        nodeTitle: currentNode.title || currentNode.id,
        nodeType: currentNode.type,
        success: result.success,
        output: result.output,
        details: result.details || result.error,
        timestamp: new Date().toLocaleTimeString()
      });
    }

    if (!result.success) {
      nodeResults[currentNode.id] = {
        status: 'error',
        error: result.error,
        output: null
      };
      return {
        success: false,
        executionError: true,
        error: result.error,
        logs,
        nodeResults,
        finalOutputs,
        startedAt,
        completedAt: new Date().toISOString(),
        durationMs: Date.now() - startTime
      };
    }

    nodeResults[currentNode.id] = {
      status: 'success',
      output: result.output,
      details: result.details,
      activeBranch: result.activeBranch,
      conditionResult: result.conditionResult
    };
    executedNodeIds.add(currentNode.id);

    if (currentNode.type === NODE_TYPES.OUTPUT) {
      finalOutputs[currentNode.id] = {
        title: currentNode.title || 'Final Output',
        value: result.output
      };
    }

    // Route outgoing edges
    const allOutgoing = edges.filter(e => e.sourceNodeId === currentNode.id);
    for (const edge of allOutgoing) {
      if (currentNode.type === NODE_TYPES.LOOP && edge.sourcePortId === 'body') {
        continue; // Already executed via loop body handler
      }

      const followEdge =
        currentNode.type === NODE_TYPES.CONDITION
          ? edge.sourcePortId === result.activeBranch
          : true;

      if (!followEdge) {
        markEdgeSkipped(edge);
        continue;
      }

      resolvedEdgeIds.add(edge.id);
      const targetId = edge.targetNodeId;
      if (!nodeMap.has(targetId) || executedNodeIds.has(targetId)) continue;

      const targetPortId = edge.targetPortId || 'in';
      deliveredInputs.get(targetId)[targetPortId] = result.output;

      // Enqueue target only once all its non-skipped incoming edges have resolved
      const incoming = activeIncomingEdges.get(targetId);
      const ready = Array.from(incoming).every(
        id => resolvedEdgeIds.has(id) || skippedEdgeIds.has(id)
      );

      if (ready && !queuedSet.has(targetId)) {
        queue.push(targetId);
        queuedSet.add(targetId);
      }
    }
  }

  // Mark unexecuted nodes as skipped
  for (const node of nodes) {
    if (!executedNodeIds.has(node.id)) {
      nodeResults[node.id] = {
        status: 'skipped',
        output: null,
        details: 'Not reached during execution (inactive branch or unconnected).'
      };
    }
  }

  const completedAt = new Date().toISOString();
  return {
    success: true,
    warnings: validation.warnings,
    logs,
    nodeResults,
    finalOutputs,
    startedAt,
    completedAt,
    durationMs: Date.now() - startTime
  };
}
