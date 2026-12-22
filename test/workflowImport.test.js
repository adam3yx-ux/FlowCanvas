import test from 'node:test';
import assert from 'node:assert/strict';
import { importWorkflowJson } from '../public/js/workflowImport.js';
import { SAMPLES } from '../public/js/samples.js';

test('exported workflow imports with all nodes and connections intact', () => {
  const original = SAMPLES.CANONICAL_DEMO.workflow;
  let canvas;
  importWorkflowJson(JSON.stringify(original), workflow => { canvas = workflow; });
  assert.deepEqual(canvas, original);
});

test('unfinished and empty canvases can be saved and loaded', () => {
  for (const original of [{ nodes: [], edges: [] }, {
    nodes: [{ id: 'output', type: 'output', position: { x: 1, y: 2 }, config: {} }], edges: []
  }]) {
    let canvas;
    importWorkflowJson(JSON.stringify(original), workflow => { canvas = workflow; });
    assert.deepEqual(canvas, original);
  }
});

test('invalid files leave the current canvas untouched', () => {
  const sample = SAMPLES.CANONICAL_DEMO.workflow;
  const change = mutate => {
    const copy = structuredClone(sample);
    mutate(copy);
    return JSON.stringify(copy);
  };
  const files = [
    '{', 'null', '[]', '{}', '{"nodes":[],"edges":{}}',
    change(w => { w.nodes[0] = null; }),
    change(w => { delete w.nodes[0].id; }),
    change(w => { w.nodes[1].id = w.nodes[0].id; }),
    change(w => { w.nodes[0].type = 'unknown'; }),
    change(w => { w.nodes[0].position = { x: 'bad', y: 0 }; }),
    change(w => { w.nodes[0].config = []; }),
    change(w => { w.edges[0] = null; }),
    change(w => { w.edges[1].id = w.edges[0].id; }),
    change(w => { w.edges[0].targetNodeId = 'missing'; }),
    change(w => { w.edges[0].sourcePortId = 'missing'; })
  ];
  for (const file of files) {
    const original = { nodes: ['existing'], edges: [] };
    let canvas = original;
    assert.throws(() => importWorkflowJson(file, workflow => { canvas = workflow; }));
    assert.equal(canvas, original);
  }
});
