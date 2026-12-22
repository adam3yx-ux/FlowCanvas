/**
 * FlowCanvas - Frontend API Client
 *
 * Centralizes communication with the backend REST API and attaches the active
 * authentication identity (Demo User ID in demo mode, or Bearer JWT when Supabase is connected).
 */

export class ApiClient {
  constructor() {
    this.demoUserId = localStorage.getItem('flowcanvas_demo_user') || 'user-adam';
    this.accessToken = null;
    this.authMode = 'demo';
  }

  setDemoUser(userId) {
    this.demoUserId = userId;
    localStorage.setItem('flowcanvas_demo_user', userId);
  }

  setAccessToken(token) {
    this.accessToken = token;
  }

  buildHeaders(extra = {}) {
    const headers = { ...extra };
    if (this.authMode === 'supabase' && this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    } else if (this.demoUserId) {
      headers['X-Demo-User-Id'] = this.demoUserId;
    }
    return headers;
  }

  async requestJson(url, options = {}) {
    const res = await fetch(url, {
      ...options,
      headers: this.buildHeaders({
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {})
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  async getSession() {
    const data = await this.requestJson('/api/auth/session');
    this.authMode = data.authMode || 'demo';
    return data;
  }

  async listWorkflows() {
    return this.requestJson('/api/workflows');
  }

  async getWorkflow(id) {
    return this.requestJson(`/api/workflows/${encodeURIComponent(id)}`);
  }

  async createWorkflow(payload) {
    return this.requestJson('/api/workflows', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async updateWorkflow(id, payload) {
    return this.requestJson(`/api/workflows/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  }

  async deleteWorkflow(id) {
    return this.requestJson(`/api/workflows/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  }

  async executeGraph({ workflowId = null, workflowName = 'Canvas Workflow', graph, triggerType = 'manual', formData = null }) {
    return this.requestJson('/api/execute', {
      method: 'POST',
      body: JSON.stringify({ workflowId, workflowName, graph, triggerType, formData })
    });
  }

  async submitForm(workflowId, payload) {
    const targetId = workflowId || 'draft';
    return this.requestJson(`/api/forms/${encodeURIComponent(targetId)}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async listExecutions(workflowId = null, limit = 50) {
    const params = new URLSearchParams({ limit: String(limit) });
    if (workflowId) params.set('workflowId', workflowId);
    return this.requestJson(`/api/executions?${params.toString()}`);
  }

  async downloadCsv(urlPath, fallbackFilename) {
    const res = await fetch(urlPath, {
      headers: this.buildHeaders()
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `CSV export failed (${res.status})`);
    }
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = fallbackFilename;
    a.click();
    URL.revokeObjectURL(objUrl);
  }
}
