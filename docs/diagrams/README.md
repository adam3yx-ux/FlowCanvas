# FlowCanvas — UML & System Diagrams

All diagrams below reflect the actual implemented Phase 2 codebase (`public/js/`, `src/`, `supabase/migrations/`).

---

## 1. Use Case Diagram

```mermaid
flowchart LR
  User["Authenticated / Demo User"]
  Admin["Team Lead / DB Admin (Adam)"]

  subgraph FlowCanvas["FlowCanvas Platform"]
    UC1(["Build & Edit Workflow Graph"])
    UC2(["Configure Nodes (Input, Math, Loop, Form, Condition)"])
    UC3(["Validate & Run Workflow"])
    UC4(["Submit Form Trigger Data"])
    UC5(["Save / Load / Delete Own Workflows"])
    UC6(["View Execution History & Trace"])
    UC7(["Export Execution Results to CSV"])
    UC8(["Enforce Multi-User Auth & RLS"])
  end

  User --> UC1
  User --> UC2
  User --> UC3
  User --> UC4
  User --> UC5
  User --> UC6
  User --> UC7
  Admin --> UC8
```

---

## 2. Sequence Diagram — Manual Workflow Execution

```mermaid
sequenceDiagram
  actor User
  participant UI as FlowCanvasApp / CanvasManager
  participant API as ApiClient
  participant Server as appServer / authMiddleware
  participant Service as WorkflowService
  participant Engine as workflowEngine.js
  participant Repo as ExecutionRepository

  User->>UI: Click "Run Workflow"
  UI->>API: POST /api/execute (graph + user header/token)
  API->>Server: HTTP POST /api/execute
  Server->>Server: resolveAuthUser(req, config)
  alt Missing or invalid identity
    Server-->>API: 401 Unauthorized
  else Valid user
    Server->>Service: executeAndRecord(user, graph)
    Service->>Engine: executeWorkflow(graph)
    Engine->>Engine: validateWorkflow(graph)
    Engine->>Engine: Topological DAG + Condition + Loop Execution
    Engine-->>Service: { success, logs, nodeResults, finalOutputs, durationMs }
    Service->>Repo: create(executionRecord)
    Repo-->>Service: saved execution record
    Service-->>Server: { execution, result }
    Server-->>API: 200 OK (JSON)
    API-->>UI: Execution outcome
    UI->>UI: Animate nodes + render ExecutionLog + refresh History
  end
```

---

## 3. Sequence Diagram — Form Trigger Submission

```mermaid
sequenceDiagram
  actor User
  participant Modal as FormRunnerModal
  participant Server as appServer
  participant Service as WorkflowService
  participant Nodes as nodes.js (validateFormSubmission)
  participant Engine as workflowEngine.js

  User->>Modal: Open Form & Fill Fields
  Modal->>Nodes: Client pre-validation
  Modal->>Server: POST /api/forms/:workflowId/submit
  Server->>Service: submitForm(workflowId, user, body)
  Service->>Service: assertCanRead(workflow, user)
  Service->>Nodes: validateFormSubmission(fields, values)
  alt Invalid form values
    Service-->>Server: HttpError(400, fieldErrors)
    Server-->>Modal: 400 Bad Request + validation details
  else Valid submission
    Service->>Engine: executeWorkflow(graph, { formData })
    Engine-->>Service: Execution result
    Service-->>Server: 200 OK { execution, result }
    Server-->>Modal: Display success & update Canvas/History
  end
```

---

## 4. Class Diagram — Backend & Engine Architecture

```mermaid
classDiagram
  class WorkflowService {
    -workflowRepo: WorkflowRepository
    -executionRepo: ExecutionRepository
    +listWorkflows(user)
    +createWorkflow(user, payload)
    +updateWorkflow(id, user, payload)
    +deleteWorkflow(id, user)
    +executeSavedWorkflow(id, user)
    +executeAndRecord(params)
    +submitForm(workflowId, user, body)
    +listExecutions(user, filters)
  }

  class WorkflowRepository {
    <<interface>>
    +listByOwner(ownerId)
    +findById(workflowId)
    +create(data)
    +update(workflowId, patch)
    +delete(workflowId)
  }

  class ExecutionRepository {
    <<interface>>
    +create(record)
    +listByOwner(ownerId, filters)
    +findById(executionId)
  }

  class FileWorkflowRepository
  class InMemoryWorkflowRepository
  class SupabaseWorkflowRepository
  class FileExecutionRepository
  class InMemoryExecutionRepository
  class SupabaseExecutionRepository

  WorkflowRepository <|.. FileWorkflowRepository
  WorkflowRepository <|.. InMemoryWorkflowRepository
  WorkflowRepository <|.. SupabaseWorkflowRepository

  ExecutionRepository <|.. FileExecutionRepository
  ExecutionRepository <|.. InMemoryExecutionRepository
  ExecutionRepository <|.. SupabaseExecutionRepository

  WorkflowService --> WorkflowRepository
  WorkflowService --> ExecutionRepository
```

---

## 5. Database Entity-Relationship Diagram (Supabase PostgreSQL)

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "1:1 id"
  AUTH_USERS ||--o{ WORKFLOWS : "owns (owner_id)"
  AUTH_USERS ||--o{ EXECUTION_HISTORY : "owns (owner_id)"
  WORKFLOWS ||--o{ EXECUTION_HISTORY : "tracks (workflow_id)"

  PROFILES {
    uuid id PK
    text email
    text full_name
    text role
    timestamptz created_at
    timestamptz updated_at
  }

  WORKFLOWS {
    uuid id PK
    uuid owner_id FK
    text name
    text description
    jsonb graph
    boolean is_public
    timestamptz created_at
    timestamptz updated_at
  }

  EXECUTION_HISTORY {
    uuid id PK
    uuid workflow_id FK
    text workflow_name
    uuid owner_id FK
    text trigger_type
    text status
    timestamptz started_at
    timestamptz completed_at
    integer duration_ms
    jsonb input_payload
    jsonb final_outputs
    jsonb logs
    text error_message
  }
```
