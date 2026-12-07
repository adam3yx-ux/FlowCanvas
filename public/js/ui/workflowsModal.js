/**
 * FlowCanvas - My Workflows Modal (User-Owned Persistence UI)
 */

export class WorkflowsModal {
  constructor(modalRootEl, { onSaveNew, onUpdateExisting, onLoadWorkflow, onDeleteWorkflow }) {
    this.root = modalRootEl;
    this.onSaveNew = onSaveNew;
    this.onUpdateExisting = onUpdateExisting;
    this.onLoadWorkflow = onLoadWorkflow;
    this.onDeleteWorkflow = onDeleteWorkflow;
  }

  open({ workflows = [], currentWorkflowId = null, currentWorkflowName = 'My Workflow', currentUser = null }) {
    const userLabel = currentUser ? `${currentUser.name} (${currentUser.id})` : 'Current User';

    const listHtml = workflows.length === 0
      ? `<div class="log-placeholder"><p>No saved workflows found for <b>${this.escapeHtml(userLabel)}</b>. Save your current canvas below!</p></div>`
      : workflows.map(wf => {
          const isCurrent = wf.id === currentWorkflowId;
          const updated = wf.updatedAt ? new Date(wf.updatedAt).toLocaleString() : '';
          const nodeCount = Array.isArray(wf.graph?.nodes) ? wf.graph.nodes.length : 0;
          return `
            <div class="saved-wf-row ${isCurrent ? 'active-wf' : ''}">
              <div class="saved-wf-info">
                <div class="saved-wf-title">
                  ${this.escapeHtml(wf.name)}
                  ${isCurrent ? '<span class="badge-subtle" style="color:#4f46e5;">Active</span>' : ''}
                </div>
                <div class="saved-wf-meta">${nodeCount} node(s) • Updated ${this.escapeHtml(updated)}</div>
              </div>
              <div class="saved-wf-actions">
                <button type="button" class="btn-mini btn-mini-primary" data-load-id="${this.escapeHtml(wf.id)}">Load</button>
                <button type="button" class="btn-mini btn-mini-danger" data-del-id="${this.escapeHtml(wf.id)}">Delete</button>
              </div>
            </div>
          `;
        }).join('');

    this.root.innerHTML = `
      <div class="modal-backdrop" id="wf-modal-backdrop">
        <div class="modal-card modal-card-wide">
          <div class="modal-header">
            <div>
              <h3>💾 My Saved Workflows</h3>
              <p class="modal-subtitle">Owner: ${this.escapeHtml(userLabel)}</p>
            </div>
            <button type="button" class="modal-close-btn" id="btn-close-wf-modal">&times;</button>
          </div>
          <div class="modal-body">
            <div class="save-box">
              <div class="form-group" style="margin-bottom:8px;">
                <label class="form-label" for="inp-save-wf-name">Save Current Canvas As</label>
                <div style="display:flex; gap:8px;">
                  <input type="text" id="inp-save-wf-name" class="form-input" value="${this.escapeHtml(currentWorkflowName)}" placeholder="Workflow name..." />
                  <button type="button" class="btn btn-primary" id="btn-save-as-new">Save New</button>
                  ${currentWorkflowId ? `<button type="button" class="btn btn-secondary" id="btn-update-current">Overwrite Active</button>` : ''}
                </div>
              </div>
              <div id="wf-modal-feedback" style="display:none; margin-top:8px;"></div>
            </div>
            <hr class="inspector-divider" />
            <div class="trace-section-title">Saved Workflows (${workflows.length})</div>
            <div class="saved-wf-list">${listHtml}</div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" id="btn-cancel-wf-modal">Close</button>
          </div>
        </div>
      </div>
    `;

    this.bindEvents(currentWorkflowId);
    this.root.style.display = 'block';
  }

  bindEvents(currentWorkflowId) {
    const close = () => {
      this.root.style.display = 'none';
      this.root.innerHTML = '';
    };

    this.root.querySelector('#btn-close-wf-modal')?.addEventListener('click', close);
    this.root.querySelector('#btn-cancel-wf-modal')?.addEventListener('click', close);
    this.root.querySelector('#wf-modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'wf-modal-backdrop') close();
    });

    const nameInput = this.root.querySelector('#inp-save-wf-name');
    const feedback = this.root.querySelector('#wf-modal-feedback');

    const showFeedback = (msg, isErr = false) => {
      feedback.style.display = 'block';
      feedback.className = isErr ? 'error-banner' : 'info-callout';
      feedback.textContent = msg;
    };

    this.root.querySelector('#btn-save-as-new')?.addEventListener('click', async () => {
      const name = nameInput.value.trim();
      if (!name) {
        showFeedback('Please enter a workflow name.', true);
        return;
      }
      try {
        await this.onSaveNew(name);
        close();
      } catch (err) {
        showFeedback(err.message, true);
      }
    });

    this.root.querySelector('#btn-update-current')?.addEventListener('click', async () => {
      const name = nameInput.value.trim();
      if (!name) {
        showFeedback('Please enter a workflow name.', true);
        return;
      }
      try {
        await this.onUpdateExisting(currentWorkflowId, name);
        close();
      } catch (err) {
        showFeedback(err.message, true);
      }
    });

    this.root.querySelectorAll('[data-load-id]').forEach(btn => {
      btn.addEventListener('click', async () => {
        try {
          await this.onLoadWorkflow(btn.dataset.loadId);
          close();
        } catch (err) {
          showFeedback(err.message, true);
        }
      });
    });

    this.root.querySelectorAll('[data-del-id]').forEach(btn => {
      btn.addEventListener('click', async () => {
        try {
          await this.onDeleteWorkflow(btn.dataset.delId);
          close();
        } catch (err) {
          showFeedback(err.message, true);
        }
      });
    });
  }

  escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
