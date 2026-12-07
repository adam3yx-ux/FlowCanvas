# FlowCanvas — REST API Documentation

Base URL: `http://localhost:3000` (local default)

## Authentication Headers

- **Demo Mode (`AUTH_MODE=demo`):**
  - `X-Demo-User-Id: user-adam` (supported demo IDs: `user-adam`, `user-mazen`, `user-mohamed`, `user-maha`, `user-hagar`)
- **Supabase Mode (`AUTH_MODE=supabase`):**
  - `Authorization: Bearer <supabase_access_token>`

All endpoints except `/api/health` and `/api/auth/session` return `401 Unauthorized` if no valid user identity is present.

---

## 1. System & Session

### `GET /api/health`
Public health check.
- **Response `200`:**
  ```json
  {
    "ok": true,
    "service": "FlowCanvas",
    "authMode": "demo",
    "storageDriver": "file",
    "supabaseConfigured": false,
    "timestamp": "2026-12-07T18:55:00.000Z"
  }
  ```

### `GET /api/auth/session`
Returns current authentication mode and resolved user (if any).
- **Response `200`:** `{ "authMode": "demo", "storageDriver": "file", "authenticated": true, "user": {...}, "demoUsers": [...] }`

---

## 2. Workflows (User-Owned CRUD)

### `GET /api/workflows`
Lists all workflows owned by the authenticated user.
- **Response `200`:** `{ "workflows": [ ... ] }`

### `POST /api/workflows`
Creates a new workflow owned by the authenticated user.
- **Request Body:** `{ "name": "My Flow", "description": "...", "graph": { "nodes": [...], "edges": [...] }, "isPublic": false }`
- **Response `201`:** `{ "workflow": { "id": "wf_...", "ownerId": "...", "name": "...", "graph": {...}, "createdAt": "...", "updatedAt": "..." } }`
- **Errors:** `400` if name is empty or graph is missing `nodes`/`edges`.

### `GET /api/workflows/:id`
Fetches a workflow by ID. Enforces owner-only access on private workflows.
- **Errors:** `403` if owned by another user and `isPublic === false`; `404` if not found.

### `PUT /api/workflows/:id`
Updates an existing workflow owned by the authenticated user.
- **Errors:** `403` if caller is not the owner; `404` if not found.

### `DELETE /api/workflows/:id`
Deletes a workflow owned by the authenticated user.
- **Response `200`:** `{ "deleted": true, "id": "wf_..." }`

---

## 3. Workflow Execution & Form Trigger

### `POST /api/execute`
Validates and executes a workflow graph on the server, recording an execution history entry under the authenticated user.
- **Request Body:**
  ```json
  {
    "workflowId": null,
    "workflowName": "Canvas Workflow",
    "graph": { "nodes": [...], "edges": [...] },
    "triggerType": "manual"
  }
  ```
- **Response `200`:** `{ "execution": { ... }, "result": { "success": true, "logs": [...], "nodeResults": {...}, "finalOutputs": {...}, "durationMs": 2 } }`

### `POST /api/workflows/:id/execute`
Executes a saved workflow owned by the caller and records execution history.

### `GET /api/workflows/:id/form`
Extracts the Form Trigger (or Input node) schema for a saved workflow.

### `POST /api/forms/:workflowId/submit`
Validates submitted form values on the server against the workflow's Form Trigger / Input schema, executes the workflow, and records execution history with `triggerType: "form"`. Use `workflowId = "draft"` with a `graph` payload to test unsaved canvas workflows.
- **Request Body:** `{ "values": { "amount": 10 }, "graph": {...}, "workflowName": "..." }`
- **Response `200`:** `{ "execution": { ... }, "result": { ... } }`
- **Errors:** `400` with `{ "error": "...", "errors": [...], "fieldErrors": {...} }` if required fields are missing or types are invalid.

---

## 4. Execution History & CSV Export

### `GET /api/executions?workflowId=&limit=50`
Lists execution records owned by the authenticated user (newest first).

### `GET /api/executions/:id`
Retrieves a single execution record (enforces `ownerId === user.id`, returning `403` otherwise).

### `GET /api/executions/export.csv`
Downloads a UTF-8 BOM RFC 4180 CSV file summarizing the user's execution history (`Content-Type: text/csv; charset=utf-8`).

### `GET /api/executions/:id/export.csv`
Downloads a UTF-8 BOM RFC 4180 CSV file containing the full step-by-step execution trace for a single run.
