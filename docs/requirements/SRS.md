# Software Requirements Specification (SRS)

**Project:** FlowCanvas  
**Status:** Draft based on the repository snapshot supplied for review  
**Version:** 1.0

## 1. Purpose

This document describes the requirements supported by the current FlowCanvas implementation and separates them from proposed enhancements. It is intended to guide implementation, testing, and the Phase 2 discussion.

## 2. Product scope

FlowCanvas is a browser-based visual editor for constructing and executing simple node-based workflows. A user places nodes on a canvas, connects their ports, configures supported operations, runs the workflow, and inspects execution results.

The current product is a course project demo. It is not currently a hosted automation service and does not provide external form submission, Google Sheets connectivity, or a native XLSX export.

## 3. Users and actors

- **Workflow author:** creates, edits, imports, exports, validates, and executes workflows through the browser UI.
- **Maintainer/developer:** runs the local server, updates source code, and executes automated tests.

## 4. Functional requirements

| ID | Requirement | Current status |
|---|---|---|
| FR-01 | The system shall display a visual workflow canvas. | Implemented |
| FR-02 | The user shall be able to add and configure supported node types. | Implemented |
| FR-03 | The user shall be able to connect compatible node ports to define flow. | Implemented |
| FR-04 | The system shall provide Start, Input, Transform, Condition, and Output nodes. | Implemented |
| FR-05 | Input nodes shall provide a configured numeric or text value. | Implemented |
| FR-06 | Transform nodes shall support addition, multiplication, and uppercase conversion. | Implemented |
| FR-07 | Condition nodes shall support `>`, `<`, and `==` comparisons and select True/False flow. | Implemented |
| FR-08 | The system shall validate a workflow before execution and report validation errors. | Implemented; see validator and tests for exact coverage |
| FR-09 | The engine shall execute a valid acyclic workflow and produce an execution trace. | Implemented |
| FR-10 | Output nodes shall expose the final value in execution results. | Implemented |
| FR-11 | The UI shall provide execution result/log and error feedback. | Implemented |
| FR-12 | The user shall be able to export and import workflow definitions as JSON. | Implemented in UI |
| FR-13 | The system shall reject cyclic dependencies. | Implemented; loops are not supported |

## 5. Non-functional requirements

| ID | Requirement | Verification approach |
|---|---|---|
| NFR-01 | The application shall run in a modern browser supporting JavaScript ES modules. | Manual browser check |
| NFR-02 | The local server shall use Node.js built-in modules without a third-party server framework. | Source inspection and server tests |
| NFR-03 | Core workflow logic shall be testable independently of the browser UI. | Node.js automated tests |
| NFR-04 | Invalid workflow configurations shall produce understandable errors rather than silently executing. | Negative tests and manual checks |
| NFR-05 | Source code shall be organized into canvas, engine, and UI modules. | Repository inspection |
| NFR-06 | Changes shall be managed through feature branches and reviewed Pull Requests. | GitHub history review |

## 6. Main workflow use case

1. The user opens FlowCanvas.
2. The user chooses a sample workflow or creates nodes on the canvas.
3. The user configures Input, Transform, and Condition nodes.
4. The user connects the nodes using the available ports.
5. The user selects Run Workflow.
6. The system validates the workflow.
7. If validation fails, the system reports errors and does not execute the graph.
8. If validation succeeds, the engine executes the reachable path, follows the selected Condition branch, and records step results.
9. The user inspects execution logs and final outputs.

## 7. Constraints and exclusions

- The current engine supports directed acyclic graphs (DAGs); cyclic dependencies are rejected.
- There is no dedicated Loop node in the current node definitions.
- Transform operations currently documented in code are add, multiply, and uppercase. Subtraction and division are not confirmed as implemented.
- JSON import/export is not equivalent to CSV or XLSX data export.
- No external Google Sheets API integration or form-trigger endpoint is present in the reviewed snapshot.
- Live deployment and CI/CD deployment are not confirmed in the reviewed snapshot.

## 8. Proposed requirements (not implemented; require team approval)

- PR-01: Add subtraction and division to Transform, including division-by-zero handling.
- PR-02: Add a Loop/For Each node with explicit iteration limits and defined item-output behavior.
- PR-03: Add a Form Trigger or form-submission input mechanism.
- PR-04: Add CSV export of collected workflow data; CSV can be opened by spreadsheet software but is not a native `.xlsx` workbook.
- PR-05: Consider Google Sheets integration after authentication, privacy, and API error handling are designed.

These proposals must not be presented as completed features until implemented and tested.

## 9. Acceptance criteria for current demo

- A valid workflow with Start → Input(10) → Transform(multiply by 2) → Condition(>15) reaches the True branch and produces the configured output.
- A workflow using Input(5) → multiply by 2 evaluates the `>15` condition as False.
- An uppercase Transform converts text to uppercase.
- A workflow without a Start node is rejected by validation.
- A workflow containing a cycle is rejected by validation.
- The local server serves the application entry page and static CSS/JS resources and returns 404 for an unknown resource.
