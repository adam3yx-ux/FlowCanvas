# Architecture Decision Records (ADRs)

Record important technical decisions here. Each decision should include context, alternatives, the decision, consequences, date, and participants. The entries below describe observed choices in the current codebase; they are not proof that the team formally approved them.

## ADR-001 — Use browser JavaScript ES modules

- **Status:** Observed in implementation; formal team approval to confirm.
- **Context:** The browser application is split into app, canvas, engine, and UI modules.
- **Decision observed:** Use native JavaScript ES modules loaded by `public/index.html`.
- **Consequences:** No front-end bundler is required for the current demo; browsers must support ES modules.

## ADR-002 — Use a Node.js built-in static HTTP server

- **Status:** Observed in implementation; formal team approval to confirm.
- **Context:** The application needs to be served over HTTP for browser module loading.
- **Decision observed:** `server.js` uses Node.js built-in HTTP and filesystem modules rather than a third-party web framework.
- **Consequences:** The local server has a small dependency footprint. The current server serves static assets and is not an application API.

## ADR-003 — Reject cyclic workflow graphs

- **Status:** Observed in implementation.
- **Context:** The execution engine traverses a directed workflow graph.
- **Decision observed:** Validation detects cycles and rejects cyclic workflows; the engine is designed for DAG execution.
- **Consequences:** Loop behavior is not supported by the current implementation. A future Loop node needs an explicit execution model rather than simply permitting arbitrary cycles.
