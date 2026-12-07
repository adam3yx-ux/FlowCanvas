# FlowCanvas — Task Register (Phase 2)

## Team Members & Ownership

| Task ID | Feature / Deliverable | Owner | Status | Notes |
|---|---|---|---|---|
| T-101 | Supabase schema, SQL migrations, and RLS policies | **Adam Abdelazim** | Ready for Integration | SQL files & guide prepared; Adam applies to live Supabase project |
| T-102 | Auth verification & Supabase repository wiring | **Adam Abdelazim** | In Progress | `authMiddleware` & `supabaseRepository` skeleton ready; Adam wires login UI & keys |
| T-103 | Math Node (`+`, `-`, `×`, `÷`, divide-by-zero safety) | **Mazen El-Sayed** | Implemented / Review | Implemented in `nodes.js` + `engine.test.js`; Mazen reviews & validates |
| T-104 | Loop Node & infinite-loop execution guards | **Mazen El-Sayed** | Implemented / Review | Bounded to 100 iterations & 500 steps; Mazen reviews & tests edge cases |
| T-105 | Canvas fit-view, zoom controls, & drag improvements | **Mohamed El-Daghidi** | Implemented / Review | In `canvasManager.js` + `style.css`; Mohamed verifies browser UX |
| T-106 | Live port connection & cycle validation feedback | **Mohamed El-Daghidi** | Implemented / Review | Uses `validateConnection()` + port highlights + error toast |
| T-107 | Form Trigger node & Form Runner submission flow | **Maha** | Implemented / Review | Form Builder in `inspector.js`, `formRunner.js`, `/api/forms/:id/submit` |
| T-108 | Input & form field validation (client + server) | **Maha** | Implemented / Review | `validateFormSubmission()` + inline inspector hints |
| T-109 | Execution History persistence & UI panel | **Hagar** | Implemented / Review | `executionRepository.js`, `historyPanel.js`, `GET /api/executions` |
| T-110 | CSV Export (RFC 4180 + UTF-8 BOM Arabic/English) | **Hagar** | Implemented / Review | `csvExporter.js`, `/api/executions/*/export.csv`, `csvExporter.test.js` |
| T-111 | GitHub Actions CI & Deployment readiness | **Adam Abdelazim + Team** | Ready | `.github/workflows/ci.yml` + `docs/DEPLOYMENT.md` |
