/**
 * FlowCanvas - Form Trigger Runner Modal
 *
 * Dynamically renders an interactive form from the active workflow's
 * Form Trigger (or Input) nodes, validates input values, submits to the
 * server `/api/forms/:workflowId/submit`, and displays clear success/error states.
 */

import { NODE_TYPES, validateFormSubmission } from '../engine/nodes.js';

export class FormRunnerModal {
  constructor(modalRootEl, { onSubmitForm }) {
    this.root = modalRootEl;
    this.onSubmitForm = onSubmitForm;
    this.currentDef = null;
  }

  extractFormDef(graph) {
    const nodes = Array.isArray(graph?.nodes) ? graph.nodes : [];
    const formTriggers = nodes.filter(n => n.type === NODE_TYPES.FORM_TRIGGER);

    if (formTriggers.length > 0) {
      const primary = formTriggers[0];
      return {
        sourceType: 'form_trigger',
        formTitle: primary.config?.formTitle || primary.title || 'Workflow Form Trigger',
        fields: Array.isArray(primary.config?.fields) ? primary.config.fields : []
      };
    }

    const inputNodes = nodes.filter(n => n.type === NODE_TYPES.INPUT);
    if (inputNodes.length > 0) {
      return {
        sourceType: 'input_nodes',
        formTitle: 'Workflow Input Parameters',
        fields: inputNodes.map(n => ({
          name: n.id,
          label: n.title || n.id,
          type: n.config?.valueType === 'text' ? 'text' : 'number',
          required: true,
          defaultValue: n.config?.value ?? ''
        }))
      };
    }

    return { sourceType: 'none', formTitle: 'No Form Fields', fields: [] };
  }

  open(graph, workflowName = 'Workflow') {
    const def = this.extractFormDef(graph);
    this.currentDef = def;

    if (def.fields.length === 0) {
      this.root.innerHTML = `
        <div class="modal-backdrop" id="form-modal-backdrop">
          <div class="modal-card">
            <div class="modal-header">
              <h3>📝 Form Trigger</h3>
              <button type="button" class="modal-close-btn" id="btn-close-form-modal">&times;</button>
            </div>
            <div class="modal-body">
              <div class="info-callout">
                <strong>No Form Trigger or Input Node Found</strong>
                <p>Add a <b>Form Trigger</b> node (or an <b>Input</b> node) to the canvas first to generate a submission form.</p>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" id="btn-cancel-form-modal">Close</button>
            </div>
          </div>
        </div>
      `;
      this.bindClose();
      this.root.style.display = 'block';
      return;
    }

    const fieldsHtml = def.fields.map(field => {
      const name = this.escapeHtml(field.name);
      const label = this.escapeHtml(field.label || field.name);
      const reqMark = field.required ? '<span style="color:#ef4444;">*</span>' : '';
      const defVal = field.defaultValue ?? '';

      if (field.type === 'boolean') {
        const checked = defVal === true || defVal === 'true' ? 'checked' : '';
        return `
          <div class="form-group">
            <label class="checkbox-inline" for="form-runner-${name}">
              <input type="checkbox" id="form-runner-${name}" name="${name}" ${checked} />
              <strong>${label}</strong> ${reqMark}
            </label>
            <small class="form-help field-error" data-error-for="${name}" style="display:none;color:#dc2626;"></small>
          </div>
        `;
      }

      return `
        <div class="form-group">
          <label class="form-label" for="form-runner-${name}">${label} ${reqMark}</label>
          <input
            type="${field.type === 'number' ? 'number' : 'text'}"
            step="any"
            id="form-runner-${name}"
            name="${name}"
            class="form-input"
            value="${this.escapeHtml(String(defVal))}"
            placeholder="Enter ${label}..."
          />
          <small class="form-help field-error" data-error-for="${name}" style="display:none;color:#dc2626;"></small>
        </div>
      `;
    }).join('');

    this.root.innerHTML = `
      <div class="modal-backdrop" id="form-modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <div>
              <h3>📝 ${this.escapeHtml(def.formTitle)}</h3>
              <p class="modal-subtitle">Workflow: ${this.escapeHtml(workflowName)}</p>
            </div>
            <button type="button" class="modal-close-btn" id="btn-close-form-modal">&times;</button>
          </div>
          <form id="form-runner-form">
            <div class="modal-body">
              <div id="form-runner-feedback" style="display:none; margin-bottom:12px;"></div>
              ${fieldsHtml}
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" id="btn-cancel-form-modal">Cancel</button>
              <button type="submit" class="btn btn-primary" id="btn-submit-form-runner">▶ Submit & Run Workflow</button>
            </div>
          </form>
        </div>
      </div>
    `;

    this.bindClose();

    const form = this.root.querySelector('#form-runner-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      await this.handleSubmit(form);
    });

    this.root.style.display = 'block';
  }

  async handleSubmit(form) {
    const rawValues = {};
    for (const field of this.currentDef.fields) {
      const input = form.querySelector(`[name="${CSS.escape(field.name)}"]`);
      if (!input) continue;
      if (field.type === 'boolean') {
        rawValues[field.name] = input.checked;
      } else {
        rawValues[field.name] = input.value;
      }
    }

    // Clear previous field errors
    form.querySelectorAll('[data-error-for]').forEach(el => {
      el.style.display = 'none';
      el.textContent = '';
    });

    // Client-side validation (server validates again!)
    const validation = validateFormSubmission(this.currentDef.fields, rawValues);
    const feedback = this.root.querySelector('#form-runner-feedback');

    if (!validation.valid) {
      for (const [fname, msg] of Object.entries(validation.fieldErrors)) {
        const errEl = form.querySelector(`[data-error-for="${CSS.escape(fname)}"]`);
        if (errEl) {
          errEl.textContent = msg;
          errEl.style.display = 'block';
        }
      }
      feedback.style.display = 'block';
      feedback.className = 'error-banner';
      feedback.innerHTML = `<div class="error-banner-header">Please fix form validation errors:</div><ul class="error-list">${validation.errors.map(e => `<li>${this.escapeHtml(e)}</li>`).join('')}</ul>`;
      return;
    }

    const submitBtn = this.root.querySelector('#btn-submit-form-runner');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Running...';

    try {
      const outcome = await this.onSubmitForm(rawValues);
      if (outcome?.result?.success) {
        feedback.style.display = 'block';
        feedback.className = 'final-output-banner';
        const outputs = Object.values(outcome.result.finalOutputs || {});
        const summary = outputs.length > 0
          ? outputs.map(o => `${o.title}: ${JSON.stringify(o.value)}`).join(', ')
          : 'Completed successfully';
        feedback.innerHTML = `<div class="output-banner-title">✓ Form Trigger Executed</div><div style="font-size:13px;font-weight:600;color:#1e293b;">${this.escapeHtml(summary)}</div>`;
      } else {
        feedback.style.display = 'block';
        feedback.className = 'error-banner';
        const errText = outcome?.result?.error || outcome?.result?.errors?.join(' | ') || 'Workflow failed.';
        feedback.innerHTML = `<div class="error-banner-header">Execution Failed</div><div>${this.escapeHtml(errText)}</div>`;
      }
    } catch (err) {
      feedback.style.display = 'block';
      feedback.className = 'error-banner';
      const errMsgs = err.data?.errors || [err.message];
      feedback.innerHTML = `<div class="error-banner-header">Submission Error</div><ul class="error-list">${errMsgs.map(m => `<li>${this.escapeHtml(m)}</li>`).join('')}</ul>`;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = '▶ Submit & Run Workflow';
    }
  }

  bindClose() {
    const close = () => {
      this.root.style.display = 'none';
      this.root.innerHTML = '';
    };
    this.root.querySelector('#btn-close-form-modal')?.addEventListener('click', close);
    this.root.querySelector('#btn-cancel-form-modal')?.addEventListener('click', close);
    this.root.querySelector('#form-modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'form-modal-backdrop') close();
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
