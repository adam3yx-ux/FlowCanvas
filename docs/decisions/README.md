# FlowCanvas — Architecture Decision Records (ADRs)

## ADR-001: Zero-Dependency Node.js + ES Modules Stack
- **Context:** The team consists of 5 university students working across Windows environments with varying setups.
- **Decision:** Keep the existing zero-dependency Node.js backend (`node:http`, `node:fs`, `node:test`) and vanilla ES Module frontend (`public/js/`), sharing `nodes.js` and `workflowEngine.js` directly between browser and server.
- **Consequences:** Instant startup (`npm start`), sub-second test runs (`npm test`), zero `node_modules` drift, and clean CI pipelines.

## ADR-002: Repository & Auth Boundary for Multi-User Readiness
- **Context:** Adam owns Supabase Auth and PostgreSQL integration, while the rest of the team needs working persistence, execution history, and ownership tests immediately.
- **Decision:** Introduce `WorkflowRepository`, `ExecutionRepository`, and `resolveAuthUser` middleware. Default to `AUTH_MODE=demo` + `STORAGE_DRIVER=file` locally, with `SupabaseWorkflowRepository` and SQL migrations ready for `AUTH_MODE=supabase` + `STORAGE_DRIVER=supabase`.
- **Consequences:** All ownership rules (`401`/`403`) are verified on the server today without inventing fake credentials, and Adam can switch to real Supabase without touching engine or UI logic.

## ADR-003: Bounded Loop Execution Without Graph Cycles
- **Context:** Arbitrary back-edges in a workflow graph can cause infinite loops and complicate topological execution.
- **Decision:** Keep the main workflow graph strictly a DAG (`wouldCreateCycle` blocks back-edges) and implement iteration through a dedicated `Loop` node with a `body` forward subgraph port, capped at `MAX_LOOP_ITERATIONS = 100` and `MAX_EXECUTION_STEPS = 500`.
- **Consequences:** Loops are safe, deterministic, inspectable in execution logs, and immune to infinite recursion.

## ADR-004: UTF-8 BOM RFC 4180 CSV Export
- **Context:** Team and user workflows may include both English and Arabic text, and Windows Excel misreads plain UTF-8 CSVs without a BOM.
- **Decision:** Prefix exported CSVs with `\uFEFF` (UTF-8 BOM), escape quotes/commas/newlines per RFC 4180, neutralize formula prefixes on text cells, and serve strictly as `.csv` (`text/csv; charset=utf-8`).
- **Consequences:** Opens cleanly in Excel on Windows for both Arabic and English without misleading `.xlsx` claims.
