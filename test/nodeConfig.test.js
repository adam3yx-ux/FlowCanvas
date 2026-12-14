import test from 'node:test';
import assert from 'node:assert/strict';
import { executeWorkflow, validateWorkflow, validateNodeConfig } from '../public/js/engine/workflowEngine.js';
import { NODE_TYPES, NODE_SCHEMAS } from '../public/js/engine/nodes.js';
import { NodeInspector } from '../public/js/ui/inspector.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const input = (config, title = 'In') => ({ id: 'i', type: NODE_TYPES.INPUT, title, config });
const transform = (config, title = 'Tr') => ({ id: 't', type: NODE_TYPES.TRANSFORM, title, config });
const condition = (config, title = 'Cond') => ({ id: 'c', type: NODE_TYPES.CONDITION, title, config });

/** Start -> Input -> Transform -> Condition -> Output (true branch) */
function buildWorkflow({ inputCfg, transformCfg, conditionCfg }) {
  return {
    nodes: [
      { id: 's', type: NODE_TYPES.START, title: 'Start', config: {} },
      input(inputCfg),
      transform(transformCfg),
      condition(conditionCfg),
      { id: 'o', type: NODE_TYPES.OUTPUT, title: 'Output', config: {} }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'i', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 'i', sourcePortId: 'out', targetNodeId: 't', targetPortId: 'in' },
      { id: 'e3', sourceNodeId: 't', sourcePortId: 'out', targetNodeId: 'c', targetPortId: 'in' },
      { id: 'e4', sourceNodeId: 'c', sourcePortId: 'true', targetNodeId: 'o', targetPortId: 'in' }
    ]
  };
}

const validCfg = {
  inputCfg: { value: 10, valueType: 'number' },
  transformCfg: { operation: 'multiply', operand: 2 },
  conditionCfg: { operator: '>', threshold: 15 }
};

// ---------------------------------------------------------------------------
// validateNodeConfig - valid configurations keep working
// ---------------------------------------------------------------------------

test('Node config - default config of every node type is valid', () => {
  for (const type of Object.values(NODE_TYPES)) {
    const node = { id: 'n', type, title: 'Node', config: { ...NODE_SCHEMAS[type].defaultConfig } };
    assert.deepEqual(validateNodeConfig(node), [], `default config of "${type}" should be valid`);
  }
});

test('Node config - valid edge values are accepted (0, negative, decimal, numeric text, text input)', () => {
  const validNodes = [
    input({ value: 0, valueType: 'number' }),
    input({ value: -3.5, valueType: 'number' }),
    input({ value: '42', valueType: 'number' }),
    input({ value: 'hello', valueType: 'text' }),
    input({ value: 7 }), // valueType is optional
    transform({ operation: 'add', operand: 0 }),
    transform({ operation: 'multiply', operand: -1.5 }),
    transform({ operation: 'multiply', operand: '3' }),
    transform({ operation: 'uppercase' }), // no operand needed
    transform({ operand: 2 }), // operation defaults to multiply
    condition({ operator: '<', threshold: 0 }),
    condition({ operator: '==', threshold: -4 }),
    condition({ threshold: 15 }) // operator defaults to ">"
  ];

  for (const node of validNodes) {
    assert.deepEqual(validateNodeConfig(node), [], `should be valid: ${JSON.stringify(node.config)}`);
  }
});

test('Node config - Start and Output nodes need no configuration', () => {
  assert.deepEqual(validateNodeConfig({ id: 's', type: NODE_TYPES.START }), []);
  assert.deepEqual(validateNodeConfig({ id: 'o', type: NODE_TYPES.OUTPUT, config: {} }), []);
});

// ---------------------------------------------------------------------------
// validateNodeConfig - missing and malformed configurations are rejected
// ---------------------------------------------------------------------------

const invalidCases = [
  // [description, node, expected message pattern]
  ['Input: no config at all', input(undefined), /no value configured/],
  ['Input: empty string value', input({ value: '', valueType: 'number' }), /no value configured/],
  ['Input: blank (spaces) value', input({ value: '   ', valueType: 'text' }), /no value configured/],
  ['Input: null value', input({ value: null }), /no value configured/],
  ['Input: undefined value', input({ valueType: 'number' }), /no value configured/],
  ['Input: text typed as Number', input({ value: 'abc', valueType: 'number' }), /is set to Number, but "abc" is not a valid number/],
  ['Input: NaN value', input({ value: NaN, valueType: 'number' }), /not a valid number/],
  ['Input: Infinity value', input({ value: Infinity }), /not a valid number/],
  ['Input: boolean value', input({ value: true }), /unsupported value/],
  ['Input: object value', input({ value: { a: 1 } }), /unsupported value/],
  ['Input: unknown data type', input({ value: 1, valueType: 'boolean' }), /unsupported data type "boolean"/],
  ['Input: config is not an object', input('oops'), /invalid configuration/],
  ['Input: config is null', input(null), /invalid configuration/],

  ['Transform: empty operand', transform({ operation: 'multiply', operand: '' }), /valid numeric operand for "multiply"/],
  ['Transform: null operand', transform({ operation: 'add', operand: null }), /valid numeric operand for "add"/],
  ['Transform: missing operand', transform({ operation: 'multiply' }), /valid numeric operand/],
  ['Transform: text operand', transform({ operation: 'add', operand: 'abc' }), /valid numeric operand for "add"/],
  ['Transform: boolean operand', transform({ operation: 'multiply', operand: true }), /valid numeric operand/],
  ['Transform: NaN operand', transform({ operation: 'multiply', operand: NaN }), /valid numeric operand/],
  ['Transform: Infinity operand', transform({ operation: 'multiply', operand: Infinity }), /valid numeric operand/],
  ['Transform: unknown operation', transform({ operation: 'divide', operand: 2 }), /unsupported operation "divide"/],
  ['Transform: empty operation', transform({ operation: '', operand: 2 }), /unsupported operation/],
  ['Transform: no config at all', transform(undefined), /valid numeric operand/],

  ['Condition: empty threshold', condition({ operator: '>', threshold: '' }), /valid numeric threshold/],
  ['Condition: null threshold', condition({ operator: '>', threshold: null }), /valid numeric threshold/],
  ['Condition: missing threshold', condition({ operator: '>' }), /valid numeric threshold/],
  ['Condition: text threshold', condition({ operator: '>', threshold: 'high' }), /valid numeric threshold/],
  ['Condition: unknown operator', condition({ operator: '>=', threshold: 15 }), /unsupported operator ">="/],
  ['Condition: empty operator', condition({ operator: '', threshold: 15 }), /unsupported operator/]
];

for (const [description, node, pattern] of invalidCases) {
  test(`Node config - rejects: ${description}`, () => {
    const errors = validateNodeConfig(node);
    assert.ok(errors.length > 0, 'expected at least one error');
    assert.match(errors.join(' | '), pattern);
  });
}

test('Node config - error messages name the node so the user can find it', () => {
  const [message] = validateNodeConfig(transform({ operation: 'multiply', operand: '' }, 'Double it'));
  assert.match(message, /"Double it"/);
});

// ---------------------------------------------------------------------------
// Engine integration - invalid config is rejected BEFORE execution
// ---------------------------------------------------------------------------

test('Engine - valid configuration still validates and runs (canonical demo)', async () => {
  const workflow = buildWorkflow(validCfg);
  assert.equal(validateWorkflow(workflow).valid, true);

  const result = await executeWorkflow(workflow);
  assert.equal(result.success, true);
  assert.equal(result.finalOutputs['o'].value, 20);
});

test('Engine - empty Operand is rejected before execution instead of silently becoming 0', async () => {
  const workflow = buildWorkflow({ ...validCfg, transformCfg: { operation: 'multiply', operand: '' } });

  const validation = validateWorkflow(workflow);
  assert.equal(validation.valid, false);
  assert.match(validation.errors[0], /Transform node "Tr" requires a valid numeric operand/);

  const result = await executeWorkflow(workflow);
  assert.equal(result.success, false);
  assert.equal(result.validationFailed, true);
  assert.deepEqual(result.nodeResults, {}, 'no node may run when validation fails');
  assert.deepEqual(result.finalOutputs, {});
});

test('Engine - JSON round trip of a cleared field (undefined is dropped) is rejected', async () => {
  const workflow = buildWorkflow({ ...validCfg, conditionCfg: { operator: '>', threshold: undefined } });
  const restored = JSON.parse(JSON.stringify(workflow)); // what the canvas passes to the engine

  const result = await executeWorkflow(restored);
  assert.equal(result.success, false);
  assert.equal(result.validationFailed, true);
  assert.match(result.errors[0], /Condition node "Cond" requires a valid numeric threshold/);
});

test('Engine - unsupported operation and operator are rejected before execution', async () => {
  const badOperation = await executeWorkflow(buildWorkflow({ ...validCfg, transformCfg: { operation: 'divide', operand: 2 } }));
  assert.equal(badOperation.validationFailed, true);
  assert.match(badOperation.errors[0], /unsupported operation "divide"/);

  const badOperator = await executeWorkflow(buildWorkflow({ ...validCfg, conditionCfg: { operator: '>=', threshold: 15 } }));
  assert.equal(badOperator.validationFailed, true);
  assert.match(badOperator.errors[0], /unsupported operator ">="/);
});

test('Engine - Input typed as Number with non-numeric text is rejected at the Input node', async () => {
  const result = await executeWorkflow(buildWorkflow({ ...validCfg, inputCfg: { value: 'abc', valueType: 'number' } }));
  assert.equal(result.validationFailed, true);
  assert.match(result.errors[0], /Input node "In" is set to Number, but "abc" is not a valid number/);
});

test('Engine - every invalid node is reported, not only the first one', () => {
  const workflow = buildWorkflow({
    inputCfg: { value: '', valueType: 'number' },
    transformCfg: { operation: 'divide', operand: 2 },
    conditionCfg: { operator: '>', threshold: '' }
  });

  const { valid, errors } = validateWorkflow(workflow);
  assert.equal(valid, false);
  assert.equal(errors.length, 3);
});

// ---------------------------------------------------------------------------
// Inspector - form rendering (no DOM library needed: render returns an HTML string)
// ---------------------------------------------------------------------------

function makeInspector() {
  return new NodeInspector({ innerHTML: '' }, () => {}, () => {});
}

test('Inspector - parseNumberField keeps empty as undefined and never as 0', () => {
  const inspector = makeInspector();
  assert.equal(inspector.parseNumberField(''), undefined);
  assert.equal(inspector.parseNumberField('   '), undefined);
  assert.equal(inspector.parseNumberField('0'), 0);
  assert.equal(inspector.parseNumberField('-2.5'), -2.5);
  assert.equal(inspector.parseNumberField('7'), 7);
});

test('Inspector - valid Transform settings render without an error state', () => {
  const html = makeInspector().renderTypeSpecificForm(transform({ operation: 'multiply', operand: 3 }));
  assert.match(html, /value="3"/);
  assert.doesNotMatch(html, /is-invalid/);
  assert.doesNotMatch(html, /field-error visible/);
  assert.match(html, /aria-invalid="false"/);
});

test('Inspector - cleared Operand renders an empty field with a visible Required hint', () => {
  const html = makeInspector().renderTypeSpecificForm(transform({ operation: 'multiply', operand: undefined }));
  assert.match(html, /value=""/);
  assert.match(html, /is-invalid/);
  assert.match(html, /field-error visible/);
  assert.match(html, /aria-invalid="true"/);
});

test('Inspector - cleared Threshold renders an empty field with a visible Required hint', () => {
  const html = makeInspector().renderTypeSpecificForm(condition({ operator: '>', threshold: undefined }));
  assert.match(html, /value=""/);
  assert.match(html, /field-error visible/);
});

test('Inspector - untouched defaults still show the default values', () => {
  const inspector = makeInspector();
  assert.match(inspector.renderTypeSpecificForm(transform({ operation: 'multiply' })), /value="2"/);
  assert.match(inspector.renderTypeSpecificForm(condition({ operator: '>' })), /value="15"/);
});

test('Inspector - 0 is a valid value and is shown as 0 (not treated as empty)', () => {
  const inspector = makeInspector();
  const operandHtml = inspector.renderTypeSpecificForm(transform({ operation: 'add', operand: 0 }));
  assert.match(operandHtml, /value="0"/);
  assert.doesNotMatch(operandHtml, /is-invalid/);

  const thresholdHtml = inspector.renderTypeSpecificForm(condition({ operator: '<', threshold: 0 }));
  assert.match(thresholdHtml, /value="0"/);
  assert.doesNotMatch(thresholdHtml, /is-invalid/);
});

test('Inspector - empty Input value renders a Required hint; valid and text values do not', () => {
  const inspector = makeInspector();
  assert.match(inspector.renderTypeSpecificForm(input({ value: '', valueType: 'number' })), /field-error visible/);
  assert.match(inspector.renderTypeSpecificForm(input({ value: 'abc', valueType: 'number' })), /field-error visible/);
  assert.doesNotMatch(inspector.renderTypeSpecificForm(input({ value: 10, valueType: 'number' })), /field-error visible/);
  assert.doesNotMatch(inspector.renderTypeSpecificForm(input({ value: 'hello', valueType: 'text' })), /field-error visible/);
});

test('Inspector - Input value is HTML-escaped inside the form', () => {
  const html = makeInspector().renderTypeSpecificForm(input({ value: '"><script>alert(1)</script>', valueType: 'text' }));
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
});

test('Inspector - Uppercase operation hides the Operand field', () => {
  const html = makeInspector().renderTypeSpecificForm(transform({ operation: 'uppercase' }));
  assert.match(html, /id="operand-group" style="display:none;"/);
});
