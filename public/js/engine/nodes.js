/**
 * FlowCanvas - Node Definitions & Execution Logic
 *
 * Supports 8 modular node types:
 * 1. Start: Workflow entry point
 * 2. Input: Provides a constant or configurable input value
 * 3. Form Trigger: Exposes configurable form fields and validates submissions
 * 4. Transform: Predefined operations (add, multiply, uppercase, lowercase, trim)
 * 5. Math: Arithmetic operations (add, subtract, multiply, divide) with safety checks
 * 6. Condition: Branching logic (>, <, ==, !=, >=, <=) with True and False output ports
 * 7. Loop: Bounded iteration with strict MAX_LOOP_ITERATIONS safety limit
 * 8. Output: Captures and displays the final value
 */

export const MAX_LOOP_ITERATIONS = 100;

export const NODE_TYPES = {
  START: 'start',
  INPUT: 'input',
  FORM_TRIGGER: 'form_trigger',
  TRANSFORM: 'transform',
  MATH: 'math',
  CONDITION: 'condition',
  LOOP: 'loop',
  OUTPUT: 'output'
};

export const NODE_SCHEMAS = {
  [NODE_TYPES.START]: {
    type: NODE_TYPES.START,
    name: 'Start',
    category: 'Trigger',
    description: 'Marks the beginning of the workflow execution.',
    badgeColor: '#10b981',
    inputs: [],
    outputs: [
      { id: 'out', label: 'Trigger' }
    ],
    defaultConfig: {}
  },

  [NODE_TYPES.INPUT]: {
    type: NODE_TYPES.INPUT,
    name: 'Input',
    category: 'Data',
    description: 'Provides a configurable initial value (number or text).',
    badgeColor: '#0ea5e9',
    inputs: [
      { id: 'in', label: 'Flow (Optional)', optional: true }
    ],
    outputs: [
      { id: 'out', label: 'Value' }
    ],
    defaultConfig: {
      value: 10,
      valueType: 'number'
    }
  },

  [NODE_TYPES.FORM_TRIGGER]: {
    type: NODE_TYPES.FORM_TRIGGER,
    name: 'Form Trigger',
    category: 'Trigger',
    description: 'Collects and validates structured user form submissions.',
    badgeColor: '#06b6d4',
    inputs: [
      { id: 'in', label: 'Flow (Optional)', optional: true }
    ],
    outputs: [
      { id: 'out', label: 'Form Data' }
    ],
    defaultConfig: {
      formTitle: 'Workflow Submission Form',
      fields: [
        {
          name: 'amount',
          label: 'Amount',
          type: 'number',
          required: true,
          defaultValue: 10
        }
      ]
    }
  },

  [NODE_TYPES.TRANSFORM]: {
    type: NODE_TYPES.TRANSFORM,
    name: 'Transform',
    category: 'Process',
    description: 'Transforms data with add, multiply, or text formatting.',
    badgeColor: '#8b5cf6',
    inputs: [
      { id: 'in', label: 'Input' }
    ],
    outputs: [
      { id: 'out', label: 'Result' }
    ],
    defaultConfig: {
      operation: 'multiply',
      operand: 2,
      inputField: ''
    }
  },

  [NODE_TYPES.MATH]: {
    type: NODE_TYPES.MATH,
    name: 'Math',
    category: 'Process',
    description: 'Performs arithmetic (+, -, ×, ÷) with division-by-zero protection.',
    badgeColor: '#ec4899',
    inputs: [
      { id: 'in', label: 'A (Input)' },
      { id: 'b', label: 'B (Optional)', optional: true }
    ],
    outputs: [
      { id: 'out', label: 'Result' }
    ],
    defaultConfig: {
      operation: 'add', // 'add' | 'subtract' | 'multiply' | 'divide'
      operand: 5,
      inputField: ''
    }
  },

  [NODE_TYPES.CONDITION]: {
    type: NODE_TYPES.CONDITION,
    name: 'Condition',
    category: 'Logic',
    description: 'Evaluates a comparison and routes flow to True or False.',
    badgeColor: '#f59e0b',
    inputs: [
      { id: 'in', label: 'Input' }
    ],
    outputs: [
      { id: 'true', label: 'True', portClass: 'port-true' },
      { id: 'false', label: 'False', portClass: 'port-false' }
    ],
    defaultConfig: {
      operator: '>',
      threshold: 15,
      inputField: ''
    }
  },

  [NODE_TYPES.LOOP]: {
    type: NODE_TYPES.LOOP,
    name: 'Loop',
    category: 'Logic',
    description: 'Repeats an operation safely up to a bounded iteration limit.',
    badgeColor: '#14b8a6',
    inputs: [
      { id: 'in', label: 'Input' }
    ],
    outputs: [
      { id: 'body', label: 'Body (Step)', optional: true },
      { id: 'out', label: 'Done' }
    ],
    defaultConfig: {
      mode: 'repeat', // 'repeat' | 'forEach'
      iterations: 3,
      stepOperation: 'add', // 'add' | 'multiply' | 'none'
      stepOperand: 1,
      inputField: ''
    }
  },

  [NODE_TYPES.OUTPUT]: {
    type: NODE_TYPES.OUTPUT,
    name: 'Output',
    category: 'Sink',
    description: 'Displays and records the final workflow output.',
    badgeColor: '#6366f1',
    inputs: [
      { id: 'in', label: 'Value' }
    ],
    outputs: [],
    defaultConfig: {}
  }
};

/**
 * Resolve a scalar value from incoming data.
 * If incomingVal is a plain object (e.g. from Form Trigger), extract either the
 * explicitly requested `inputField`, or the single field if only one key exists.
 */
export function resolveScalarValue(incomingVal, inputField = '') {
  if (incomingVal === null || typeof incomingVal !== 'object' || Array.isArray(incomingVal)) {
    return { ok: true, value: incomingVal };
  }

  const trimmedField = typeof inputField === 'string' ? inputField.trim() : '';
  if (trimmedField) {
    if (!Object.prototype.hasOwnProperty.call(incomingVal, trimmedField)) {
      return {
        ok: false,
        error: `Field "${trimmedField}" was not found in incoming object (${Object.keys(incomingVal).join(', ') || 'empty'}).`
      };
    }
    return { ok: true, value: incomingVal[trimmedField] };
  }

  const keys = Object.keys(incomingVal);
  if (keys.length === 1) {
    return { ok: true, value: incomingVal[keys[0]] };
  }
  if (Object.prototype.hasOwnProperty.call(incomingVal, 'value')) {
    return { ok: true, value: incomingVal.value };
  }

  return {
    ok: false,
    error: `Incoming data is an object with multiple fields (${keys.join(', ')}). Specify an Input Field in node settings.`
  };
}

/**
 * Validate and parse a Form Trigger submission against configured field definitions.
 * Reusable on both server and client.
 */
export function validateFormSubmission(fields = [], rawPayload = {}) {
  if (!Array.isArray(fields) || fields.length === 0) {
    return {
      valid: false,
      errors: ['Form Trigger has no configured fields.'],
      fieldErrors: {},
      values: {}
    };
  }

  const payload = rawPayload && typeof rawPayload === 'object' ? rawPayload : {};
  const errors = [];
  const fieldErrors = {};
  const values = {};

  for (const field of fields) {
    const name = String(field.name || '').trim();
    const label = String(field.label || name || 'Field');
    const type = field.type || 'text';
    const required = Boolean(field.required);

    if (!name) continue;

    let raw = Object.prototype.hasOwnProperty.call(payload, name)
      ? payload[name]
      : field.defaultValue;

    const isEmpty =
      raw === undefined ||
      raw === null ||
      (typeof raw === 'string' && raw.trim() === '');

    if (isEmpty) {
      if (required) {
        const msg = `Field "${label}" (${name}) is required.`;
        errors.push(msg);
        fieldErrors[name] = msg;
      } else {
        values[name] = type === 'boolean' ? false : '';
      }
      continue;
    }

    if (type === 'number') {
      const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
      if (!Number.isFinite(num)) {
        const msg = `Field "${label}" (${name}) must be a valid number.`;
        errors.push(msg);
        fieldErrors[name] = msg;
        continue;
      }
      values[name] = num;
    } else if (type === 'boolean') {
      if (typeof raw === 'boolean') {
        values[name] = raw;
      } else if (raw === 'true' || raw === '1' || raw === 'on') {
        values[name] = true;
      } else if (raw === 'false' || raw === '0' || raw === 'off') {
        values[name] = false;
      } else {
        const msg = `Field "${label}" (${name}) must be true or false.`;
        errors.push(msg);
        fieldErrors[name] = msg;
      }
    } else {
      values[name] = String(raw);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    fieldErrors,
    values
  };
}

/**
 * Execute a single node given its configuration, upstream input values, and runtime context.
 */
export function executeNode(node, inputValues = {}, runtimeContext = {}) {
  const config = node.config || {};
  const label = node.title || node.id;

  switch (node.type) {
    case NODE_TYPES.START: {
      return {
        success: true,
        output: null,
        details: 'Workflow initiated successfully.',
        activeBranch: 'out'
      };
    }

    case NODE_TYPES.INPUT: {
      const overrideMap = runtimeContext.inputOverrides || {};
      const rawVal = Object.prototype.hasOwnProperty.call(overrideMap, node.id)
        ? overrideMap[node.id]
        : config.value;

      if (rawVal === undefined || rawVal === null || rawVal === '') {
        return {
          success: false,
          error: `Node "${label}": Input value is required.`
        };
      }

      let parsedVal = rawVal;
      if (config.valueType === 'number') {
        const num = Number(rawVal);
        if (!Number.isFinite(num)) {
          return {
            success: false,
            error: `Node "${label}": Expected a valid number, received "${rawVal}".`
          };
        }
        parsedVal = num;
      } else if (
        config.valueType !== 'text' &&
        typeof rawVal === 'string' &&
        rawVal.trim() !== '' &&
        Number.isFinite(Number(rawVal))
      ) {
        parsedVal = Number(rawVal);
      }

      return {
        success: true,
        output: parsedVal,
        details: `Provided value: ${JSON.stringify(parsedVal)} (${typeof parsedVal})`,
        activeBranch: 'out'
      };
    }

    case NODE_TYPES.FORM_TRIGGER: {
      const fields = Array.isArray(config.fields) ? config.fields : [];
      const submittedPayload =
        (runtimeContext.formSubmissions && runtimeContext.formSubmissions[node.id]) ||
        runtimeContext.formData ||
        {};

      const validation = validateFormSubmission(fields, submittedPayload);
      if (!validation.valid) {
        return {
          success: false,
          error: `Node "${label}" form validation failed: ${validation.errors.join(' ')}`
        };
      }

      return {
        success: true,
        output: validation.values,
        details: `Form submitted with values: ${JSON.stringify(validation.values)}`,
        activeBranch: 'out'
      };
    }

    case NODE_TYPES.TRANSFORM: {
      const rawIncoming = inputValues.in;
      if (rawIncoming === undefined) {
        return {
          success: false,
          error: `Node "${label}": Missing input data on port "in".`
        };
      }

      const resolved = resolveScalarValue(rawIncoming, config.inputField);
      if (!resolved.ok) {
        return { success: false, error: `Node "${label}": ${resolved.error}` };
      }
      const incomingVal = resolved.value;

      const operation = config.operation || 'multiply';
      const operand = Number(config.operand);

      let result;
      let details;

      if (operation === 'add') {
        const numIn = Number(incomingVal);
        if (!Number.isFinite(numIn)) {
          return {
            success: false,
            error: `Node "${label}": Add operation requires a numeric input. Received: "${incomingVal}".`
          };
        }
        if (config.operand === undefined || !Number.isFinite(operand)) {
          return {
            success: false,
            error: `Node "${label}": Add operation requires a numeric operand.`
          };
        }
        result = numIn + operand;
        details = `Added ${operand}: ${numIn} + ${operand} = ${result}`;
      } else if (operation === 'multiply') {
        const numIn = Number(incomingVal);
        if (!Number.isFinite(numIn)) {
          return {
            success: false,
            error: `Node "${label}": Multiply operation requires a numeric input. Received: "${incomingVal}".`
          };
        }
        if (config.operand === undefined || !Number.isFinite(operand)) {
          return {
            success: false,
            error: `Node "${label}": Multiply operation requires a numeric operand.`
          };
        }
        result = numIn * operand;
        details = `Multiplied by ${operand}: ${numIn} × ${operand} = ${result}`;
      } else if (operation === 'uppercase') {
        result = String(incomingVal).toUpperCase();
        details = `Converted to uppercase: "${incomingVal}" → "${result}"`;
      } else if (operation === 'lowercase') {
        result = String(incomingVal).toLowerCase();
        details = `Converted to lowercase: "${incomingVal}" → "${result}"`;
      } else if (operation === 'trim') {
        result = String(incomingVal).trim();
        details = `Trimmed whitespace: "${incomingVal}" → "${result}"`;
      } else {
        return {
          success: false,
          error: `Node "${label}": Unsupported operation "${operation}".`
        };
      }

      return {
        success: true,
        output: result,
        details,
        activeBranch: 'out'
      };
    }

    case NODE_TYPES.MATH: {
      const rawA = inputValues.in;
      if (rawA === undefined) {
        return {
          success: false,
          error: `Node "${label}": Missing input A on port "in".`
        };
      }

      const resolvedA = resolveScalarValue(rawA, config.inputField);
      if (!resolvedA.ok) {
        return { success: false, error: `Node "${label}": ${resolvedA.error}` };
      }

      const a = Number(resolvedA.value);
      if (!Number.isFinite(a)) {
        return {
          success: false,
          error: `Node "${label}": Input A must be a finite number. Received: "${resolvedA.value}".`
        };
      }

      const rawB = inputValues.b !== undefined ? inputValues.b : config.operand;
      if (rawB === undefined || rawB === null || rawB === '') {
        return {
          success: false,
          error: `Node "${label}": Missing operand B (provide operand in settings or connect port B).`
        };
      }

      const b = Number(rawB);
      if (!Number.isFinite(b)) {
        return {
          success: false,
          error: `Node "${label}": Operand B must be a finite number. Received: "${rawB}".`
        };
      }

      const op = config.operation || 'add';
      let result;
      let symbol;

      switch (op) {
        case 'add':
          result = a + b;
          symbol = '+';
          break;
        case 'subtract':
          result = a - b;
          symbol = '-';
          break;
        case 'multiply':
          result = a * b;
          symbol = '×';
          break;
        case 'divide':
          if (b === 0) {
            return {
              success: false,
              error: `Node "${label}": Division by zero is not allowed (${a} ÷ 0).`
            };
          }
          result = a / b;
          symbol = '÷';
          break;
        default:
          return {
            success: false,
            error: `Node "${label}": Unsupported math operation "${op}".`
          };
      }

      if (!Number.isInteger(result)) {
        result = Number(result.toFixed(10));
      }

      return {
        success: true,
        output: result,
        details: `Math (${op}): ${a} ${symbol} ${b} = ${result}`,
        activeBranch: 'out'
      };
    }

    case NODE_TYPES.CONDITION: {
      const rawIncoming = inputValues.in;
      if (rawIncoming === undefined) {
        return {
          success: false,
          error: `Node "${label}": Missing input data to evaluate condition.`
        };
      }

      const resolved = resolveScalarValue(rawIncoming, config.inputField);
      if (!resolved.ok) {
        return { success: false, error: `Node "${label}": ${resolved.error}` };
      }
      const incomingVal = resolved.value;

      const operator = config.operator || '>';
      const rawThreshold = config.threshold;
      if (rawThreshold === undefined || rawThreshold === null || rawThreshold === '') {
        return {
          success: false,
          error: `Node "${label}": Condition threshold is required.`
        };
      }

      const numIncoming = Number(incomingVal);
      const numThreshold = Number(rawThreshold);

      let conditionMet = false;
      let comparisonStr = '';

      if (operator === '>' || operator === '<' || operator === '>=' || operator === '<=') {
        if (!Number.isFinite(numIncoming) || !Number.isFinite(numThreshold)) {
          return {
            success: false,
            error: `Node "${label}": Comparison "${operator}" requires numeric values. Got: ${incomingVal} and ${rawThreshold}.`
          };
        }
        if (operator === '>') conditionMet = numIncoming > numThreshold;
        else if (operator === '<') conditionMet = numIncoming < numThreshold;
        else if (operator === '>=') conditionMet = numIncoming >= numThreshold;
        else conditionMet = numIncoming <= numThreshold;
        comparisonStr = `${numIncoming} ${operator} ${numThreshold}`;
      } else if (operator === '==' || operator === '!=') {
        const bothNumeric =
          typeof incomingVal !== 'boolean' &&
          String(incomingVal).trim() !== '' &&
          String(rawThreshold).trim() !== '' &&
          Number.isFinite(numIncoming) &&
          Number.isFinite(numThreshold);

        if (bothNumeric) {
          conditionMet = operator === '==' ? numIncoming === numThreshold : numIncoming !== numThreshold;
          comparisonStr = `${numIncoming} ${operator} ${numThreshold}`;
        } else {
          conditionMet =
            operator === '=='
              ? String(incomingVal) === String(rawThreshold)
              : String(incomingVal) !== String(rawThreshold);
          comparisonStr = `"${incomingVal}" ${operator} "${rawThreshold}"`;
        }
      } else {
        return {
          success: false,
          error: `Node "${label}": Unsupported comparison operator "${operator}".`
        };
      }

      const activeBranch = conditionMet ? 'true' : 'false';
      const details = `Condition evaluated: ${comparisonStr} is ${conditionMet ? 'TRUE' : 'FALSE'}. Taking [${activeBranch.toUpperCase()}] branch.`;

      return {
        success: true,
        output: incomingVal,
        conditionResult: conditionMet,
        details,
        activeBranch
      };
    }

    case NODE_TYPES.LOOP: {
      const rawIncoming = inputValues.in;
      if (rawIncoming === undefined) {
        return {
          success: false,
          error: `Node "${label}": Missing input data on port "in".`
        };
      }

      const resolved = resolveScalarValue(rawIncoming, config.inputField);
      if (!resolved.ok) {
        return { success: false, error: `Node "${label}": ${resolved.error}` };
      }

      const mode = config.mode || 'repeat';
      if (mode === 'forEach') {
        const items = Array.isArray(resolved.value)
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

        const stepOp = config.stepOperation || 'none';
        const stepOperand = Number(config.stepOperand ?? 1);
        const processed = [];

        for (const item of items) {
          if (stepOp === 'add') {
            const num = Number(item);
            if (!Number.isFinite(num)) {
              return { success: false, error: `Node "${label}": Loop add requires numeric items (got "${item}").` };
            }
            processed.push(num + stepOperand);
          } else if (stepOp === 'multiply') {
            const num = Number(item);
            if (!Number.isFinite(num)) {
              return { success: false, error: `Node "${label}": Loop multiply requires numeric items (got "${item}").` };
            }
            processed.push(num * stepOperand);
          } else {
            processed.push(item);
          }
        }

        return {
          success: true,
          output: processed,
          details: `Loop (forEach) processed ${items.length} item(s) safely.`,
          activeBranch: 'out'
        };
      }

      const iterations = Number(config.iterations);
      if (!Number.isInteger(iterations) || iterations < 1 || iterations > MAX_LOOP_ITERATIONS) {
        return {
          success: false,
          error: `Node "${label}": Iterations must be an integer between 1 and ${MAX_LOOP_ITERATIONS}.`
        };
      }

      const stepOp = config.stepOperation || 'add';
      const stepOperand = Number(config.stepOperand ?? 1);
      let acc = resolved.value;

      if (stepOp === 'add' || stepOp === 'multiply') {
        acc = Number(acc);
        if (!Number.isFinite(acc)) {
          return {
            success: false,
            error: `Node "${label}": Loop arithmetic requires numeric input. Received "${resolved.value}".`
          };
        }
        if (!Number.isFinite(stepOperand)) {
          return {
            success: false,
            error: `Node "${label}": Loop step operand must be a valid number.`
          };
        }

        for (let i = 0; i < iterations; i++) {
          acc = stepOp === 'add' ? acc + stepOperand : acc * stepOperand;
        }
      }

      return {
        success: true,
        output: acc,
        details: `Loop completed ${iterations} iteration(s) (${stepOp} ${stepOperand}) → ${JSON.stringify(acc)}`,
        activeBranch: 'out'
      };
    }

    case NODE_TYPES.OUTPUT: {
      const incomingVal = inputValues.in;
      if (incomingVal === undefined) {
        return {
          success: false,
          error: `Node "${label}": No value received on input port.`
        };
      }

      return {
        success: true,
        output: incomingVal,
        details: `Final output recorded: ${JSON.stringify(incomingVal)}`,
        activeBranch: null
      };
    }

    default:
      return {
        success: false,
        error: `Unknown node type: "${node.type}".`
      };
  }
}
