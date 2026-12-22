/**
 * FlowCanvas - HTTP Application Server & REST API Router
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from './config/env.js';
import { DEMO_USERS, resolveAuthUser } from './auth/authMiddleware.js';
import { FileWorkflowRepository, InMemoryWorkflowRepository } from './repositories/workflowRepository.js';
import { FileExecutionRepository, InMemoryExecutionRepository } from './repositories/executionRepository.js';
import { SupabaseWorkflowRepository, SupabaseExecutionRepository } from './repositories/supabaseRepository.js';
import { HttpError, WorkflowService } from './services/workflowService.js';
import { executionsToCsv, executionTraceToCsv } from './utils/csvExporter.js';

const MAX_BODY_BYTES = 1024 * 1024; // 1 MB JSON body limit

export const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function sendCsv(res, filename, csvContent) {
  res.writeHead(200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'no-store'
  });
  res.end(csvContent);
}

async function readJsonBody(req) {
  // Support already-parsed body in unit test mocks
  if (req.body !== undefined) {
    return req.body;
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on('data', chunk => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new HttpError(413, 'Request body exceeds 1MB limit.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      const raw = Buffer.concat(chunks).toString('utf-8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new HttpError(400, 'Invalid JSON request body.'));
      }
    });

    req.on('error', err => reject(err));
  });
}

function serveStaticFile(publicDir, urlPathname, res) {
  let safePath = path.normalize(decodeURI(urlPathname)).replace(/^(\.\.[\/\\])+/, '');
  if (safePath === '/' || safePath === '\\') {
    safePath = '/index.html';
  }

  const filePath = path.join(publicDir, safePath);
  const resolvedPublic = path.resolve(publicDir);
  if (!path.resolve(filePath).startsWith(resolvedPublic)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('403 Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

export function createRepositories(config) {
  if (config.storageDriver === 'memory') {
    return {
      workflowRepo: new InMemoryWorkflowRepository(),
      executionRepo: new InMemoryExecutionRepository()
    };
  }
  if (config.storageDriver === 'supabase') {
    return {
      workflowRepo: new SupabaseWorkflowRepository(config.supabase),
      executionRepo: new SupabaseExecutionRepository(config.supabase)
    };
  }
  return {
    workflowRepo: new FileWorkflowRepository(path.join(config.dataDir, 'workflows.json')),
    executionRepo: new FileExecutionRepository(path.join(config.dataDir, 'executions.json'))
  };
}

export function createRequestHandler({ config, workflowRepo, executionRepo }) {
  const service = new WorkflowService({ workflowRepo, executionRepo });

  return async function handleRequest(req, res) {
    try {
      const method = (req.method || 'GET').toUpperCase();
      const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
      const pathname = parsedUrl.pathname;

      // Static file requests
      if (!pathname.startsWith('/api/')) {
        serveStaticFile(config.publicDir, pathname, res);
        return;
      }

      // Public Health endpoint
      if (method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, {
          ok: true,
          service: 'FlowCanvas',
          authMode: config.authMode,
          storageDriver: config.storageDriver,
          supabaseConfigured: Boolean(config.supabase.url && config.supabase.anonKey),
          timestamp: new Date().toISOString()
        });
        return;
      }

      // Auth session discovery endpoint
      if (method === 'GET' && pathname === '/api/auth/session') {
        const authRes = await resolveAuthUser(req, config);
        sendJson(res, 200, {
          authMode: config.authMode,
          storageDriver: config.storageDriver,
          authenticated: authRes.ok,
          user: authRes.ok ? authRes.user : null,
          demoUsers: config.authMode === 'demo' ? DEMO_USERS : []
        });
        return;
      }

      // All remaining /api/* endpoints require authenticated user identity
      const auth = await resolveAuthUser(req, config);
      if (!auth.ok) {
        sendJson(res, auth.status || 401, { error: auth.error });
        return;
      }
      const user = auth.user;

      // --- Workflows CRUD ---
      if (pathname === '/api/workflows' && method === 'GET') {
        const workflows = await service.listWorkflows(user);
        sendJson(res, 200, { workflows });
        return;
      }

      if (pathname === '/api/workflows' && method === 'POST') {
        const body = await readJsonBody(req);
        const created = await service.createWorkflow(user, body);
        sendJson(res, 201, { workflow: created });
        return;
      }

      // Match /api/workflows/:id/execute
      const execSavedMatch = /^\/api\/workflows\/([^/]+)\/execute$/.exec(pathname);
      if (execSavedMatch && method === 'POST') {
        const workflowId = decodeURIComponent(execSavedMatch[1]);
        const body = await readJsonBody(req);
        const outcome = await service.executeSavedWorkflow(workflowId, user, {
          executionOptions: body.options || {},
          inputPayload: body.inputPayload || null
        });
        sendJson(res, 200, outcome);
        return;
      }

      // Match /api/workflows/:id/form
      const formSchemaMatch = /^\/api\/workflows\/([^/]+)\/form$/.exec(pathname);
      if (formSchemaMatch && method === 'GET') {
        const workflowId = decodeURIComponent(formSchemaMatch[1]);
        const schema = await service.getFormSchema(workflowId, user);
        sendJson(res, 200, schema);
        return;
      }

      // Match /api/workflows/:id
      const wfIdMatch = /^\/api\/workflows\/([^/]+)$/.exec(pathname);
      if (wfIdMatch) {
        const workflowId = decodeURIComponent(wfIdMatch[1]);
        if (method === 'GET') {
          const workflow = await service.getWorkflow(workflowId, user);
          sendJson(res, 200, { workflow });
          return;
        }
        if (method === 'PUT') {
          const body = await readJsonBody(req);
          const workflow = await service.updateWorkflow(workflowId, user, body);
          sendJson(res, 200, { workflow });
          return;
        }
        if (method === 'DELETE') {
          const result = await service.deleteWorkflow(workflowId, user);
          sendJson(res, 200, result);
          return;
        }
      }

      // --- Ad-hoc Canvas Execution (server-side) ---
      if (pathname === '/api/execute' && method === 'POST') {
        const body = await readJsonBody(req);
        const graph = body.graph || { nodes: body.nodes, edges: body.edges };
        const outcome = await service.executeAndRecord({
          user,
          workflowId: body.workflowId || null,
          workflowName: body.workflowName || 'Canvas Workflow',
          graph,
          triggerType: body.triggerType || 'manual',
          executionOptions: {
            formData: body.formData || null,
            inputOverrides: body.inputOverrides || null
          },
          inputPayload: body.formData || body.inputOverrides || null
        });
        sendJson(res, 200, outcome);
        return;
      }

      // --- Form Trigger Submission ---
      const formSubmitMatch = /^\/api\/forms\/([^/]+)\/submit$/.exec(pathname);
      if (formSubmitMatch && method === 'POST') {
        const workflowId = decodeURIComponent(formSubmitMatch[1]);
        const body = await readJsonBody(req);
        const outcome = await service.submitForm(workflowId, user, body);
        sendJson(res, 200, outcome);
        return;
      }

      // --- Execution History & CSV Export ---
      if (pathname === '/api/executions/export.csv' && method === 'GET') {
        const workflowId = parsedUrl.searchParams.get('workflowId') || null;
        const limit = parsedUrl.searchParams.get('limit') || 200;
        const executions = await service.listExecutions(user, { workflowId, limit });
        const csv = executionsToCsv(executions);
        sendCsv(res, `flowcanvas-executions-${Date.now()}.csv`, csv);
        return;
      }

      const execTraceCsvMatch = /^\/api\/executions\/([^/]+)\/export\.csv$/.exec(pathname);
      if (execTraceCsvMatch && method === 'GET') {
        const executionId = decodeURIComponent(execTraceCsvMatch[1]);
        const execution = await service.getExecution(executionId, user);
        const csv = executionTraceToCsv(execution);
        sendCsv(res, `flowcanvas-trace-${executionId}.csv`, csv);
        return;
      }

      if (pathname === '/api/executions' && method === 'GET') {
        const workflowId = parsedUrl.searchParams.get('workflowId') || null;
        const limit = parsedUrl.searchParams.get('limit') || 50;
        const executions = await service.listExecutions(user, { workflowId, limit });
        sendJson(res, 200, { executions });
        return;
      }

      const execIdMatch = /^\/api\/executions\/([^/]+)$/.exec(pathname);
      if (execIdMatch && method === 'GET') {
        const executionId = decodeURIComponent(execIdMatch[1]);
        const execution = await service.getExecution(executionId, user);
        sendJson(res, 200, { execution });
        return;
      }

      sendJson(res, 404, { error: `API route not found: ${method} ${pathname}` });
    } catch (err) {
      if (err instanceof HttpError || err.statusCode) {
        sendJson(res, err.statusCode || 400, {
          error: err.message,
          ...(err.details || {})
        });
        return;
      }
      sendJson(res, 500, { error: 'Internal server error.' });
    }
  };
}

export function createServerApp(configOverrides = {}) {
  const config = loadConfig(configOverrides);
  const repos = createRepositories(config);
  const handler = createRequestHandler({ config, ...repos });
  const server = http.createServer(handler);
  return { server, config, ...repos, handler };
}
