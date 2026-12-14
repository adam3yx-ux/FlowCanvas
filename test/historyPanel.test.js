import test from 'node:test';
import assert from 'node:assert/strict';
import { HistoryPanel } from '../public/js/ui/historyPanel.js';

// A tiny fake "container" so we can test without a browser.
// HistoryPanel writes to container.innerHTML and then looks up buttons,
// so this fake builds simple button objects from the rendered HTML.
function makeContainer() {
  const container = {
    _html: '',
    _buttons: [],
    get innerHTML() {
      return this._html;
    },
    set innerHTML(html) {
      this._html = html;
      this._buttons = [];
      for (const match of html.matchAll(/<button\b([^>]*)>/g)) {
        const attrs = match[1];
        const get = (name) => {
          const m = attrs.match(new RegExp(`${name}="([^"]*)"`));
          return m ? m[1] : undefined;
        };
        const handlers = {};
        this._buttons.push({
          id: get('id'),
          dataset: { action: get('data-action'), execId: get('data-exec-id') },
          disabled: /\bdisabled\b/.test(attrs),
          addEventListener(type, fn) { handlers[type] = fn; },
          click() { handlers.click?.(); },
        });
      }
    },
    querySelector(selector) {
      if (selector.startsWith('#')) {
        return this._buttons.find((b) => b.id === selector.slice(1)) || null;
      }
      return null;
    },
    querySelectorAll(selector) {
      const m = selector.match(/\[data-action="(.+)"\]/);
      return m ? this._buttons.filter((b) => b.dataset.action === m[1]) : [];
    },
  };
  return container;
}

function makePanel(callbacks = {}) {
  const container = makeContainer();
  const calls = { inspect: [], exportAll: 0, exportSingle: [], refresh: 0 };
  const panel = new HistoryPanel(container, {
    onInspectExecution: (exec) => calls.inspect.push(exec),
    onExportAllCsv: () => { calls.exportAll++; },
    onExportSingleCsv: (id) => calls.exportSingle.push(id),
    onRefresh: () => { calls.refresh++; },
    ...callbacks,
  });
  return { container, panel, calls };
}

const successExec = {
  id: 'exec-1',
  workflowName: 'Order Flow',
  status: 'success',
  triggerType: 'manual',
  durationMs: 12,
  startedAt: '2026-12-01T10:00:00.000Z',
  finalOutputs: { out1: { title: 'Result', value: 42 } },
};

const failedExec = {
  id: 'exec-2',
  workflowName: 'Broken Flow',
  status: 'error',
  triggerType: 'form',
  durationMs: 5,
  startedAt: '2026-12-01T11:00:00.000Z',
  error: 'Division by zero',
};

const invalidExec = {
  id: 'exec-3',
  workflowName: 'Invalid Flow',
  status: 'validation_error',
  triggerType: 'manual',
  durationMs: 1,
  error: 'Missing Output node',
};

// ---------- 1. History records are displayed ----------

test('History panel - shows workflow name, status and count for each record', () => {
  const { container, panel } = makePanel();
  panel.render([successExec, failedExec, invalidExec]);
  const html = container.innerHTML;
  assert.match(html, /Execution History \(3\)/);
  assert.match(html, /Order Flow/);
  assert.match(html, /Broken Flow/);
  assert.match(html, /Invalid Flow/);
  assert.match(html, /✓ Success/);
  assert.match(html, /✕ Failed/);
  assert.match(html, /✕ Invalid/);
});

test('History panel - shows the trigger type and duration of a record', () => {
  const { container, panel } = makePanel();
  panel.render([successExec, failedExec]);
  assert.match(container.innerHTML, /▶ Manual/);
  assert.match(container.innerHTML, /📝 Form/);
  assert.match(container.innerHTML, /12ms/);
});

test('History panel - uses a default name when the workflow has no name', () => {
  const { container, panel } = makePanel();
  panel.render([{ ...successExec, workflowName: undefined }]);
  assert.match(container.innerHTML, />Workflow</);
});

test('History panel - shows output values for a successful run', () => {
  const { container, panel } = makePanel();
  panel.render([successExec]);
  assert.match(container.innerHTML, /Result: 42/);
});

// ---------- 2. Refresh behavior ----------

test('History panel - refresh button calls onRefresh', () => {
  const { container, calls } = makePanel();
  container.querySelector('#btn-refresh-history').click();
  assert.equal(calls.refresh, 1);
});

test('History panel - rendering new data replaces the old records', () => {
  const { container, panel } = makePanel();
  panel.render([successExec]);
  assert.match(container.innerHTML, /Order Flow/);
  panel.render([failedExec]);
  assert.doesNotMatch(container.innerHTML, /Order Flow/);
  assert.match(container.innerHTML, /Broken Flow/);
  assert.match(container.innerHTML, /Execution History \(1\)/);
});

// ---------- 3. Execution details and traces ----------

test('History panel - View Trace sends the matching execution to onInspectExecution', () => {
  const { container, panel, calls } = makePanel();
  panel.render([successExec, failedExec]);
  const buttons = container.querySelectorAll('[data-action="inspect"]');
  assert.equal(buttons.length, 2);
  buttons[1].click();
  assert.equal(calls.inspect.length, 1);
  assert.equal(calls.inspect[0].id, 'exec-2');
  assert.equal(calls.inspect[0].workflowName, 'Broken Flow');
});

test('History panel - CSV Trace button exports that single execution', () => {
  const { container, panel, calls } = makePanel();
  panel.render([successExec, failedExec]);
  container.querySelectorAll('[data-action="csv"]')[0].click();
  assert.deepEqual(calls.exportSingle, ['exec-1']);
});

test('History panel - Export All CSV calls onExportAllCsv', () => {
  const { container, panel, calls } = makePanel();
  panel.render([successExec]);
  container.querySelector('#btn-export-all-csv').click();
  assert.equal(calls.exportAll, 1);
});

// ---------- 4. Empty history ----------

test('History panel - empty history shows a clear message', () => {
  const { container } = makePanel();
  assert.match(container.innerHTML, /No executions recorded yet/);
  assert.match(container.innerHTML, /Execution History \(0\)/);
});

test('History panel - Export All is disabled when there is no history', () => {
  const { container } = makePanel();
  assert.equal(container.querySelector('#btn-export-all-csv').disabled, true);
});

test('History panel - Export All is enabled when there is history', () => {
  const { container, panel } = makePanel();
  panel.render([successExec]);
  assert.equal(container.querySelector('#btn-export-all-csv').disabled, false);
});

// ---------- 5. Error and failure states ----------

test('History panel - load error shows the message and a Retry button', () => {
  const { container, panel, calls } = makePanel();
  panel.render([], 'Network down');
  assert.match(container.innerHTML, /Unable to load history/);
  assert.match(container.innerHTML, /Network down/);
  assert.match(container.innerHTML, /Retry/);
  container.querySelector('#btn-refresh-history').click();
  assert.equal(calls.refresh, 1);
});

test('History panel - load error does not show any records', () => {
  const { container, panel } = makePanel();
  panel.render([successExec], 'Server error');
  assert.match(container.innerHTML, /Unable to load history/);
  assert.doesNotMatch(container.innerHTML, /Order Flow/);
});

test('History panel - a failed run shows its error text in the summary', () => {
  const { container, panel } = makePanel();
  panel.render([failedExec, invalidExec]);
  assert.match(container.innerHTML, /Error: Division by zero/);
  assert.match(container.innerHTML, /Error: Missing Output node/);
});

// ---------- 6. Safe display and robustness ----------

test('History panel - HTML in names and errors is escaped', () => {
  const { container, panel } = makePanel();
  panel.render([{ ...failedExec, workflowName: '<script>alert(1)</script>', error: '<b>bad</b>' }]);
  assert.doesNotMatch(container.innerHTML, /<script>/);
  assert.match(container.innerHTML, /&lt;script&gt;/);
  assert.match(container.innerHTML, /&lt;b&gt;bad&lt;\/b&gt;/);
});

test('History panel - missing callbacks do not crash when buttons are clicked', () => {
  const container = makeContainer();
  const panel = new HistoryPanel(container, {});
  panel.render([successExec]);
  assert.doesNotThrow(() => {
    container.querySelector('#btn-refresh-history').click();
    container.querySelector('#btn-export-all-csv').click();
    container.querySelectorAll('[data-action="inspect"]')[0].click();
    container.querySelectorAll('[data-action="csv"]')[0].click();
  });
});

test('History panel - summarizeOutputs covers error, values and no Output node', () => {
  const { panel } = makePanel();
  assert.equal(panel.summarizeOutputs({}, 'boom'), 'Error: boom');
  assert.equal(panel.summarizeOutputs({}, null), 'Completed (no active Output node)');
  assert.equal(panel.summarizeOutputs(undefined, null), 'Completed (no active Output node)');
  assert.equal(
    panel.summarizeOutputs({ a: { title: 'A', value: 1 }, b: { value: 'x' } }, null),
    'A: 1 | Output: "x"'
  );
});
