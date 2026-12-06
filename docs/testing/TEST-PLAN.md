# FlowCanvas Test Plan

**Status:** Baseline test plan for the supplied repository snapshot.

## 1. Test objectives

Verify core workflow execution, validation behavior, and static-server responses. This document distinguishes tests already present in `test/` from additional recommended coverage.

## 2. Test environment

- Node.js 18 or later recommended.
- Repository dependencies installed with `npm install` (no third-party runtime dependencies are declared).
- Run the suite with `npm test`.

## 3. Existing automated test coverage

| Test area | Existing scenario |
|---|---|
| Engine — happy path | Canonical Start → Input(10) → Multiply(2) → Condition(>15) → Output |
| Engine — false branch | Input(5) multiplied by 2 evaluates as not greater than 15 |
| Transform | Addition operation |
| Transform | Uppercase text operation |
| Validation | Reject workflow without a Start node |
| Validation | Detect cyclic workflow |
| Server | Serve `index.html` with expected content type |
| Server | Serve CSS and JavaScript module resources |
| Server | Return 404 for a nonexistent route |

## 4. Recommended additional tests

| ID | Scenario | Expected result | Status |
|---|---|---|---|
| TC-01 | Input node has missing/empty value | Execution/validation reports a clear error | Add coverage |
| TC-02 | Transform receives non-numeric input for add/multiply | Clear execution error | Add coverage |
| TC-03 | Transform uses unsupported operation | Clear execution error | Add coverage |
| TC-04 | Condition uses unsupported operator | Clear execution error | Add coverage |
| TC-05 | Numeric equality and text equality | Correct true/false result | Add coverage |
| TC-06 | Unknown node type | Validation rejects workflow | Add coverage |
| TC-07 | Edge references a missing node or invalid port | Validation rejects workflow | Add coverage |
| TC-08 | JSON import with malformed content | UI reports import failure without corrupting current workflow | Add coverage |
| TC-09 | JSON export then import | Workflow structure is preserved | Add coverage |
| TC-10 | Multiple outgoing paths from a non-condition node | Confirm and document intended execution semantics | Add coverage |
| TC-11 | HTTP path traversal attempt | Request cannot read files outside `public/` | Add security-focused coverage |
| TC-12 | Server startup with configured PORT | Server listens on configured port | Add coverage |

## 5. Manual UI test checklist

- [ ] Application loads in a supported browser.
- [ ] Each available node type can be added to the canvas.
- [ ] Node properties can be edited.
- [ ] Nodes can be connected and connections are visible.
- [ ] Run Workflow displays execution progress/results.
- [ ] True and False condition paths behave as expected.
- [ ] Validation and execution errors are visible and understandable.
- [ ] JSON export downloads a workflow definition.
- [ ] JSON import restores a valid workflow.
- [ ] Clear/reset controls behave as labeled.

## 6. Reporting

For each test run, record date, branch/commit, Node.js version, command, pass/fail result, and any issue link. Do not mark recommended tests as passed until they have actually been run.

## 7. Current test command

```bash
npm test
```
