# FlowCanvas — Supabase Database & Authentication Integration Guide

**Owner:** Adam Abdelazim (Team Leader)  
**Status:** Schema, Migrations, RLS Policies, Auth Middleware, and Repository Skeleton Prepared — **Awaiting Live Supabase Project Connection**

---

## 1. Current Boundary & Architecture

FlowCanvas is already decoupled from storage and authentication internals:

- **Auth Boundary:** [`src/auth/authMiddleware.js`](../src/auth/authMiddleware.js) (`resolveAuthUser`)
  - When `AUTH_MODE=demo`, it reads `X-Demo-User-Id` for local multi-user testing.
  - When `AUTH_MODE=supabase`, it verifies `Authorization: Bearer <access_token>` against Supabase Auth (`GET ${SUPABASE_URL}/auth/v1/user`) and returns `401` on invalid tokens or `503` if keys are missing.
- **Persistence Boundary:**
  - [`src/repositories/workflowRepository.js`](../src/repositories/workflowRepository.js)
  - [`src/repositories/executionRepository.js`](../src/repositories/executionRepository.js)
  - [`src/repositories/supabaseRepository.js`](../src/repositories/supabaseRepository.js) (`SupabaseWorkflowRepository` & `SupabaseExecutionRepository`)

---

## 2. Database Schema & Relationships

```
auth.users (Supabase Auth)
   ├── 1:1 ──> public.profiles (id PK/FK -> auth.users.id)
   ├── 1:N ──> public.workflows (owner_id FK -> auth.users.id)
   └── 1:N ──> public.execution_history (owner_id FK -> auth.users.id)
                   └── N:1 ──> public.workflows (workflow_id FK -> workflows.id, ON DELETE SET NULL)
```

---

## 3. Step-by-Step Setup for Adam

### Step 1: Create a Supabase Project
1. Sign in at Supabase and create a new project named `flowcanvas`.
2. Wait for the PostgreSQL database to finish provisioning.

### Step 2: Apply SQL Migrations
Open **SQL Editor** in the Supabase Dashboard and run these two files in order:
1. [`supabase/migrations/001_initial_schema.sql`](../supabase/migrations/001_initial_schema.sql) — Creates `profiles`, `workflows`, `execution_history`, indexes, `updated_at` triggers, and the `on_auth_user_created` profile trigger.
2. [`supabase/migrations/002_rls_policies.sql`](../supabase/migrations/002_rls_policies.sql) — Enables Row Level Security (`RLS`) on all three tables and enforces `auth.uid() = owner_id`.

### Step 3: Collect Project Keys (Never Commit to Git!)
In **Project Settings → API**, copy:
- Project URL → `SUPABASE_URL`
- `anon` public key → `SUPABASE_ANON_KEY`
- `service_role` secret key (server-only, optional if passing user JWTs) → `SUPABASE_SERVICE_ROLE_KEY`

### Step 4: Configure Local Environment
Create a local `.env` file (already gitignored) from `.env.example`:
```env
PORT=3000
HOST=127.0.0.1
AUTH_MODE=supabase
STORAGE_DRIVER=supabase
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

### Step 5: Connect Frontend Sign-In & Pass Access Token
Currently, `public/js/apiClient.js` supports `setAccessToken(token)` when `authMode === 'supabase'`. Adam should:
1. Add a Login / Sign Up modal in `public/index.html` + `public/js/app.js` using Supabase Auth REST (`/auth/v1/signup`, `/auth/v1/token?grant_type=password`) or `@supabase/supabase-js` via CDN/npm.
2. Call `this.api.setAccessToken(session.access_token)` after sign-in.
3. Pass the user's JWT from `req.headers.authorization` into `SupabaseWorkflowRepository` / `SupabaseExecutionRepository` methods so PostgreSQL RLS validates `auth.uid()` directly on every query!

### Step 6: Verify Multi-User Isolation Against Real Supabase
1. Create two real test accounts (`userA@example.com` and `userB@example.com`).
2. Sign in as User A, create a workflow, and verify it appears in `public.workflows` with `owner_id = User A UUID`.
3. Sign in as User B, attempt `GET /api/workflows/<userA_workflow_id>`, and verify **403 Forbidden** (backend) and **0 rows** (Supabase RLS).
4. Execute a workflow as User A and confirm a row is created in `public.execution_history`.
