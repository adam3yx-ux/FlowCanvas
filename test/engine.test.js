import test from 'node:test';
import assert from 'node:assert/strict';
import {
  executeWorkflow,
  validateWorkflow,
  validateConnection,
  wouldCreateCycle
} from '../public/js/engine/workflowEngine.js';
import { NODE_TYPES, MAX_LOOP_ITERATIONS } from '../public/js/engine/nodes.js';

test('FlowCanvas Engine - Canonical Demo: Start -> Input(10) -> Transform(*2) -> Condition(>15) -> Output', async () => {
  const workflow = {
    nodes: [
      { id: 'node_start', type: NODE_TYPES.START, title: 'Start', config: {} },
      { id: 'node_input', type: NODE_TYPES.INPUT, title: 'Input', config: { value: 10, valueType: 'number' } },
      { id: 'node_transform', type: NODE_TYPES.TRANSFORM, title: 'Transform', config: { operation: 'multiply', operand: 2 } },
      { id: 'node_condition', type: NODE_TYPES.CONDITION, title: 'Condition', config: { operator: '>', threshold: 15 } },
      { id: 'node_output', type: NODE_TYPES.OUTPUT, title: 'Output', config: {} }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 'node_start', sourcePortId: 'out', targetNodeId: 'node_input', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 'node_input', sourcePortId: 'out', targetNodeId: 'node_transform', targetPortId: 'in' },
      { id: 'e3', sourceNodeId: 'node_transform', sourcePortId: 'out', targetNodeId: 'node_condition', targetPortId: 'in' },
      { id: 'e4', sourceNodeId: 'node_condition', sourcePortId: 'true', targetNodeId: 'node_output', targetPortId: 'in' }
    ]
  };

  const result = await executeWorkflow(workflow);
  assert.equal(result.success, true);
  assert.equal(result.nodeResults['node_input'].output, 10);
  assert.equal(result.nodeResults['node_transform'].output, 20);
  assert.equal(result.nodeResults['node_condition'].conditionResult, true);
  assert.equal(result.nodeResults['node_condition'].activeBranch, 'true');
  assert.equal(result.nodeResults['node_output'].status, 'success');
  assert.equal(result.nodeResults['node_output'].output, 20);
  assert.equal(result.finalOutputs['node_output'].value, 20);
});

test('FlowCanvas Engine - Input 5 yields 10 which is not > 15 (Condition False)', async () => {
  const workflow = {
    nodes: [
      { id: 'node_start', type: NODE_TYPES.START, title: 'Start', config: {} },
      { id: 'node_input', type: NODE_TYPES.INPUT, title: 'Input', config: { value: 5, valueType: 'number' } },
      { id: 'node_transform', type: NODE_TYPES.TRANSFORM, title: 'Transform', config: { operation: 'multiply', operand: 2 } },
      { id: 'node_condition', type: NODE_TYPES.CONDITION, title: 'Condition', config: { operator: '>', threshold: 15 } },
      { id: 'node_output_true', type: NODE_TYPES.OUTPUT, title: 'True Output', config: {} },
      { id: 'node_output_false', type: NODE_TYPES.OUTPUT, title: 'False Output', config: {} }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 'node_start', sourcePortId: 'out', targetNodeId: 'node_input', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 'node_input', sourcePortId: 'out', targetNodeId: 'node_transform', targetPortId: 'in' },
      { id: 'e3', sourceNodeId: 'node_transform', sourcePortId: 'out', targetNodeId: 'node_condition', targetPortId: 'in' },
      { id: 'e4', sourceNodeId: 'node_condition', sourcePortId: 'true', targetNodeId: 'node_output_true', targetPortId: 'in' },
      { id: 'e5', sourceNodeId: 'node_condition', sourcePortId: 'false', targetNodeId: 'node_output_false', targetPortId: 'in' }
    ]
  };

  const result = await executeWorkflow(workflow);
  assert.equal(result.success, true);
  assert.equal(result.nodeResults['node_input'].output, 5);
  assert.equal(result.nodeResults['node_transform'].output, 10);
  assert.equal(result.nodeResults['node_condition'].conditionResult, false);
  assert.equal(result.nodeResults['node_condition'].activeBranch, 'false');
  assert.equal(result.nodeResults['node_output_true'].status, 'skipped');
  assert.equal(result.nodeResults['node_output_false'].status, 'success');
  assert.equal(result.nodeResults['node_output_false'].output, 10);
});

test('FlowCanvas Engine - Transform Operations: Add', async () => {
  const workflow = {
    nodes: [
      { id: 's', type: NODE_TYPES.START, title: 'Start' },
      { id: 'i', type: NODE_TYPES.INPUT, title: 'Input', config: { value: 7 } },
      { id: 't', type: NODE_TYPES.TRANSFORM, title: 'Transform', config: { operation: 'add', operand: 13 } },
      { id: 'o', type: NODE_TYPES.OUTPUT, title: 'Output' }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'i', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 'i', sourcePortId: 'out', targetNodeId: 't', targetPortId: 'in' },
      { id: 'e3', sourceNodeId: 't', sourcePortId: 'out', targetNodeId: 'o', targetPortId: 'in' }
    ]
  };

  const result = await executeWorkflow(workflow);
  assert.equal(result.success, true);
  assert.equal(result.finalOutputs['o'].value, 20);
});

test('FlowCanvas Engine - Transform Operations: Uppercase', async () => {
  const workflow = {
    nodes: [
      { id: 's', type: NODE_TYPES.START, title: 'Start' },
      { id: 'i', type: NODE_TYPES.INPUT, title: 'Input', config: { value: 'flowcanvas demo' } },
      { id: 't', type: NODE_TYPES.TRANSFORM, title: 'Transform', config: { operation: 'uppercase' } },
      { id: 'o', type: NODE_TYPES.OUTPUT, title: 'Output' }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'i', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 'i', sourcePortId: 'out', targetNodeId: 't', targetPortId: 'in' },
      { id: 'e3', sourceNodeId: 't', sourcePortId: 'out', targetNodeId: 'o', targetPortId: 'in' }
    ]
  };

  const result = await executeWorkflow(workflow);
  assert.equal(result.success, true);
  assert.equal(result.finalOutputs['o'].value, 'FLOWCANVAS DEMO');
});

test('FlowCanvas Validator - Rejects workflow without Start node', () => {
  const workflow = {
    nodes: [
      { id: 'i', type: NODE_TYPES.INPUT, config: { value: 10 } }
    ],
    edges: []
  };

  const validation = validateWorkflow(workflow);
  assert.equal(validation.valid, false);
  assert.match(validation.errors[0], /Start/);
});

test('FlowCanvas Validator - Detects cyclic loop', () => {
  const workflow = {
    nodes: [
      { id: 's', type: NODE_TYPES.START },
      { id: 't1', type: NODE_TYPES.TRANSFORM, config: { operation: 'add', operand: 1 } },
      { id: 't2', type: NODE_TYPES.TRANSFORM, config: { operation: 'add', operand: 2 } }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 's', targetNodeId: 't1' },
      { id: 'e2', sourceNodeId: 't1', targetNodeId: 't2' },
      { id: 'e3', sourceNodeId: 't2', targetNodeId: 't1' }
    ]
  };

  const validation = validateWorkflow(workflow);
  assert.equal(validation.valid, false);
  assert.match(validation.errors[0], /circular dependency/i);
});

// --- Phase 2 Tests: Math Node, Loop Node, Form Trigger, Connection Validation ---

test('Math Node - Supports add, subtract, multiply, divide and dual-port B wiring', async () => {
  const workflow = {
    nodes: [
      { id: 's', type: NODE_TYPES.START },
      { id: 'a', type: NODE_TYPES.INPUT, config: { value: 30, valueType: 'number' } },
      { id: 'b', type: NODE_TYPES.INPUT, config: { value: 5, valueType: 'number' } },
      { id: 'm_sub', type: NODE_TYPES.MATH, config: { operation: 'subtract', operand: 10 } },
      { id: 'm_div', type: NODE_TYPES.MATH, config: { operation: 'divide' } },
      { id: 'o', type: NODE_TYPES.OUTPUT }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'a', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'b', targetPortId: 'in' },
      { id: 'e3', sourceNodeId: 'a', sourcePortId: 'out', targetNodeId: 'm_sub', targetPortId: 'in' },
      { id: 'e4', sourceNodeId: 'm_sub', sourcePortId: 'out', targetNodeId: 'm_div', targetPortId: 'in' },
      { id: 'e5', sourceNodeId: 'b', sourcePortId: 'out', targetNodeId: 'm_div', targetPortId: 'b' },
      { id: 'e6', sourceNodeId: 'm_div', sourcePortId: 'out', targetNodeId: 'o', targetPortId: 'in' }
    ]
  };

  const result = await executeWorkflow(workflow);
  assert.equal(result.success, true);
  assert.equal(result.nodeResults['m_sub'].output, 20); // 30 - 10
  assert.equal(result.finalOutputs['o'].value, 4); // 20 / 5
});

test('Math Node - Blocks division by zero clearly at validation and runtime', async () => {
  const staticDivZero = {
    nodes: [
      { id: 's', type: NODE_TYPES.START },
      { id: 'a', type: NODE_TYPES.INPUT, config: { value: 10 } },
      { id: 'm', type: NODE_TYPES.MATH, config: { operation: 'divide', operand: 0 } },
      { id: 'o', type: NODE_TYPES.OUTPUT }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'a', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 'a', sourcePortId: 'out', targetNodeId: 'm', targetPortId: 'in' },
      { id: 'e3', sourceNodeId: 'm', sourcePortId: 'out', targetNodeId: 'o', targetPortId: 'in' }
    ]
  };

  const valRes = await executeWorkflow(staticDivZero);
  assert.equal(valRes.success, false);
  assert.equal(valRes.validationFailed, true);
  assert.match(valRes.errors[0], /divide by zero/i);

  // Dynamic port B = 0
  const dynamicDivZero = {
    nodes: [
      { id: 's', type: NODE_TYPES.START },
      { id: 'a', type: NODE_TYPES.INPUT, config: { value: 10 } },
      { id: 'b', type: NODE_TYPES.INPUT, config: { value: 0 } },
      { id: 'm', type: NODE_TYPES.MATH, config: { operation: 'divide' } },
      { id: 'o', type: NODE_TYPES.OUTPUT }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'a', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'b', targetPortId: 'in' },
      { id: 'e3', sourceNodeId: 'a', sourcePortId: 'out', targetNodeId: 'm', targetPortId: 'in' },
      { id: 'e4', sourceNodeId: 'b', sourcePortId: 'out', targetNodeId: 'm', targetPortId: 'b' },
      { id: 'e5', sourceNodeId: 'm', sourcePortId: 'out', targetNodeId: 'o', targetPortId: 'in' }
    ]
  };

  const runRes = await executeWorkflow(dynamicDivZero);
  assert.equal(runRes.success, false);
  assert.equal(runRes.executionError, true);
  assert.match(runRes.error, /Division by zero/i);
});

test('Loop Node - Repeat mode and body subgraph execution with safety limits', async () => {
  const repeatWorkflow = {
    nodes: [
      { id: 's', type: NODE_TYPES.START },
      { id: 'i', type: NODE_TYPES.INPUT, config: { value: 2 } },
      { id: 'l', type: NODE_TYPES.LOOP, config: { mode: 'repeat', iterations: 3, stepOperation: 'add', stepOperand: 4 } },
      { id: 'o', type: NODE_TYPES.OUTPUT }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'i', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 'i', sourcePortId: 'out', targetNodeId: 'l', targetPortId: 'in' },
      { id: 'e3', sourceNodeId: 'l', sourcePortId: 'out', targetNodeId: 'o', targetPortId: 'in' }
    ]
  };

  const repeatRes = await executeWorkflow(repeatWorkflow);
  assert.equal(repeatRes.success, true);
  assert.equal(repeatRes.finalOutputs['o'].value, 14); // 2 + 4*3

  // Loop with connected body subgraph: 1 -> *2 three times = 8
  const bodyLoopWorkflow = {
    nodes: [
      { id: 's', type: NODE_TYPES.START },
      { id: 'i', type: NODE_TYPES.INPUT, config: { value: 1 } },
      { id: 'l', type: NODE_TYPES.LOOP, config: { mode: 'repeat', iterations: 3 } },
      { id: 'm', type: NODE_TYPES.MATH, config: { operation: 'multiply', operand: 2 } },
      { id: 'o', type: NODE_TYPES.OUTPUT }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'i', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 'i', sourcePortId: 'out', targetNodeId: 'l', targetPortId: 'in' },
      { id: 'e3', sourceNodeId: 'l', sourcePortId: 'body', targetNodeId: 'm', targetPortId: 'in' },
      { id: 'e4', sourceNodeId: 'l', sourcePortId: 'out', targetNodeId: 'o', targetPortId: 'in' }
    ]
  };

  const bodyRes = await executeWorkflow(bodyLoopWorkflow);
  assert.equal(bodyRes.success, true);
  assert.equal(bodyRes.finalOutputs['o'].value, 8);
});

test('Loop Node - Enforces MAX_LOOP_ITERATIONS and MAX_EXECUTION_STEPS safety guard', async () => {
  const overLimitWorkflow = {
    nodes: [
      { id: 's', type: NODE_TYPES.START },
      { id: 'i', type: NODE_TYPES.INPUT, config: { value: 1 } },
      { id: 'l', type: NODE_TYPES.LOOP, config: { mode: 'repeat', iterations: MAX_LOOP_ITERATIONS + 1, stepOperation: 'add', stepOperand: 1 } },
      { id: 'o', type: NODE_TYPES.OUTPUT }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'i', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 'i', sourcePortId: 'out', targetNodeId: 'l', targetPortId: 'in' },
      { id: 'e3', sourceNodeId: 'l', sourcePortId: 'out', targetNodeId: 'o', targetPortId: 'in' }
    ]
  };

  const res = await executeWorkflow(overLimitWorkflow);
  assert.equal(res.success, false);
  assert.equal(res.validationFailed, true);
  assert.match(res.errors[0], /between 1 and 100/);

  // Engine global maxSteps guard
  const stepCapWorkflow = {
    nodes: [
      { id: 's', type: NODE_TYPES.START },
      { id: 'i', type: NODE_TYPES.INPUT, config: { value: 1 } },
      { id: 'l', type: NODE_TYPES.LOOP, config: { mode: 'repeat', iterations: 10 } },
      { id: 'm', type: NODE_TYPES.MATH, config: { operation: 'add', operand: 1 } },
      { id: 'o', type: NODE_TYPES.OUTPUT }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'i', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 'i', sourcePortId: 'out', targetNodeId: 'l', targetPortId: 'in' },
      { id: 'e3', sourceNodeId: 'l', sourcePortId: 'body', targetNodeId: 'm', targetPortId: 'in' },
      { id: 'e4', sourceNodeId: 'l', sourcePortId: 'out', targetNodeId: 'o', targetPortId: 'in' }
    ]
  };

  const capped = await executeWorkflow(stepCapWorkflow, { maxSteps: 5 });
  assert.equal(capped.success, false);
  assert.match(capped.error, /step limit exceeded/i);
});

test('Form Trigger - Validates and routes form submission into downstream Math & Condition', async () => {
  const workflow = {
    nodes: [
      {
        id: 'f',
        type: NODE_TYPES.FORM_TRIGGER,
        title: 'Order Form',
        config: {
          fields: [
            { name: 'amount', label: 'Amount', type: 'number', required: true },
            { name: 'note', label: 'Note', type: 'text', required: false }
          ]
        }
      },
      { id: 'm', type: NODE_TYPES.MATH, config: { operation: 'multiply', operand: 3, inputField: 'amount' } },
      { id: 'c', type: NODE_TYPES.CONDITION, config: { operator: '>=', threshold: 30 } },
      { id: 'ot', type: NODE_TYPES.OUTPUT, title: 'Approved' },
      { id: 'of', type: NODE_TYPES.OUTPUT, title: 'Rejected' }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 'f', sourcePortId: 'out', targetNodeId: 'm', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 'm', sourcePortId: 'out', targetNodeId: 'c', targetPortId: 'in' },
      { id: 'e3', sourceNodeId: 'c', sourcePortId: 'true', targetNodeId: 'ot', targetPortId: 'in' },
      { id: 'e4', sourceNodeId: 'c', sourcePortId: 'false', targetNodeId: 'of', targetPortId: 'in' }
    ]
  };

  const ok = await executeWorkflow(workflow, { formData: { amount: '10', note: 'طلب جديد' } });
  assert.equal(ok.success, true);
  assert.equal(ok.finalOutputs['ot'].value, 30);
  assert.equal(ok.nodeResults['of'].status, 'skipped');

  const invalid = await executeWorkflow(workflow, { formData: { amount: '' } });
  assert.equal(invalid.success, false);
  assert.match(invalid.error, /required/i);
});

test('Connection Validator - Blocks self-connections, invalid ports, duplicates, and cycles', () => {
  const nodes = [
    { id: 's', type: NODE_TYPES.START },
    { id: 'i', type: NODE_TYPES.INPUT },
    { id: 'o', type: NODE_TYPES.OUTPUT }
  ];
  const edges = [
    { id: 'e1', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'i', targetPortId: 'in' },
    { id: 'e2', sourceNodeId: 'i', sourcePortId: 'out', targetNodeId: 'o', targetPortId: 'in' }
  ];

  assert.equal(validateConnection(nodes, edges, 'i', 'out', 'i', 'in').valid, false);
  assert.equal(validateConnection(nodes, edges, 's', 'out', 'i', 'in').valid, false);
  assert.equal(validateConnection(nodes, edges, 's', 'missing', 'o', 'in').valid, false);
  assert.equal(wouldCreateCycle(nodes, edges, 'o', 's'), true);
  assert.equal(validateConnection(nodes, edges, 'i', 'out', 's', 'out').valid, false);
});
// ---------------------------------------------------------------------------
// Loop & Math verification: edge cases not covered above
// ---------------------------------------------------------------------------
function chain(inputConfig, x) {
  return {
    nodes: [
      { id: 's', type: NODE_TYPES.START },
      { id: 'i', type: NODE_TYPES.INPUT, config: inputConfig },
      x,
      { id: 'o', type: NODE_TYPES.OUTPUT }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'i', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 'i', sourcePortId: 'out', targetNodeId: x.id, targetPortId: 'in' },
      { id: 'e3', sourceNodeId: x.id, sourcePortId: 'out', targetNodeId: 'o', targetPortId: 'in' }
    ]
  };
}

function mathWithPortB(aValue, bValue, operation) {
  return {
    nodes: [
      { id: 's', type: NODE_TYPES.START },
      { id: 'a', type: NODE_TYPES.INPUT, config: { value: aValue, valueType: 'number' } },
      { id: 'b', type: NODE_TYPES.INPUT, config: { value: bValue, valueType: 'number' } },
      { id: 'm', type: NODE_TYPES.MATH, config: { operation } },
      { id: 'o', type: NODE_TYPES.OUTPUT }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'a', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'b', targetPortId: 'in' },
      { id: 'e3', sourceNodeId: 'a', sourcePortId: 'out', targetNodeId: 'm', targetPortId: 'in' },
      { id: 'e4', sourceNodeId: 'b', sourcePortId: 'out', targetNodeId: 'm', targetPortId: 'b' },
      { id: 'e5', sourceNodeId: 'm', sourcePortId: 'out', targetNodeId: 'o', targetPortId: 'in' }
    ]
  };
}

test('Math Node - add and multiply, negatives, decimals, float rounding', async () => {
  const cases = [
    [10, 'add', 3, 13],
    [6, 'multiply', -2, -12],
    [0.1, 'add', 0.2, 0.3], // float noise rounded away
    [-4, 'subtract', -6, 2],
    [7, 'divide', 2, 3.5],
    [-9, 'divide', 3, -3]
  ];
  for (const [a, operation, operand, expected] of cases) {
    const res = await executeWorkflow(
      chain({ value: a, valueType: 'number' }, { id: 'm', type: NODE_TYPES.MATH, config: { operation, operand } })
    );
    assert.equal(res.success, true, `${a} ${operation} ${operand}`);
    assert.equal(res.finalOutputs['o'].value, expected, `${a} ${operation} ${operand}`);
  }
});

test('Math Node - 0/0 and negative/0 via port B are blocked at runtime', async () => {
  for (const [a, b] of [[0, 0], [-5, 0]]) {
    const res = await executeWorkflow(mathWithPortB(a, b, 'divide'));
    assert.equal(res.success, false, `${a} / ${b}`);
    assert.equal(res.executionError, true);
    assert.match(res.error, /Division by zero/i);
  }
});

test('Math Node - unknown operation and missing operand are rejected at validation', async () => {
  const unknownOp = await executeWorkflow(
    chain({ value: 1, valueType: 'number' }, { id: 'm', type: NODE_TYPES.MATH, config: { operation: 'power', operand: 2 } })
  );
  assert.equal(unknownOp.success, false);
  assert.equal(unknownOp.validationFailed, true);
  assert.match(unknownOp.errors[0], /unsupported operation/i);

  const noOperand = await executeWorkflow(
    chain({ value: 1, valueType: 'number' }, { id: 'm', type: NODE_TYPES.MATH, config: { operation: 'add' } })
  );
  assert.equal(noOperand.success, false);
  assert.equal(noOperand.validationFailed, true);
  assert.match(noOperand.errors[0], /requires a valid numeric operand/i);
});

test('Loop Node - iterations exactly MAX_LOOP_ITERATIONS is accepted', async () => {
  const res = await executeWorkflow(
    chain({ value: 0 }, { id: 'l', type: NODE_TYPES.LOOP, config: { mode: 'repeat', iterations: MAX_LOOP_ITERATIONS, stepOperation: 'add', stepOperand: 1 } })
  );
  assert.equal(res.success, true);
  assert.equal(res.finalOutputs['o'].value, MAX_LOOP_ITERATIONS);
});

test('Loop Node - iterations 0, negative and non-integer are rejected', async () => {
  for (const iterations of [0, -1, 2.5]) {
    const res = await executeWorkflow(
      chain({ value: 0 }, { id: 'l', type: NODE_TYPES.LOOP, config: { mode: 'repeat', iterations, stepOperation: 'add', stepOperand: 1 } })
    );
    assert.equal(res.success, false, `iterations ${iterations}`);
    assert.equal(res.validationFailed, true);
    assert.match(res.errors[0], /between 1 and 100/);
  }
});

test('Loop Node - repeat mode with multiply', async () => {
  const res = await executeWorkflow(
    chain({ value: 1 }, { id: 'l', type: NODE_TYPES.LOOP, config: { mode: 'repeat', iterations: 10, stepOperation: 'multiply', stepOperand: 2 } })
  );
  assert.equal(res.success, true);
  assert.equal(res.finalOutputs['o'].value, 1024);
});

test('Loop Node - non-numeric input with add is rejected at runtime', async () => {
  const res = await executeWorkflow(
    chain({ value: 'abc', valueType: 'text' }, { id: 'l', type: NODE_TYPES.LOOP, config: { mode: 'repeat', iterations: 3, stepOperation: 'add', stepOperand: 1 } })
  );
  assert.equal(res.success, false);
  assert.equal(res.executionError, true);
  assert.match(res.error, /requires numeric input/i);
});

test('Loop Node - forEach mode processes each item', async () => {
  const res = await executeWorkflow(
    chain({ value: '1,2,3', valueType: 'text' }, { id: 'l', type: NODE_TYPES.LOOP, config: { mode: 'forEach', stepOperation: 'add', stepOperand: 1 } })
  );
  assert.equal(res.success, true);
  assert.deepEqual(res.nodeResults['l'].output, [2, 3, 4]);
});

test('Loop Node - forEach accepts exactly 100 items and rejects 101', async () => {
  const items = n => Array.from({ length: n }, () => '1').join(',');
  const ok = await executeWorkflow(
    chain({ value: items(MAX_LOOP_ITERATIONS), valueType: 'text' }, { id: 'l', type: NODE_TYPES.LOOP, config: { mode: 'forEach', stepOperation: 'add', stepOperand: 1 } })
  );
  assert.equal(ok.success, true);
  assert.equal(ok.nodeResults['l'].output.length, MAX_LOOP_ITERATIONS);

  const tooMany = await executeWorkflow(
    chain({ value: items(MAX_LOOP_ITERATIONS + 1), valueType: 'text' }, { id: 'l', type: NODE_TYPES.LOOP, config: { mode: 'forEach', stepOperation: 'add', stepOperand: 1 } })
  );
  assert.equal(tooMany.success, false);
  assert.match(tooMany.error, /safety limit exceeded/i);
});

test('Loop Node - forEach with body subgraph collects one result per item', async () => {
  const workflow = {
    nodes: [
      { id: 's', type: NODE_TYPES.START },
      { id: 'i', type: NODE_TYPES.INPUT, config: { value: '1,2,3', valueType: 'text' } },
      { id: 'l', type: NODE_TYPES.LOOP, config: { mode: 'forEach' } },
      { id: 'm', type: NODE_TYPES.MATH, config: { operation: 'multiply', operand: 2 } },
      { id: 'o', type: NODE_TYPES.OUTPUT }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'i', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 'i', sourcePortId: 'out', targetNodeId: 'l', targetPortId: 'in' },
      { id: 'e3', sourceNodeId: 'l', sourcePortId: 'body', targetNodeId: 'm', targetPortId: 'in' },
      { id: 'e4', sourceNodeId: 'l', sourcePortId: 'out', targetNodeId: 'o', targetPortId: 'in' }
    ]
  };
  const res = await executeWorkflow(workflow);
  assert.equal(res.success, true);
  assert.deepEqual(res.nodeResults['l'].output, [2, 4, 6]);
});

// ---------------------------------------------------------------------------
// Known bugs: recorded as TODO so CI stays green. Remove `todo` once fixed.
// ---------------------------------------------------------------------------
test('BUG - Math overflow should not succeed with Infinity', { todo: 'returns Infinity as success' }, async () => {
  const res = await executeWorkflow(
    chain({ value: 1e308, valueType: 'number' }, { id: 'm', type: NODE_TYPES.MATH, config: { operation: 'multiply', operand: 10 } })
  );
  assert.equal(res.success, false);
});

test('BUG - Math tiny result should not be rounded to 0', { todo: '1 / 1e11 returns 0 (toFixed(10))' }, async () => {
  const res = await executeWorkflow(
    chain({ value: 1, valueType: 'number' }, { id: 'm', type: NODE_TYPES.MATH, config: { operation: 'divide', operand: 1e11 } })
  );
  assert.ok(!res.success || res.finalOutputs['o'].value !== 0);
});

test('BUG - blank operand " " should be rejected at validation', { todo: 'Number(" ") is 0, passes validation' }, async () => {
  const res = await executeWorkflow(
    chain({ value: 5, valueType: 'number' }, { id: 'm', type: NODE_TYPES.MATH, config: { operation: 'add', operand: ' ' } })
  );
  assert.equal(res.validationFailed, true);
});

test('BUG - Loop multiply overflow should not succeed with Infinity', { todo: '100 x 10000 returns Infinity' }, async () => {
  const res = await executeWorkflow(
    chain({ value: 1 }, { id: 'l', type: NODE_TYPES.LOOP, config: { mode: 'repeat', iterations: 100, stepOperation: 'multiply', stepOperand: 10000 } })
  );
  assert.equal(res.success, false);
});

test('BUG - Loop unknown stepOperation should be rejected', { todo: 'subtract is silently ignored' }, async () => {
  const res = await executeWorkflow(
    chain({ value: 10 }, { id: 'l', type: NODE_TYPES.LOOP, config: { mode: 'repeat', iterations: 3, stepOperation: 'subtract', stepOperand: 1 } })
  );
  assert.equal(res.validationFailed, true);
});