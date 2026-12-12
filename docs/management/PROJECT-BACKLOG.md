# FlowCanvas Product Backlog

**Purpose:** Prioritized work list for Phase 2. Priorities are proposals for team discussion; assign an owner and GitHub Issue before starting each item.

| ID | Priority | Backlog item | Acceptance criteria | Status |
|---|---|---|---|---|
| PB-01 | High | Update project documentation to match current implementation | README, SRS, diagrams, and test plan accurately describe repository | Prepared in this documentation update; team review required |
| PB-02 | High | Expand automated tests for validation edge cases | Tests cover malformed nodes, invalid edges/ports, unsupported operations/operators, and equality behavior | Proposed |
| PB-03 | High | Configure GitHub Actions test workflow | Pull requests and pushes run `npm test`; failing tests fail the workflow | Proposed |
| PB-04 | High | Deploy the current application | Public URL loads the app and is recorded in README after verification | Not started / verify with team |
| PB-05 | High | Confirm individual feature ownership and evidence | Each student has at least two individually implemented features, each with branch, commits, PR, and demo evidence | Team action required |
| PB-06 | Medium | Add subtraction to Transform | Inspector exposes subtraction; engine handles numeric input and tests pass | Proposed |
| PB-07 | Medium | Add division to Transform | Inspector exposes division; engine handles numeric input and division by zero safely; tests pass | Proposed |
| PB-08 | Medium | Add CSV export | User can export selected workflow output/data as valid CSV | Proposed |
| PB-09 | Medium | Add Loop / For Each node | Iteration semantics, safety limit, data mapping, UI, validation, and tests are defined and implemented | Proposed |
| PB-10 | Medium | Add Form Trigger | A documented form submission mechanism supplies data to a workflow; validation and tests included | Proposed |
| PB-11 | Low | Evaluate Google Sheets integration | Team approves OAuth/API design, secrets handling, scopes, and failure behavior before implementation | Discovery |
| PB-12 | Medium | Improve UX and accessibility | Keyboard/focus behavior, clear validation messages, and responsive layout reviewed | Proposed |

## Definition of Ready

- A GitHub Issue exists with a clear description and acceptance criteria.
- Dependencies and expected behavior are understood.
- An owner is assigned.
- The team agrees on the scope.

## Definition of Done

- Feature is implemented and tested.
- Relevant documentation is updated.
- Work is committed on a feature branch with meaningful commits.
- Pull Request is reviewed and merged according to the team's workflow.
- The contributor can demonstrate and explain the feature.
