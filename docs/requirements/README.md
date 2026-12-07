# FlowCanvas — Software Requirements Specification (SRS)

## 1. Functional Requirements

| ID | Requirement | Status |
|---|---|---|
| FR-01 | Visual Canvas supporting adding, dragging, selecting, and deleting nodes | Implemented |
| FR-02 | Dynamic bezier connections with port validation and cycle prevention | Implemented |
| FR-03 | Core nodes: Start, Input, Transform, Condition (True/False), Output | Implemented |
| FR-04 | Math Node supporting `+`, `-`, `×`, `÷`, optional Port B, and divide-by-zero error handling | Implemented |
| FR-05 | Loop Node supporting `repeat` and `forEach` modes with `MAX_LOOP_ITERATIONS = 100` | Implemented |
| FR-06 | Form Trigger Node + Form Runner modal generating dynamic forms and validating submissions | Implemented |
| FR-07 | Server-side workflow validation and execution via REST API | Implemented |
| FR-08 | Workflow persistence interface (save, load, update, delete) scoped by `ownerId` | Implemented (File/Memory active; Supabase adapter ready) |
| FR-09 | Execution history tracking status, timestamps, duration, outputs, and errors | Implemented |
| FR-10 | CSV export with RFC 4180 escaping and UTF-8 BOM for Arabic & English text | Implemented |
| FR-11 | Supabase Auth + PostgreSQL RLS live integration | Schema & adapter prepared (awaiting Adam's live Supabase keys) |

## 2. Non-Functional Requirements

- **Safety:** Infinite loop protection via DAG cycle detection, `MAX_LOOP_ITERATIONS = 100`, and `MAX_EXECUTION_STEPS = 500`.
- **Security:** Server-side input validation, `1 MB` JSON body limit, path traversal prevention, fail-closed `401`/`403`/`503` auth checks, zero hardcoded secrets.
- **Usability:** Responsive light-mode UI usable on standard laptop screens (`1366×768` and above).
- **Portability:** Zero external npm runtime dependencies; runs natively on Node.js 20+ on Windows, macOS, and Linux.
