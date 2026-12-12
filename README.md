# FlowCanvas

FlowCanvas is a browser-based visual workflow builder. Users assemble a workflow from connected nodes, configure node properties, validate the graph, execute supported operations, and inspect step-by-step results.

> **Current scope:** This repository contains a working demo, not a full general-purpose automation platform. External form triggers, Google Sheets integration, native XLSX export, and loop nodes are not currently implemented.

## Current features

- Visual canvas for adding, moving, connecting, and configuring workflow nodes.
- Node types: **Start**, **Input**, **Transform**, **Condition**, and **Output**.
- Transform operations currently implemented: numeric addition, numeric multiplication, and text uppercase conversion.
- Condition comparisons: greater than (`>`), less than (`<`), and equality (`==`), with True/False branches.
- Workflow validation, including Start-node checks, configuration/connection checks, and cycle detection. Cyclic workflows are rejected; there is no Loop node.
- Workflow execution trace, output display, and error reporting.
- Import/export of workflow definitions as JSON.
- Built-in sample workflows for numeric branches and text transformation.

## Technology

- HTML, CSS, and browser JavaScript ES modules.
- Node.js built-in `http`, `fs`, and `path` modules for the local static server.
- Node.js built-in test runner (`node:test`).
- No third-party runtime dependencies are declared in `package.json`.

## Requirements

- Node.js 18 or later recommended.
- A modern browser with ES module support.

## Run locally

```bash
npm install
npm start
```

Open `http://127.0.0.1:3000` in your browser. To use another port, set the `PORT` environment variable before starting the server.

## Run tests

```bash
npm test
```

The current automated tests cover the workflow engine's sample paths and selected validation cases, plus static-server responses. See [Test Plan](docs/testing/TEST-PLAN.md).

## Repository guide

- `public/` — browser UI, canvas, node definitions, workflow engine, and UI panels.
- `server.js` — zero-dependency local static HTTP server.
- `test/` — automated Node.js tests.
- `docs/` — requirements, design diagrams, testing, and project management documentation.

## Documentation

- [Project Documentation](docs/PROJECT-DOCUMENTATION.md)
- [Software Requirements Specification](docs/requirements/SRS.md)
- [System Diagrams](docs/diagrams/README.md)
- [Test Plan](docs/testing/TEST-PLAN.md)
- [Project Backlog](docs/management/PROJECT-BACKLOG.md)
- [Milestones](docs/management/MILESTONES.md)
- [Scrum Meeting Notes](docs/management/SCRUM-MEETINGS.md)
- [Architecture Decision Records](docs/decisions/README.md)
- [Task Register](docs/management/TASK-REGISTER.md)

## Deployment status

**Live deployment: not yet configured in this repository.** Add the verified public URL here after the team deploys and tests the application. Do not publish a placeholder as a live link.

## Team

The current project documentation lists Adam Abdelazim (Team Lead), Mazen El-Sayed, Mohamed El-Daghidi, Maha, and Hagar. Confirm the official roster and each member's responsibilities with the team before the final submission.

## Contribution workflow

For each feature or fix, create a dedicated branch, make focused commits, run `npm test`, and open a Pull Request for review before merging into `main`. Each contributor should implement and be able to explain their own work. See the course's Phase 2 instructions for the required minimum feature contributions per student.
