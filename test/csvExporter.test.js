import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeCsvCell, executionsToCsv, executionTraceToCsv } from '../src/utils/csvExporter.js';

test('CSV Exporter - Escapes commas, quotes, newlines, and spreadsheet formulas while keeping negative numbers', () => {
  assert.equal(escapeCsvCell('simple'), 'simple');
  assert.equal(escapeCsvCell('hello, world'), '"hello, world"');
  assert.equal(escapeCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvCell('line1\nline2'), '"line1\nline2"');
  assert.equal(escapeCsvCell(-42), '-42');
  assert.equal(escapeCsvCell('-42.5'), '-42.5');
  assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
});

test('CSV Exporter - Includes UTF-8 BOM and preserves Arabic and English text', () => {
  const executions = [
    {
      id: 'exec_1',
      workflowId: 'wf_1',
      workflowName: 'تقرير المبيعات - Sales Report',
      ownerId: 'user-hagar',
      triggerType: 'form',
      status: 'success',
      startedAt: '2026-12-07T18:00:00.000Z',
      completedAt: '2026-12-07T18:00:00.025Z',
      durationMs: 25,
      finalOutputs: {
        out1: { title: 'النتيجة النهائية', value: 'تمت الموافقة, "OK"' }
      },
      logs: [{ step: 1 }, { step: 2 }],
      error: null
    }
  ];

  const csv = executionsToCsv(executions);
  assert.equal(csv.startsWith('\uFEFF'), true);
  assert.match(csv, /^(\uFEFF)Execution ID,Workflow ID,Workflow Name,Owner ID,Trigger Type,Status,/);
  assert.match(csv, /تقرير المبيعات - Sales Report/);
  assert.match(csv, /"تمت الموافقة, ""OK"""/);
});

test('CSV Exporter - Exports single execution trace with step-by-step rows', () => {
  const execution = {
    id: 'exec_trace_1',
    workflowName: 'Demo Workflow',
    status: 'success',
    startedAt: '2026-12-07T18:00:00.000Z',
    logs: [
      {
        step: 1,
        nodeId: 'node-input',
        nodeTitle: 'Input',
        nodeType: 'input',
        success: true,
        output: 10,
        details: 'Provided value: 10',
        timestamp: '18:00:00'
      },
      {
        step: 2,
        nodeId: 'node-output',
        nodeTitle: 'Output',
        nodeType: 'output',
        success: true,
        output: 20,
        details: 'Final output recorded: 20',
        timestamp: '18:00:00'
      }
    ],
    error: null
  };

  const csv = executionTraceToCsv(execution);
  assert.equal(csv.startsWith('\uFEFF'), true);
  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines.length, 3); // header + 2 steps
  assert.match(lines[0], /Execution ID,Workflow Name,Status,Step,Node ID,Node Title/);
  assert.match(lines[1], /exec_trace_1,Demo Workflow,success,1,node-input,Input,input,true,10/);
  assert.match(lines[2], /exec_trace_1,Demo Workflow,success,2,node-output,Output,output,true,20/);
});
