# FlowCanvas

> **A modular, multi-user-ready visual workflow automation platform built for our university Software Engineering project.**

FlowCanvas lets users visually build workflows on an interactive canvas, configure node settings, trigger workflows via interactive forms, execute logic safely on the server, inspect execution history, and export execution traces to CSV.

---

## Team

- **Adam Abdelazim** — Team Leader (Database & Authentication Owner)
- **Mazen El-Sayed** — Math Node & Loop Node / Execution Safety
- **Mohamed El-Daghidi** — Visual Canvas & Connection Validation
- **Maha** — Form Trigger & Input Validation
- **Hagar** — Execution History & CSV Export

---

## Quick Start (Windows)

FlowCanvas has **zero external runtime dependencies** and runs on Node.js 20+.

```powershell
cd C:\Users\asus\.gemini\antigravity\scratch\flowcanvas
npm start
```

Open in your browser:
```
http://127.0.0.1:3000
```
*(or `http://localhost:3000`)*

---

## Running Automated Tests

```powershell
npm test
```

Syntax check:
```powershell
npm run check
```

---

## Core Capabilities (Phase 2)

- **8 Node Types:**
  - **Start** — Entry trigger
  - **Input** — Configurable numeric or text parameter
  - **Form Trigger** — Configurable form fields with client & server validation
  - **Transform** — `add`, `multiply`, `uppercase`, `lowercase`, `trim`
  - **Math** — `add`, `subtract`, `multiply`, `divide` (with optional port B and divide-by-zero protection)
  - **Condition** — `>`, `<`, `>=`, `<=`, `==`, `!=` with genuine `True` and `False` branches
  - **Loop** — `repeat` and `forEach` modes with strict `MAX_LOOP_ITERATIONS = 100` and `MAX_EXECUTION_STEPS = 500` guards
  - **Output** — Displays final workflow output
- **Visual Canvas:** Dotted grid, drag-and-drop nodes, zoom/fit controls, dynamic SVG bezier edges, live port & cycle validation.
- **Form Runner:** Generates a dynamic submission form from the active workflow's Form Trigger or Input nodes and submits to `POST /api/forms/:workflowId/submit`.
- **Persistence & Multi-User Isolation:** Repository boundary (`File*`, `InMemory*`, and `Supabase*` adapter skeleton) enforcing per-user ownership on the backend (`401`/`403`). Runs locally in `AUTH_MODE=demo` with a Demo Account switcher until Adam connects live Supabase credentials.
- **Execution History & CSV Export:** Tracks every run with timestamps, status, duration, outputs, and errors; exports RFC 4180 UTF-8 BOM `.csv` files supporting both **Arabic** and **English** text.

---

## Environment Variables

See [`.env.example`](./.env.example).

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Server port |
| `HOST` | `127.0.0.1` | Host interface (`0.0.0.0` in cloud PaaS) |
| `AUTH_MODE` | `demo` | `demo` (local switcher) or `supabase` (JWT verification) |
| `STORAGE_DRIVER` | `file` | `file`, `memory`, or `supabase` |
| `SUPABASE_URL` | `""` | Supabase Project URL |
| `SUPABASE_ANON_KEY` | `""` | Supabase Anon Key |
| `SUPABASE_SERVICE_ROLE_KEY` | `""` | Optional server key |

---

## Documentation Index

- [Project Documentation](./docs/PROJECT-DOCUMENTATION.md)
- [API Documentation](./docs/API-DOCUMENTATION.md)
- [UML & System Diagrams](./docs/diagrams/README.md)
- [Requirements Specification (SRS)](./docs/requirements/README.md)
- [Architecture Decisions (ADRs)](./docs/decisions/README.md)
- [Supabase Integration Guide (For Adam)](./docs/SUPABASE-INTEGRATION-GUIDE.md)
- [Deployment Guide](./docs/DEPLOYMENT.md)
- [Task Register](./docs/docs/management/TASK-REGISTER.md)
