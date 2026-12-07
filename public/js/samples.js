/**
 * FlowCanvas - Predefined Sample Workflows
 */

import { NODE_TYPES } from './engine/nodes.js';

export const SAMPLES = {
  CANONICAL_DEMO: {
    id: 'sample-canonical',
    name: 'Required Demo: Multiply & Condition (>15)',
    description: 'Start → Input (10) → Multiply by 2 → Condition (>15) → True Output (20)',
    workflow: {
      nodes: [
        {
          id: 'node-start',
          type: NODE_TYPES.START,
          title: 'Start',
          position: { x: 60, y: 160 },
          config: {}
        },
        {
          id: 'node-input',
          type: NODE_TYPES.INPUT,
          title: 'Input (10)',
          position: { x: 260, y: 160 },
          config: {
            value: 10,
            valueType: 'number'
          }
        },
        {
          id: 'node-transform',
          type: NODE_TYPES.TRANSFORM,
          title: 'Transform (×2)',
          position: { x: 480, y: 160 },
          config: {
            operation: 'multiply',
            operand: 2
          }
        },
        {
          id: 'node-condition',
          type: NODE_TYPES.CONDITION,
          title: 'Condition (>15)',
          position: { x: 700, y: 160 },
          config: {
            operator: '>',
            threshold: 15
          }
        },
        {
          id: 'node-output-true',
          type: NODE_TYPES.OUTPUT,
          title: 'Output (True Branch)',
          position: { x: 960, y: 100 },
          config: {}
        },
        {
          id: 'node-output-false',
          type: NODE_TYPES.OUTPUT,
          title: 'Output (False Branch)',
          position: { x: 960, y: 260 },
          config: {}
        }
      ],
      edges: [
        { id: 'edge-1', sourceNodeId: 'node-start', sourcePortId: 'out', targetNodeId: 'node-input', targetPortId: 'in' },
        { id: 'edge-2', sourceNodeId: 'node-input', sourcePortId: 'out', targetNodeId: 'node-transform', targetPortId: 'in' },
        { id: 'edge-3', sourceNodeId: 'node-transform', sourcePortId: 'out', targetNodeId: 'node-condition', targetPortId: 'in' },
        { id: 'edge-4', sourceNodeId: 'node-condition', sourcePortId: 'true', targetNodeId: 'node-output-true', targetPortId: 'in' },
        { id: 'edge-5', sourceNodeId: 'node-condition', sourcePortId: 'false', targetNodeId: 'node-output-false', targetPortId: 'in' }
      ]
    }
  },

  FALSE_BRANCH_DEMO: {
    id: 'sample-false-branch',
    name: 'Branching Test: Input (5) → False Branch',
    description: 'Start → Input (5) → Multiply by 2 → 10 is NOT > 15 → False Output (10)',
    workflow: {
      nodes: [
        { id: 'node-start', type: NODE_TYPES.START, title: 'Start', position: { x: 60, y: 160 }, config: {} },
        { id: 'node-input', type: NODE_TYPES.INPUT, title: 'Input (5)', position: { x: 260, y: 160 }, config: { value: 5, valueType: 'number' } },
        { id: 'node-transform', type: NODE_TYPES.TRANSFORM, title: 'Transform (×2)', position: { x: 480, y: 160 }, config: { operation: 'multiply', operand: 2 } },
        { id: 'node-condition', type: NODE_TYPES.CONDITION, title: 'Condition (>15)', position: { x: 700, y: 160 }, config: { operator: '>', threshold: 15 } },
        { id: 'node-output-true', type: NODE_TYPES.OUTPUT, title: 'Output (True Branch)', position: { x: 960, y: 100 }, config: {} },
        { id: 'node-output-false', type: NODE_TYPES.OUTPUT, title: 'Output (False Branch)', position: { x: 960, y: 260 }, config: {} }
      ],
      edges: [
        { id: 'edge-1', sourceNodeId: 'node-start', sourcePortId: 'out', targetNodeId: 'node-input', targetPortId: 'in' },
        { id: 'edge-2', sourceNodeId: 'node-input', sourcePortId: 'out', targetNodeId: 'node-transform', targetPortId: 'in' },
        { id: 'edge-3', sourceNodeId: 'node-transform', sourcePortId: 'out', targetNodeId: 'node-condition', targetPortId: 'in' },
        { id: 'edge-4', sourceNodeId: 'node-condition', sourcePortId: 'true', targetNodeId: 'node-output-true', targetPortId: 'in' },
        { id: 'edge-5', sourceNodeId: 'node-condition', sourcePortId: 'false', targetNodeId: 'node-output-false', targetPortId: 'in' }
      ]
    }
  },

  TEXT_DEMO: {
    id: 'sample-text',
    name: 'Text Demo: Uppercase Conversion',
    description: 'Start → Input ("flowcanvas") → Uppercase Transform → Output',
    workflow: {
      nodes: [
        { id: 'node-start', type: NODE_TYPES.START, title: 'Start', position: { x: 80, y: 180 }, config: {} },
        { id: 'node-input', type: NODE_TYPES.INPUT, title: 'Input Text', position: { x: 300, y: 180 }, config: { value: 'flowcanvas software engineering', valueType: 'text' } },
        { id: 'node-transform', type: NODE_TYPES.TRANSFORM, title: 'Uppercase', position: { x: 550, y: 180 }, config: { operation: 'uppercase' } },
        { id: 'node-output', type: NODE_TYPES.OUTPUT, title: 'Output', position: { x: 800, y: 180 }, config: {} }
      ],
      edges: [
        { id: 'edge-1', sourceNodeId: 'node-start', sourcePortId: 'out', targetNodeId: 'node-input', targetPortId: 'in' },
        { id: 'edge-2', sourceNodeId: 'node-input', sourcePortId: 'out', targetNodeId: 'node-transform', targetPortId: 'in' },
        { id: 'edge-3', sourceNodeId: 'node-transform', sourcePortId: 'out', targetNodeId: 'node-output', targetPortId: 'in' }
      ]
    }
  },

  MATH_LOOP_DEMO: {
    id: 'sample-math-loop',
    name: 'Phase 2 Demo: Math & Bounded Loop',
    description: 'Start → Input (2) → Loop (3× add 4 = 14) → Math (÷ 2 = 7) → Output',
    workflow: {
      nodes: [
        { id: 'node-start', type: NODE_TYPES.START, title: 'Start', position: { x: 60, y: 170 }, config: {} },
        { id: 'node-input', type: NODE_TYPES.INPUT, title: 'Seed (2)', position: { x: 260, y: 170 }, config: { value: 2, valueType: 'number' } },
        {
          id: 'node-loop',
          type: NODE_TYPES.LOOP,
          title: 'Loop (3× +4)',
          position: { x: 480, y: 170 },
          config: { mode: 'repeat', iterations: 3, stepOperation: 'add', stepOperand: 4 }
        },
        {
          id: 'node-math',
          type: NODE_TYPES.MATH,
          title: 'Divide by 2',
          position: { x: 710, y: 170 },
          config: { operation: 'divide', operand: 2 }
        },
        { id: 'node-output', type: NODE_TYPES.OUTPUT, title: 'Final Result', position: { x: 940, y: 170 }, config: {} }
      ],
      edges: [
        { id: 'e1', sourceNodeId: 'node-start', sourcePortId: 'out', targetNodeId: 'node-input', targetPortId: 'in' },
        { id: 'e2', sourceNodeId: 'node-input', sourcePortId: 'out', targetNodeId: 'node-loop', targetPortId: 'in' },
        { id: 'e3', sourceNodeId: 'node-loop', sourcePortId: 'out', targetNodeId: 'node-math', targetPortId: 'in' },
        { id: 'e4', sourceNodeId: 'node-math', sourcePortId: 'out', targetNodeId: 'node-output', targetPortId: 'in' }
      ]
    }
  },

  FORM_TRIGGER_DEMO: {
    id: 'sample-form-trigger',
    name: 'Form Trigger Demo: Order Total Check',
    description: 'Form Trigger (amount) → Math (× 3) → Condition (> 25) → Output',
    workflow: {
      nodes: [
        {
          id: 'node-form',
          type: NODE_TYPES.FORM_TRIGGER,
          title: 'Order Form',
          position: { x: 80, y: 170 },
          config: {
            formTitle: 'Order Evaluation Form',
            fields: [
              { name: 'amount', label: 'Order Quantity', type: 'number', required: true, defaultValue: 10 },
              { name: 'customer', label: 'Customer Name', type: 'text', required: true, defaultValue: 'Adam' }
            ]
          }
        },
        {
          id: 'node-math',
          type: NODE_TYPES.MATH,
          title: 'Multiply Price (×3)',
          position: { x: 330, y: 170 },
          config: { operation: 'multiply', operand: 3, inputField: 'amount' }
        },
        {
          id: 'node-cond',
          type: NODE_TYPES.CONDITION,
          title: 'Total > 25?',
          position: { x: 580, y: 170 },
          config: { operator: '>', threshold: 25 }
        },
        { id: 'node-out-true', type: NODE_TYPES.OUTPUT, title: 'Approved Total', position: { x: 840, y: 100 }, config: {} },
        { id: 'node-out-false', type: NODE_TYPES.OUTPUT, title: 'Below Minimum', position: { x: 840, y: 260 }, config: {} }
      ],
      edges: [
        { id: 'e1', sourceNodeId: 'node-form', sourcePortId: 'out', targetNodeId: 'node-math', targetPortId: 'in' },
        { id: 'e2', sourceNodeId: 'node-math', sourcePortId: 'out', targetNodeId: 'node-cond', targetPortId: 'in' },
        { id: 'e3', sourceNodeId: 'node-cond', sourcePortId: 'true', targetNodeId: 'node-out-true', targetPortId: 'in' },
        { id: 'e4', sourceNodeId: 'node-cond', sourcePortId: 'false', targetNodeId: 'node-out-false', targetPortId: 'in' }
      ]
    }
  }
};
