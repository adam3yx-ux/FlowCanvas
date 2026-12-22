/**
 * FlowCanvas - Execution History & CSV Export Panel
 */

export class HistoryPanel {
  constructor(containerEl, { onInspectExecution, onExportAllCsv, onExportSingleCsv, onRefresh }) {
    this.container = containerEl;
    this.onInspectExecution = onInspectExecution;
    this.onExportAllCsv = onExportAllCsv;
    this.onExportSingleCsv = onExportSingleCsv;
    this.onRefresh = onRefresh;
    this.executions = [];
    this.render([]);
  }

  render(executions = [], errorMsg = null) {
    this.executions = executions;

    if (errorMsg) {
      this.container.innerHTML = `
        <div class="history-toolbar">
          <span class="trace-section-title" style="margin:0;">Execution History</span>
          <button type="button" class="btn-mini" id="btn-refresh-history">↻ Retry</button>
        </div>
        <div class="error-banner" style="margin-top:10px;">
          <div class="error-banner-header">Unable to load history</div>
          <div style="font-size:12px;">${this.escapeHtml(errorMsg)}</div>
        </div>
      `;
      this.container.querySelector('#btn-refresh-history')?.addEventListener('click', () => this.onRefresh?.());
      return;
    }

    const listHtml = executions.length === 0
      ? `<div class="log-placeholder"><p>No executions recorded yet for this user. Run a workflow or submit a form to create history.</p></div>`
      : executions.map(exec => {
          const statusClass = exec.status === 'success' ? 'badge-success' : 'badge-error';
          const statusLabel = exec.status === 'success' ? '✓ Success' : exec.status === 'validation_error' ? '✕ Invalid' : '✕ Failed';
          const triggerLabel = exec.triggerType === 'form' ? '📝 Form' : '▶ Manual';
          const started = exec.startedAt ? new Date(exec.startedAt).toLocaleString() : '';
          const outputText = this.summarizeOutputs(exec.finalOutputs, exec.error);

          return `
            <div class="history-item-card" data-exec-id="${this.escapeHtml(exec.id)}">
              <div class="history-item-top">
                <strong class="history-wf-name">${this.escapeHtml(exec.workflowName || 'Workflow')}</strong>
                <span class="status-badge ${statusClass}">${statusLabel}</span>
              </div>
              <div class="history-item-meta">
                <span class="badge-subtle">${triggerLabel}</span>
                <span>${exec.durationMs ?? 0}ms</span>
                <span>${this.escapeHtml(started)}</span>
              </div>
              <div class="history-item-summary">${this.escapeHtml(outputText)}</div>
              <div class="history-item-actions">
                <button type="button" class="btn-mini" data-action="inspect" data-exec-id="${this.escapeHtml(exec.id)}">View Trace</button>
                <button type="button" class="btn-mini" data-action="csv" data-exec-id="${this.escapeHtml(exec.id)}">⬇ CSV Trace</button>
              </div>
            </div>
          `;
        }).join('');

    this.container.innerHTML = `
      <div class="history-toolbar">
        <span class="trace-section-title" style="margin:0;">Execution History (${executions.length})</span>
        <div style="display:flex; gap:6px;">
          <button type="button" class="btn-mini" id="btn-refresh-history" title="Refresh history">↻</button>
          <button type="button" class="btn-mini btn-mini-primary" id="btn-export-all-csv" ${executions.length === 0 ? 'disabled' : ''} title="Export all execution summaries to CSV">⬇ Export All CSV</button>
        </div>
      </div>
      <div class="history-list">
        ${listHtml}
      </div>
    `;

    this.container.querySelector('#btn-refresh-history')?.addEventListener('click', () => this.onRefresh?.());
    this.container.querySelector('#btn-export-all-csv')?.addEventListener('click', () => this.onExportAllCsv?.());

    this.container.querySelectorAll('[data-action="inspect"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const exec = this.executions.find(e => e.id === btn.dataset.execId);
        if (exec && this.onInspectExecution) this.onInspectExecution(exec);
      });
    });

    this.container.querySelectorAll('[data-action="csv"]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (this.onExportSingleCsv) this.onExportSingleCsv(btn.dataset.execId);
      });
    });
  }

  summarizeOutputs(finalOutputs, error) {
    if (error) return `Error: ${error}`;
    const entries = Object.values(finalOutputs || {});
    if (entries.length === 0) return 'Completed (no active Output node)';
    return entries.map(e => `${e.title || 'Output'}: ${JSON.stringify(e.value)}`).join(' | ');
  }

  escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
