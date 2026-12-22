import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createServerApp } from '../src/appServer.js';
import { NODE_TYPES } from '../public/js/engine/nodes.js';

class MockResponse extends EventEmitter {
  constructor() {
    super();
    this.statusCode = 200;
    this.headers = {};
    this.body = [];
  }

  writeHead(status, headers = {}) {
    this.statusCode = status;
    Object.assign(this.headers, headers);
  }

  write(chunk) {
    this.body.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    return true;
  }

  end(chunk) {
    if (chunk) this.write(chunk);
    this.emit('finish');
  }

  text() {
    return Buffer.concat(this.body).toString('utf-8');
  }

  json() {
    return JSON.parse(this.text());
  }
}

async function invoke(handler, { method = 'GET', url = '/', headers = {}, body = undefined } = {}) {
  const req = {
    method,
    url,
    headers: Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])),
    body
  };
  const res = new MockResponse();
  await new Promise((resolve) => {
    res.on('finish', resolve);
    handler(req, res);
  });
  return res;
}

const VALID_GRAPH = {
  nodes: [
    { id: 's', type: NODE_TYPES.START, title: 'Start', config: {} },
    { id: 'i', type: NODE_TYPES.INPUT, title: 'Input', config: { value: 10, valueType: 'number' } },
    { id: 'm', type: NODE_TYPES.MATH, title: 'Math', config: { operation: 'multiply', operand: 2 } },
    { id: 'o', type: NODE_TYPES.OUTPUT, title: 'Output', config: {} }
  ],
  edges: [
    { id: 'e1', sourceNodeId: 's', sourcePortId: 'out', targetNodeId: 'i', targetPortId: 'in' },
    { id: 'e2', sourceNodeId: 'i', sourcePortId: 'out', targetNodeId: 'm', targetPortId: 'in' },
    { id: 'e3', sourceNodeId: 'm', sourcePortId: 'out', targetNodeId: 'o', targetPortId: 'in' }
  ]
};

test('HTTP Server Handler - Serves index.html with correct Content-Type', async () => {
  const { handler } = createServerApp({ storageDriver: 'memory' });
  const res = await invoke(handler, { url: '/' });

  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['Content-Type'], 'text/html; charset=utf-8');
  assert.match(res.text(), /FlowCanvas/);
  assert.match(res.text(), /btn-run-workflow/);
});

test('HTTP Server Handler - Serves CSS and JS modules', async () => {
  const { handler } = createServerApp({ storageDriver: 'memory' });

  const resCss = await invoke(handler, { url: '/css/style.css' });
  assert.equal(resCss.statusCode, 200);
  assert.equal(resCss.headers['Content-Type'], 'text/css; charset=utf-8');

  const resJs = await invoke(handler, { url: '/js/app.js' });
  assert.equal(resJs.statusCode, 200);
  assert.equal(resJs.headers['Content-Type'], 'application/javascript; charset=utf-8');
});

test('HTTP Server Handler - Returns 404 for nonexistent static routes', async () => {
  const { handler } = createServerApp({ storageDriver: 'memory' });
  const res = await invoke(handler, { url: '/nonexistent-file.xyz' });
  assert.equal(res.statusCode, 404);
});

test('API - Health and Session endpoints report runtime mode accurately', async () => {
  const { handler } = createServerApp({ storageDriver: 'memory', authMode: 'demo' });

  const health = await invoke(handler, { url: '/api/health' });
  assert.equal(health.statusCode, 200);
  assert.equal(health.json().ok, true);
  assert.equal(health.json().authMode, 'demo');

  const session = await invoke(handler, { url: '/api/auth/session', headers: { 'X-Demo-User-Id': 'user-adam' } });
  assert.equal(session.statusCode, 200);
  assert.equal(session.json().authenticated, true);
  assert.equal(session.json().user.id, 'user-adam');
});

test('API - Enforces 401 Unauthorized without identity and 403 Forbidden across users', async () => {
  const { handler } = createServerApp({ storageDriver: 'memory', authMode: 'demo' });

  // Unauthenticated request blocked
  const unauth = await invoke(handler, { url: '/api/workflows' });
  assert.equal(unauth.statusCode, 401);

  // Adam creates workflow
  const createRes = await invoke(handler, {
    method: 'POST',
    url: '/api/workflows',
    headers: { 'X-Demo-User-Id': 'user-adam' },
    body: { name: 'Adam Private', graph: VALID_GRAPH }
  });
  assert.equal(createRes.statusCode, 201);
  const wfId = createRes.json().workflow.id;

  // Maha cannot access or delete Adam's workflow
  const mahaRead = await invoke(handler, {
    url: `/api/workflows/${wfId}`,
    headers: { 'X-Demo-User-Id': 'user-maha' }
  });
  assert.equal(mahaRead.statusCode, 403);

  const mahaDel = await invoke(handler, {
    method: 'DELETE',
    url: `/api/workflows/${wfId}`,
    headers: { 'X-Demo-User-Id': 'user-maha' }
  });
  assert.equal(mahaDel.statusCode, 403);

  // Adam can update and delete his own workflow
  const adamPut = await invoke(handler, {
    method: 'PUT',
    url: `/api/workflows/${wfId}`,
    headers: { 'X-Demo-User-Id': 'user-adam' },
    body: { name: 'Adam Updated' }
  });
  assert.equal(adamPut.statusCode, 200);
  assert.equal(adamPut.json().workflow.name, 'Adam Updated');
});

test('API - Executes workflows, handles Form Trigger validation, records history, and exports CSV', async () => {
  const { handler } = createServerApp({ storageDriver: 'memory', authMode: 'demo' });

  const formGraph = {
    nodes: [
      {
        id: 'f',
        type: NODE_TYPES.FORM_TRIGGER,
        title: 'Sales Form',
        config: {
          fields: [
            { name: 'amount', label: 'Amount', type: 'number', required: true },
            { name: 'label', label: 'Label', type: 'text', required: true }
          ]
        }
      },
      { id: 'm', type: NODE_TYPES.MATH, config: { operation: 'add', operand: 5, inputField: 'amount' } },
      { id: 'o', type: NODE_TYPES.OUTPUT, title: 'Total' }
    ],
    edges: [
      { id: 'e1', sourceNodeId: 'f', sourcePortId: 'out', targetNodeId: 'm', targetPortId: 'in' },
      { id: 'e2', sourceNodeId: 'm', sourcePortId: 'out', targetNodeId: 'o', targetPortId: 'in' }
    ]
  };

  // Save form workflow as Maha
  const saved = await invoke(handler, {
    method: 'POST',
    url: '/api/workflows',
    headers: { 'X-Demo-User-Id': 'user-maha' },
    body: { name: 'نموذج المبيعات', graph: formGraph }
  });
  assert.equal(saved.statusCode, 201);
  const wfId = saved.json().workflow.id;

  // Invalid form submission returns 400
  const badForm = await invoke(handler, {
    method: 'POST',
    url: `/api/forms/${wfId}/submit`,
    headers: { 'X-Demo-User-Id': 'user-maha' },
    body: { values: { amount: 'not-a-number', label: '' } }
  });
  assert.equal(badForm.statusCode, 400);
  assert.ok(badForm.json().errors.length >= 2);

  // Valid form submission executes and records history
  const goodForm = await invoke(handler, {
    method: 'POST',
    url: `/api/forms/${wfId}/submit`,
    headers: { 'X-Demo-User-Id': 'user-maha' },
    body: { values: { amount: '15', label: 'مها' } }
  });
  assert.equal(goodForm.statusCode, 200);
  assert.equal(goodForm.json().result.success, true);
  assert.equal(goodForm.json().result.finalOutputs['o'].value, 20);
  const execId = goodForm.json().execution.id;

  // History lists Maha's execution (and NOT visible to Hagar)
  const mahaHist = await invoke(handler, {
    url: '/api/executions',
    headers: { 'X-Demo-User-Id': 'user-maha' }
  });
  assert.equal(mahaHist.statusCode, 200);
  assert.equal(mahaHist.json().executions.length, 1);

  const hagarForbidden = await invoke(handler, {
    url: `/api/executions/${execId}/export.csv`,
    headers: { 'X-Demo-User-Id': 'user-hagar' }
  });
  assert.equal(hagarForbidden.statusCode, 403);

  // CSV export returns UTF-8 BOM CSV with Arabic workflow name
  const csvRes = await invoke(handler, {
    url: `/api/executions/${execId}/export.csv`,
    headers: { 'X-Demo-User-Id': 'user-maha' }
  });
  assert.equal(csvRes.statusCode, 200);
  assert.match(csvRes.headers['Content-Type'], /text\/csv/);
  assert.equal(csvRes.text().startsWith('\uFEFF'), true);
  assert.match(csvRes.text(), /نموذج المبيعات/);
});

test('API - Fails closed (503) when AUTH_MODE=supabase is active without credentials', async () => {
  const { handler } = createServerApp({ storageDriver: 'memory', authMode: 'supabase', supabaseUrl: '', supabaseAnonKey: '' });
  const res = await invoke(handler, {
    url: '/api/workflows',
    headers: { Authorization: 'Bearer fake-jwt' }
  });
  assert.equal(res.statusCode, 503);
});
