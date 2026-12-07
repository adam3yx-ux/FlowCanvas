# FlowCanvas — Phase 2 Project Documentation

## 1. Project Overview

**FlowCanvas** is a visual workflow automation platform built for our university Software Engineering course. Users visually assemble workflows from modular nodes, configure properties, submit structured data through Form Triggers, execute workflows deterministically on the backend, review execution history, and export execution traces to CSV.

## 2. Implemented Architecture

FlowCanvas uses a clean, modular, zero-dependency Node.js + ES Modules architecture:

- **Frontend (`public/`):**
  - Light-mode visual canvas (`public/js/canvas/canvasManager.js`) with dotted grid, dynamic SVG bezier curves, fit-to-screen zoom, live connection validation, and step-by-step execution highlighting.
  - Node Library (`public/js/ui/nodeLibrary.js`) for all 8 node types.
  - Node Inspector (`public/js/ui/inspector.js`) with inline validation hints.
  - Form Trigger Runner (`public/js/ui/formRunner.js`), Execution Log (`public/js/ui/executionLog.js`), Execution History (`public/js/ui/historyPanel.js`), and Saved Workflows Modal (`public/js/ui/workflowsModal.js`).
- **Shared Workflow Engine (`public/js/engine/`):**
  - [`nodes.js`](../public/js/engine/nodes.js): Node schemas, Form submission validation, and execution handlers for `Start`, `Input`, `Form Trigger`, `Transform`, `Math`, `Condition`, `Loop`, and `Output`.
  - [`workflowEngine.js`](../public/js/engine/workflowEngine.js): Connection/cycle validation, DAG topological traversal, Condition branch routing, bounded Loop execution (`MAX_LOOP_ITERATIONS = 100`), and `MAX_EXECUTION_STEPS = 500` guard.
- **Backend Server (`src/` & `server.js`):**
  - [`src/appServer.js`](../src/appServer.js): Unified HTTP server serving `public/` and `/api/*` REST endpoints.
  - [`src/auth/authMiddleware.js`](../src/auth/authMiddleware.js): Server-side identity verification (`demo` mode locally; `supabase` JWT mode when connected).
  - [`src/services/workflowService.js`](../src/services/workflowService.js): Ownership enforcement (`403 Forbidden`), server-side validation/execution, form trigger handling, and history recording.
  - [`src/repositories/`](../src/repositories): Storage abstraction (`File*`, `InMemory*`, and `Supabase*` repositories).
  - [`src/utils/csvExporter.js`](../src/utils/csvExporter.js): RFC 4180 CSV exporter with UTF-8 BOM for Arabic and English support.
- **Database Schema & Migrations (`supabase/migrations/`):**
  - [`001_initial_schema.sql`](../supabase/migrations/001_initial_schema.sql) and [`002_rls_policies.sql`](../supabase/migrations/002_rls_policies.sql) prepared for Adam's Supabase connection.

## 3. Related Documentation

- [README](../README.md) — Quick start & feature overview
- [API Documentation](./API-DOCUMENTATION.md) — REST endpoints & auth headers
- [UML & System Diagrams](./diagrams/README.md) — Use Case, Sequence, Class, and ER diagrams
- [Requirements Specification](./requirements/README.md) — Phase 2 SRS
- [Architecture Decisions](./decisions/README.md) — ADRs
- [Supabase Integration Guide](./SUPABASE-INTEGRATION-GUIDE.md) — Handover guide for Adam
- [Deployment Guide](./DEPLOYMENT.md) — Cloud hosting & environment configuration
- [Task Register](./docs/management/TASK-REGISTER.md) — Team ownership & status

## 4. Known Limitations

1. **Supabase Live Connection Pending:** Real Supabase Auth login UI and live PostgreSQL persistence require Adam to create the Supabase project, apply the SQL migrations, and provide `.env` keys (`AUTH_MODE=supabase`, `STORAGE_DRIVER=supabase`). Locally, the app runs in `AUTH_MODE=demo` + `STORAGE_DRIVER=file`.
2. **No Live Public Deployment Yet:** Deployment configuration and healthcheck (`/api/health`) are ready, but live deployment has not been executed yet.
3. **Browser E2E UI Tests:** Automated tests run via Node's test runner (`node:test`) covering engine, validation, CSV, persistence, authorization, and HTTP APIs; interactive canvas dragging/zooming is verified manually in the browser.
