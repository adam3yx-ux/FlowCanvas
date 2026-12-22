/**
 * FlowCanvas - Workflow Execution Engine & Validator
 * 
 * Implements:
 * 1. Pre-execution workflow validation (start node check, input wiring, cycle detection)
 * 2. Deterministic DAG traversal with dynamic branch routing for Condition nodes
 * 3. Step-by-step trace generation suitable for UI animation and result reporting
 */

import { NODE_TYPES, NODE_SCHEMAS, executeNode } from './nodes.js';

// Check the stored graph's shape independently of execution readiness. An
// unfinished canvas can still be saved and loaded.
export function validateWorkflowStructure(workflow) {
  const errors = [];
  const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const isId = value => typeof value === 'string' && value.trim().length > 0;
  if (!isRecord(workflow) || !Array.isArray(workflow.nodes) || !Array.isArray(workflow.edges)) {
    return { valid: false, errors: ['Workflow must contain nodes and edges arrays.'] };
  }

  const nodes = new Map();
  for (const [index, node] of workflow.nodes.entries()) {
    if (!isRecord(node) || !isId(node.id)) {
      errors.push(`Node ${index + 1} must have a valid ID.`);
      continue;
    }
    if (nodes.has(node.id)) errors.push(`Duplicate node ID: ${node.id}.`);
    if (typeof node.type !== 'string' || !Object.hasOwn(NODE_SCHEMAS, node.type)) {
      errors.push(`Node ${node.id} has an unknown type.`);
      continue;
    }
    if (node.title !== undefined && typeof node.title !== 'string') errors.push(`Node ${node.id} has an invalid title.`);
    if (node.config !== undefined && !isRecord(node.config)) errors.push(`Node ${node.id} has an invalid configuration.`);
    if (node.position !== undefined && (!isRecord(node.position) || !Number.isFinite(node.position.x) || !Number.isFinite(node.position.y))) {
      errors.push(`Node ${node.id} has an invalid position.`);
    }
    nodes.set(node.id, node);
  }

  const edgeIds = new Set();
  for (const [index, edge] of workflow.edges.entries()) {
    if (!isRecord(edge) || !isId(edge.id)) {
      errors.push(`Edge ${index + 1} must have a valid ID.`);
      continue;
    }
    if (edgeIds.has(edge.id)) errors.push(`Duplicate edge ID: ${edge.id}.`);
    edgeIds.add(edge.id);
    const source = nodes.get(edge.sourceNodeId);
    const target = nodes.get(edge.targetNodeId);
    if (!source || !target) {
      errors.push(`Edge ${edge.id} references a missing node.`);
      continue;
    }
    if (!NODE_SCHEMAS[source.type].outputs.some(port => port.id === edge.sourcePortId) ||
        !NODE_SCHEMAS[target.type].inputs.some(port => port.id === edge.targetPortId)) {
      errors.push(`Edge ${edge.id} references an invalid port.`);
    }
  }
  return { valid: errors.length === 0, errors };
}

const ALLOWED_INPUT_TYPES = ['number', 'text'];
const ALLOWED_TRANSFORM_OPERATIONS = ['multiply', 'add', 'uppercase'];
const ALLOWED_CONDITION_OPERATORS = ['>', '<', '=='];

/**
 * True for a finite number, or a non-blank string that parses to a finite number.
 * Rejects '', null, undefined, booleans, NaN, Infinity and text like "abc".
 */
function isFiniteNumberValue(value) {
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value === 'string') return value.trim() !== '' && Number.isFinite(Number(value));
  return false;
}

/**
 * Validate the settings (config) of a single node.
 * Returns a list of readable error messages; an empty list means the config is valid.
 * Missing Transform operation / Condition operator fall back to the node defaults
 * ('multiply' and '>'), exactly like the Inspector and the executor do.
 *
 * @param {Object} node { id, type, title?, config? }
 * @returns {Array<string>}
 */
export function validateNodeConfig(node) {
  const errors = [];
  if (!node || typeof node !== 'object') return ['Node data is missing or invalid.'];

  const label = `"${node.title || node.id}"`;
  const config = node.config === undefined ? {} : node.config;

  if (config === null || typeof config !== 'object' || Array.isArray(config)) {
    return [`Node ${label} has an invalid configuration (expected a settings object).`];
  }

  if (node.type === NODE_TYPES.INPUT) {
    const { value, valueType } = config;

    if (valueType !== undefined && !ALLOWED_INPUT_TYPES.includes(valueType)) {
      errors.push(`Input node ${label} has an unsupported data type "${valueType}". Choose Number or Text.`);
    }

    const isBlank = value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
    if (isBlank) {
      errors.push(`Input node ${label} has no value configured.`);
    } else if (typeof value !== 'number' && typeof value !== 'string') {
      errors.push(`Input node ${label} has an unsupported value. Enter a number or text.`);
    } else if (typeof value === 'number' && !Number.isFinite(value)) {
      errors.push(`Input node ${label} has a value that is not a valid number.`);
    } else if (valueType === 'number' && !isFiniteNumberValue(value)) {
      errors.push(`Input node ${label} is set to Number, but "${value}" is not a valid number.`);
    }
  } else if (node.type === NODE_TYPES.TRANSFORM) {
    const op = config.operation === undefined ? 'multiply' : config.operation;

    if (!ALLOWED_TRANSFORM_OPERATIONS.includes(op)) {
      errors.push(`Transform node ${label} has an unsupported operation "${op}". Choose Multiply, Add or Uppercase.`);
    } else if ((op === 'add' || op === 'multiply') && !isFiniteNumberValue(config.operand)) {
      errors.push(`Transform node ${label} requires a valid numeric operand for "${op}".`);
    }
  } else if (node.type === NODE_TYPES.CONDITION) {
    const operator = config.operator === undefined ? '>' : config.operator;

    if (!ALLOWED_CONDITION_OPERATORS.includes(operator)) {
      errors.push(`Condition node ${label} has an unsupported operator "${operator}". Choose >, < or ==.`);
    }
    if (!isFiniteNumberValue(config.threshold)) {
      errors.push(`Condition node ${label} requires a valid numeric threshold.`);
    }
  }

  return errors;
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

  if (nodes.length === 0) {
    return { valid: false, errors: ['Canvas is empty. Please add nodes to create a workflow.'], warnings: [] };
  }

  // 1. Check for Start node
  const startNodes = nodes.filter(n => n.type === NODE_TYPES.START);
  if (startNodes.length === 0) {
    errors.push('Workflow must contain at least one "Start" node to mark execution beginning.');
  } else if (startNodes.length > 1) {
    warnings.push('Multiple "Start" nodes detected. FlowCanvas will execute starting from the first Start node.');
  }

  // 2. Validate node configurations and ports
  const nodeMap = new Map();
  for (const node of nodes) {
    if (!node.id) {
      errors.push('Encountered node without a unique ID.');
      continue;
    }
    nodeMap.set(node.id, node);

    const schema = NODE_SCHEMAS[node.type];
    if (!schema) {
      errors.push(`Node "${node.title || node.id}" has an unknown type: "${node.type}".`);
      continue;
    }

    // Config checks (node-level settings; graph-level checks are below)
    errors.push(...validateNodeConfig(node));
  }

  // 3. Validate edges
  for (const edge of edges) {
    if (!nodeMap.has(edge.sourceNodeId)) {
      errors.push(`Edge connects from non-existent node ID: "${edge.sourceNodeId}".`);
    }
    if (!nodeMap.has(edge.targetNodeId)) {
      errors.push(`Edge connects to non-existent node ID: "${edge.targetNodeId}".`);
    }
  }

  // 4. Check for disconnected required inputs
  for (const node of nodes) {
    const schema = NODE_SCHEMAS[node.type];
    if (!schema) continue;

    const requiredInputs = schema.inputs.filter(inp => !inp.optional);
    if (requiredInputs.length > 0) {
      const incomingEdges = edges.filter(e => e.targetNodeId === node.id);
      if (incomingEdges.length === 0) {
        errors.push(`Node "${node.title || node.id}" (${schema.name}) requires an input connection, but none is connected.`);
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
 * Executes a workflow graph deterministically.
 * 
 * @param {Object} workflow { nodes: Array, edges: Array }
 * @returns {Promise<Object>} Execution result object with logs, nodeResults, finalOutputs
 */
export async function executeWorkflow(workflow) {
  const validation = validateWorkflow(workflow);
  if (!validation.valid) {
    return {
      success: false,
      validationFailed: true,
      errors: validation.errors,
      logs: validation.errors.map((err, idx) => ({
        step: idx + 1,
        type: 'error',
        message: err
      })),
      nodeResults: {},
      finalOutputs: {}
    };
  }

  const startTime = Date.now();
  const { nodes, edges = [] } = workflow;
  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  // Find start node
  const startNode = nodes.find(n => n.type === NODE_TYPES.START);

  const logs = [];
  const nodeResults = {};
  const finalOutputs = {};
  let stepCounter = 1;

  // We track ready queue of nodes to execute
  // Each entry in queue: { nodeId: string, deliveredData: { [portId: string]: any } }
  const queue = [{ nodeId: startNode.id, deliveredData: {} }];
  const executedNodeIds = new Set();

  while (queue.length > 0) {
    const { nodeId, deliveredData } = queue.shift();
    const currentNode = nodeMap.get(nodeId);
    if (!currentNode) continue;

    // Execute node
    const result = executeNode(currentNode, deliveredData);

    const stepLog = {
      step: stepCounter++,
      nodeId: currentNode.id,
      nodeTitle: currentNode.title || currentNode.id,
      nodeType: currentNode.type,
      success: result.success,
      output: result.output,
      details: result.details || result.error,
      timestamp: new Date().toLocaleTimeString()
    };

    logs.push(stepLog);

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

    // Determine outgoing edges to follow
    // For Condition node: only follow edges matching activeBranch ('true' or 'false')
    const outgoingEdges = edges.filter(e => {
      if (e.sourceNodeId !== currentNode.id) return false;
      if (currentNode.type === NODE_TYPES.CONDITION) {
        return e.sourcePortId === result.activeBranch;
      }
      return true;
    });

    for (const edge of outgoingEdges) {
      const targetNode = nodeMap.get(edge.targetNodeId);
      if (!targetNode) continue;

      // Check if target is already in queue or if we should add it
      let queueItem = queue.find(item => item.nodeId === targetNode.id);
      if (!queueItem) {
        queueItem = { nodeId: targetNode.id, deliveredData: {} };
        queue.push(queueItem);
      }
      
      const targetPortId = edge.targetPortId || 'in';
      queueItem.deliveredData[targetPortId] = result.output;
    }
  }

  // Mark all unexecuted nodes as skipped
  for (const node of nodes) {
    if (!executedNodeIds.has(node.id)) {
      nodeResults[node.id] = {
        status: 'skipped',
        output: null,
        details: 'Not reached during execution (inactive branch or unconnected).'
      };
    }
  }

  const durationMs = Date.now() - startTime;

  return {
    success: true,
    logs,
    nodeResults,
    finalOutputs,
    durationMs
  };
}
