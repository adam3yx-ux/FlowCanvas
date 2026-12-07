# FlowCanvas — Deployment Guide

> **Note:** FlowCanvas is prepared for deployment, **not yet deployed** to a live URL. Do not claim a live deployment URL until Adam or the team deploys and verifies `/api/health`.

---

## 1. Recommended Hosting Architecture

Because FlowCanvas is a **single unified Node.js server** (`server.js`) that serves both the static frontend (`public/`) and the REST API (`/api/*`) using zero external runtime dependencies:

- **Application Hosting (Frontend + Backend API):** **Render** (Web Service), **Railway**, or **Fly.io** running Node.js 20+ (`npm start`).
- **Database & Authentication (once Adam connects Supabase):** **Supabase Managed PostgreSQL + Supabase Auth**.

### Why this architecture fits best:
1. Same-origin serving (`https://your-app.onrender.com/` + `/api/*`) avoids CORS complexity.
2. Zero build step or bundler overhead.
3. Built-in healthcheck endpoint at `GET /api/health`.

---

## 2. Required Environment Variables

| Variable | Required? | Default | Description |
|---|---|---|---|
| `PORT` | In cloud PaaS (auto-set by Render/Railway) | `3000` | HTTP port to bind |
| `HOST` | Yes for cloud containers (`0.0.0.0`) | `127.0.0.1` | Network interface (`0.0.0.0` in production) |
| `AUTH_MODE` | Yes in production | `demo` | Set to `supabase` for real multi-user auth |
| `STORAGE_DRIVER` | Yes in production | `file` | Set to `supabase` for persistent cloud DB |
| `DATA_DIR` | Only if `STORAGE_DRIVER=file` | `./data` | Local JSON folder path |
| `SUPABASE_URL` | Required for Supabase mode | `""` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Required for Supabase mode | `""` | Supabase anon public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional server-side admin key | `""` | Never expose to browser |

---

## 3. Exact Deployment Steps (e.g. Render Web Service)

1. Push the repository (with `main` passing GitHub Actions CI) to GitHub.
2. Create a new **Web Service** on Render connected to the GitHub repository.
3. Configure service settings:
   - **Runtime:** Node
   - **Build Command:** `npm ci`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
4. Set Environment Variables in the platform dashboard:
   - `HOST=0.0.0.0`
   - `AUTH_MODE=supabase` (after Adam completes Supabase UI integration; or `demo` for temporary classroom preview)
   - `STORAGE_DRIVER=supabase` (after Adam completes Supabase DB setup)
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY` (as secret env vars)
5. Deploy and verify:
   - Visit `https://<your-deployed-domain>/api/health` and confirm `{ "ok": true }`.
   - Visit `https://<your-deployed-domain>/` and run the canonical workflow demo.

---

## 4. Remaining Manual Actions Before Public Production Release

1. Adam creates the Supabase project and applies `001_initial_schema.sql` and `002_rls_policies.sql`.
2. Adam connects the frontend sign-in flow in `public/js/` to send real Supabase JWT tokens.
3. Team merges all feature branches via PRs with passing CI.
4. Adam sets secrets on the hosting platform and verifies live `/api/health` and multi-user workflows.
