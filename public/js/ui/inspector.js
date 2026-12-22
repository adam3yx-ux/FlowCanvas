/**
 * FlowCanvas - Node Properties Inspector (Right Panel)
 */

import { NODE_SCHEMAS, NODE_TYPES, MAX_LOOP_ITERATIONS } from '../engine/nodes.js';

export class NodeInspector {
  constructor(containerEl, onUpdateNode, onDeleteNode, options = {}) {
    this.container = containerEl;
    this.onUpdateNode = onUpdateNode;
    this.onDeleteNode = onDeleteNode;
    this.onOpenFormRunner = options.onOpenFormRunner || null;
    this.currentNode = null;
    this.renderEmpty();
  }

  renderEmpty() {
    this.currentNode = null;
    this.container.innerHTML = `
      <div class="inspector-empty-state">
        <div class="empty-icon">⚙️</div>
        <h4>No Node Selected</h4>
        <p>Select any node on the canvas to configure its properties and view execution details.</p>
      </div>
    `;
  }

  inspect(node) {
    if (!node) {
      this.renderEmpty();
      return;
    }

    this.currentNode = node;
    const schema = NODE_SCHEMAS[node.type] || {};

    this.container.innerHTML = `
      <div class="inspector-header">
        <div class="inspector-header-info">
          <span class="node-type-badge" style="background-color: ${schema.badgeColor}20; color: ${schema.badgeColor}; border: 1px solid ${schema.badgeColor}50;">
            ${schema.name}
          </span>
          <h3 class="inspector-title">${this.escapeHtml(node.title || schema.name)}</h3>
        </div>
        <button class="btn-delete-node" id="inspector-btn-delete" title="Delete this node">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          Delete
        </button>
      </div>

      <div class="inspector-body">
        <div class="form-group">
          <label class="form-label" for="inp-node-title">Node Label</label>
          <input type="text" id="inp-node-title" class="form-input" value="${this.escapeHtml(node.title || '')}" placeholder="Label..." />
        </div>

        <hr class="inspector-divider" />

        <div id="type-specific-config">
          ${this.renderTypeSpecificForm(node)}
        </div>
      </div>
    `;

    const titleInput = this.container.querySelector('#inp-node-title');
    titleInput.addEventListener('input', (e) => {
      this.onUpdateNode(this.currentNode.id, null, e.target.value);
      const headerTitle = this.container.querySelector('.inspector-title');
      if (headerTitle) headerTitle.textContent = e.target.value || schema.name;
    });

    const deleteBtn = this.container.querySelector('#inspector-btn-delete');
    deleteBtn.addEventListener('click', () => {
      if (this.onDeleteNode && this.currentNode) {
        this.onDeleteNode(this.currentNode.id);
      }
    });

    this.bindTypeSpecificEvents(node);
  }

  renderTypeSpecificForm(node) {
    const config = node.config || {};

    switch (node.type) {
      case NODE_TYPES.START:
        return `
          <div class="info-callout">
            <strong>Start Trigger</strong>
            <p>This node kicks off the workflow execution sequence. No configuration required.</p>
          </div>
        `;

      case NODE_TYPES.INPUT: {
        const isNum = (config.valueType || 'number') === 'number';
        return `
          <div class="form-group">
            <label class="form-label" for="inp-input-type">Data Type</label>
            <select id="inp-input-type" class="form-select">
              <option value="number" ${isNum ? 'selected' : ''}>Number</option>
              <option value="text" ${!isNum ? 'selected' : ''}>Text (String)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="inp-input-value">Input Value</label>
            <input
              type="${isNum ? 'number' : 'text'}"
              id="inp-input-value"
              class="form-input"
              value="${this.escapeHtml(String(config.value ?? 10))}"
              placeholder="Enter initial value..."
            />
            <small class="form-help">This value is emitted to all downstream nodes.</small>
          </div>
        `;
      }

      case NODE_TYPES.FORM_TRIGGER: {
        const fields = Array.isArray(config.fields) ? config.fields : [];
        return `
          <div class="form-group">
            <label class="form-label" for="inp-form-title">Form Title</label>
            <input
              type="text"
              id="inp-form-title"
              class="form-input"
              value="${this.escapeHtml(config.formTitle || 'Workflow Submission Form')}"
            />
          </div>
          <div class="form-group">
            <div class="fields-header-row">
              <label class="form-label" style="margin-bottom:0;">Form Fields</label>
              <button type="button" class="btn-mini" id="btn-add-form-field">+ Add Field</button>
            </div>
            <div class="form-fields-editor" id="form-fields-editor">
              ${fields.map((f, idx) => this.renderFormFieldRow(f, idx)).join('')}
            </div>
          </div>
          <button type="button" class="btn btn-primary" id="btn-inspector-open-form" style="width:100%; justify-content:center; margin-top:8px;">
            📝 Open Form & Submit Data
          </button>
        `;
      }

      case NODE_TYPES.TRANSFORM: {
        const op = config.operation || 'multiply';
        const isTextOp = op === 'uppercase' || op === 'lowercase' || op === 'trim';
        return `
          <div class="form-group">
            <label class="form-label" for="inp-transform-op">Transform Operation</label>
            <select id="inp-transform-op" class="form-select">
              <option value="multiply" ${op === 'multiply' ? 'selected' : ''}>Multiply by a number (×)</option>
              <option value="add" ${op === 'add' ? 'selected' : ''}>Add a number (+)</option>
              <option value="uppercase" ${op === 'uppercase' ? 'selected' : ''}>Convert text to UPPERCASE</option>
              <option value="lowercase" ${op === 'lowercase' ? 'selected' : ''}>Convert text to lowercase</option>
              <option value="trim" ${op === 'trim' ? 'selected' : ''}>Trim whitespace</option>
            </select>
          </div>
          <div class="form-group" id="operand-group" style="${isTextOp ? 'display:none;' : ''}">
            <label class="form-label" for="inp-transform-operand">Operand</label>
            <input
              type="number"
              id="inp-transform-operand"
              class="form-input"
              value="${this.escapeHtml(this.displayNumber(config, 'operand', 2))}"
              step="any"
            />
            <small class="form-help">Value used in the calculation.</small>
            <small class="form-help field-error" style="display:none;color:#dc2626;" role="alert">Required: enter a number, or the workflow cannot run.</small>
          </div>
          <div class="form-group">
            <label class="form-label" for="inp-transform-field">Input Field (Optional)</label>
            <input
              type="text"
              id="inp-transform-field"
              class="form-input"
              value="${this.escapeHtml(config.inputField || '')}"
              placeholder="Leave blank for direct values"
            />
            <small class="form-help">Used when reading a specific field from a Form Trigger object.</small>
          </div>
        `;
      }

      case NODE_TYPES.MATH: {
        const op = config.operation || 'add';
        return `
          <div class="form-group">
            <label class="form-label" for="inp-math-op">Arithmetic Operation</label>
            <select id="inp-math-op" class="form-select">
              <option value="add" ${op === 'add' ? 'selected' : ''}>Addition (A + B)</option>
              <option value="subtract" ${op === 'subtract' ? 'selected' : ''}>Subtraction (A − B)</option>
              <option value="multiply" ${op === 'multiply' ? 'selected' : ''}>Multiplication (A × B)</option>
              <option value="divide" ${op === 'divide' ? 'selected' : ''}>Division (A ÷ B)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="inp-math-operand">Operand B (Default if Port B unconnected)</label>
            <input
              type="number"
              id="inp-math-operand"
              class="form-input"
              value="${this.escapeHtml(this.displayNumber(config, 'operand', 5))}"
              step="any"
            />
            <small class="form-help field-error" style="display:none;color:#dc2626;" role="alert">Required: enter a finite number (cannot divide by 0).</small>
          </div>
          <div class="form-group">
            <label class="form-label" for="inp-math-field">Input A Field (Optional)</label>
            <input
              type="text"
              id="inp-math-field"
              class="form-input"
              value="${this.escapeHtml(config.inputField || '')}"
              placeholder="e.g. amount"
            />
          </div>
        `;
      }

      case NODE_TYPES.CONDITION: {
        const opComp = config.operator || '>';
        return `
          <div class="form-group">
            <label class="form-label" for="inp-condition-op">Comparison Operator</label>
            <select id="inp-condition-op" class="form-select">
              <option value=">" ${opComp === '>' ? 'selected' : ''}>Greater than (&gt;)</option>
              <option value="<" ${opComp === '<' ? 'selected' : ''}>Less than (&lt;)</option>
              <option value=">=" ${opComp === '>=' ? 'selected' : ''}>Greater or equal (&gt;=)</option>
              <option value="<=" ${opComp === '<=' ? 'selected' : ''}>Less or equal (&lt;=)</option>
              <option value="==" ${opComp === '==' ? 'selected' : ''}>Equal to (==)</option>
              <option value="!=" ${opComp === '!=' ? 'selected' : ''}>Not equal (!=)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="inp-condition-threshold">Threshold Value</label>
            <input
              type="number"
              id="inp-condition-threshold"
              class="form-input"
              value="${this.escapeHtml(this.displayNumber(config, 'threshold', 15))}"
              step="any"
            />
            <small class="form-help">Value compared against incoming input data.</small>
            <small class="form-help field-error" style="display:none;color:#dc2626;" role="alert">Required: enter a number, or the workflow cannot run.</small>
          </div>
          <div class="form-group">
            <label class="form-label" for="inp-condition-field">Input Field (Optional)</label>
            <input
              type="text"
              id="inp-condition-field"
              class="form-input"
              value="${this.escapeHtml(config.inputField || '')}"
              placeholder="Leave blank for direct values"
            />
          </div>
          <div class="info-callout callout-condition">
            <strong>Branching Behavior:</strong>
            <p>• If condition evaluates to <b>True</b>, only the <span style="color:#10b981;font-weight:600;">True</span> branch executes.</p>
            <p>• If condition evaluates to <b>False</b>, only the <span style="color:#f59e0b;font-weight:600;">False</span> branch executes.</p>
          </div>
        `;
      }

      case NODE_TYPES.LOOP: {
        const mode = config.mode || 'repeat';
        const stepOp = config.stepOperation || 'add';
        return `
          <div class="form-group">
            <label class="form-label" for="inp-loop-mode">Loop Mode</label>
            <select id="inp-loop-mode" class="form-select">
              <option value="repeat" ${mode === 'repeat' ? 'selected' : ''}>Repeat N Times</option>
              <option value="forEach" ${mode === 'forEach' ? 'selected' : ''}>ForEach Item (List/CSV)</option>
            </select>
          </div>
          <div class="form-group" id="loop-iterations-group" style="${mode === 'forEach' ? 'display:none;' : ''}">
            <label class="form-label" for="inp-loop-iterations">Iterations (Max ${MAX_LOOP_ITERATIONS})</label>
            <input
              type="number"
              id="inp-loop-iterations"
              class="form-input"
              min="1"
              max="${MAX_LOOP_ITERATIONS}"
              value="${this.escapeHtml(this.displayNumber(config, 'iterations', 3))}"
            />
            <small class="form-help field-error" style="display:none;color:#dc2626;" role="alert">Safety limit: enter an integer between 1 and ${MAX_LOOP_ITERATIONS}.</small>
          </div>
          <div class="form-group">
            <label class="form-label" for="inp-loop-step-op">Built-in Step Operation (if Body port unused)</label>
            <select id="inp-loop-step-op" class="form-select">
              <option value="add" ${stepOp === 'add' ? 'selected' : ''}>Add Step Operand</option>
              <option value="multiply" ${stepOp === 'multiply' ? 'selected' : ''}>Multiply by Step Operand</option>
              <option value="none" ${stepOp === 'none' ? 'selected' : ''}>Pass Through</option>
            </select>
          </div>
          <div class="form-group" id="loop-step-operand-group" style="${stepOp === 'none' ? 'display:none;' : ''}">
            <label class="form-label" for="inp-loop-step-operand">Step Operand</label>
            <input
              type="number"
              id="inp-loop-step-operand"
              class="form-input"
              value="${this.escapeHtml(this.displayNumber(config, 'stepOperand', 1))}"
              step="any"
            />
          </div>
          <div class="info-callout">
            <strong>Infinite Loop Protection:</strong>
            <p>Loops are strictly bounded to ${MAX_LOOP_ITERATIONS} iterations and 500 total workflow steps.</p>
          </div>
        `;
      }

      case NODE_TYPES.OUTPUT:
        return `
          <div class="info-callout callout-output">
            <strong>Final Workflow Output</strong>
            <p>Receives and presents the result produced by the workflow.</p>
          </div>
        `;

      default:
        return '';
    }
  }

  renderFormFieldRow(field, index) {
    const type = field.type || 'text';
    return `
      <div class="field-editor-card" data-field-index="${index}">
        <div class="field-editor-top">
          <input type="text" class="form-input field-name-inp" placeholder="Field key (e.g. amount)" value="${this.escapeHtml(field.name || '')}" />
          <button type="button" class="btn-remove-field" data-remove-idx="${index}" title="Remove field">&times;</button>
        </div>
        <div class="field-editor-grid">
          <input type="text" class="form-input field-label-inp" placeholder="Label" value="${this.escapeHtml(field.label || '')}" />
          <select class="form-select field-type-inp">
            <option value="number" ${type === 'number' ? 'selected' : ''}>Number</option>
            <option value="text" ${type === 'text' ? 'selected' : ''}>Text</option>
            <option value="boolean" ${type === 'boolean' ? 'selected' : ''}>Boolean</option>
          </select>
        </div>
        <div class="field-editor-bottom">
          <input type="text" class="form-input field-default-inp" placeholder="Default value" value="${this.escapeHtml(String(field.defaultValue ?? ''))}" />
          <label class="checkbox-inline">
            <input type="checkbox" class="field-required-inp" ${field.required ? 'checked' : ''} />
            Required
          </label>
        </div>
      </div>
    `;
  }

  bindTypeSpecificEvents(node) {
    if (node.type === NODE_TYPES.INPUT) {
      const typeSel = this.container.querySelector('#inp-input-type');
      const valInput = this.container.querySelector('#inp-input-value');

      typeSel.addEventListener('change', (e) => {
        const newType = e.target.value;
        valInput.type = newType === 'number' ? 'number' : 'text';
        let parsedVal = valInput.value;
        if (newType === 'number' && !isNaN(Number(parsedVal))) {
          parsedVal = Number(parsedVal);
        }
        this.onUpdateNode(node.id, { valueType: newType, value: parsedVal });
      });

      valInput.addEventListener('input', (e) => {
        let val = e.target.value;
        if (typeSel.value === 'number') {
          val = val === '' ? '' : Number(val);
        }
        this.onUpdateNode(node.id, { value: val });
      });
    } else if (node.type === NODE_TYPES.FORM_TRIGGER) {
      const titleInput = this.container.querySelector('#inp-form-title');
      const editorEl = this.container.querySelector('#form-fields-editor');
      const addFieldBtn = this.container.querySelector('#btn-add-form-field');
      const openFormBtn = this.container.querySelector('#btn-inspector-open-form');

      const syncFieldsFromDom = () => {
        const cards = editorEl.querySelectorAll('.field-editor-card');
        const nextFields = Array.from(cards).map(card => ({
          name: card.querySelector('.field-name-inp').value.trim(),
          label: card.querySelector('.field-label-inp').value.trim(),
          type: card.querySelector('.field-type-inp').value,
          defaultValue: card.querySelector('.field-default-inp').value,
          required: card.querySelector('.field-required-inp').checked
        }));
        node.config = { ...node.config, fields: nextFields };
        this.onUpdateNode(node.id, { fields: nextFields });
      };

      titleInput.addEventListener('input', (e) => {
        this.onUpdateNode(node.id, { formTitle: e.target.value });
      });

      editorEl.addEventListener('input', syncFieldsFromDom);
      editorEl.addEventListener('change', syncFieldsFromDom);

      editorEl.addEventListener('click', (e) => {
        const removeBtn = e.target.closest('.btn-remove-field');
        if (!removeBtn) return;
        const idx = Number(removeBtn.dataset.removeIdx);
        const nextFields = (node.config.fields || []).filter((_, i) => i !== idx);
        this.onUpdateNode(node.id, { fields: nextFields });
        this.inspect(node);
      });

      addFieldBtn.addEventListener('click', () => {
        const existing = Array.isArray(node.config.fields) ? node.config.fields : [];
        const nextFields = [
          ...existing,
          {
            name: `field_${existing.length + 1}`,
            label: `Field ${existing.length + 1}`,
            type: 'text',
            required: false,
            defaultValue: ''
          }
        ];
        this.onUpdateNode(node.id, { fields: nextFields });
        this.inspect(node);
      });

      if (openFormBtn) {
        openFormBtn.addEventListener('click', () => {
          if (this.onOpenFormRunner) this.onOpenFormRunner();
        });
      }
    } else if (node.type === NODE_TYPES.TRANSFORM) {
      const opSel = this.container.querySelector('#inp-transform-op');
      const operandInput = this.container.querySelector('#inp-transform-operand');
      const operandGroup = this.container.querySelector('#operand-group');
      const fieldInput = this.container.querySelector('#inp-transform-field');

      opSel.addEventListener('change', (e) => {
        const op = e.target.value;
        operandGroup.style.display = (op === 'uppercase' || op === 'lowercase' || op === 'trim') ? 'none' : 'block';
        this.onUpdateNode(node.id, { operation: op });
      });

      this.toggleFieldError(operandInput, this.isMissing(node.config || {}, 'operand'));

      operandInput.addEventListener('input', (e) => {
        const operand = this.parseNumberField(e.target.value);
        this.toggleFieldError(operandInput, operand === undefined || Number.isNaN(operand));
        this.onUpdateNode(node.id, { operand });
      });

      fieldInput.addEventListener('input', (e) => {
        this.onUpdateNode(node.id, { inputField: e.target.value.trim() });
      });
    } else if (node.type === NODE_TYPES.MATH) {
      const opSel = this.container.querySelector('#inp-math-op');
      const operandInput = this.container.querySelector('#inp-math-operand');
      const fieldInput = this.container.querySelector('#inp-math-field');

      const validateMathOperand = (val) => {
        const invalid = val === undefined || Number.isNaN(val) || (opSel.value === 'divide' && val === 0);
        this.toggleFieldError(operandInput, invalid);
      };

      validateMathOperand(node.config?.operand);

      opSel.addEventListener('change', (e) => {
        this.onUpdateNode(node.id, { operation: e.target.value });
        validateMathOperand(this.parseNumberField(operandInput.value));
      });

      operandInput.addEventListener('input', (e) => {
        const operand = this.parseNumberField(e.target.value);
        validateMathOperand(operand);
        this.onUpdateNode(node.id, { operand });
      });

      fieldInput.addEventListener('input', (e) => {
        this.onUpdateNode(node.id, { inputField: e.target.value.trim() });
      });
    } else if (node.type === NODE_TYPES.CONDITION) {
      const opSel = this.container.querySelector('#inp-condition-op');
      const threshInput = this.container.querySelector('#inp-condition-threshold');
      const fieldInput = this.container.querySelector('#inp-condition-field');

      opSel.addEventListener('change', (e) => {
        this.onUpdateNode(node.id, { operator: e.target.value });
      });

      this.toggleFieldError(threshInput, this.isMissing(node.config || {}, 'threshold'));

      threshInput.addEventListener('input', (e) => {
        const threshold = this.parseNumberField(e.target.value);
        this.toggleFieldError(threshInput, threshold === undefined || Number.isNaN(threshold));
        this.onUpdateNode(node.id, { threshold });
      });

      fieldInput.addEventListener('input', (e) => {
        this.onUpdateNode(node.id, { inputField: e.target.value.trim() });
      });
    } else if (node.type === NODE_TYPES.LOOP) {
      const modeSel = this.container.querySelector('#inp-loop-mode');
      const iterGroup = this.container.querySelector('#loop-iterations-group');
      const iterInput = this.container.querySelector('#inp-loop-iterations');
      const stepOpSel = this.container.querySelector('#inp-loop-step-op');
      const stepOpGroup = this.container.querySelector('#loop-step-operand-group');
      const stepOperandInput = this.container.querySelector('#inp-loop-step-operand');

      const validateIter = (val) => {
        const invalid = val === undefined || !Number.isInteger(val) || val < 1 || val > MAX_LOOP_ITERATIONS;
        this.toggleFieldError(iterInput, invalid);
      };

      validateIter(node.config?.iterations ?? 3);

      modeSel.addEventListener('change', (e) => {
        const mode = e.target.value;
        iterGroup.style.display = mode === 'forEach' ? 'none' : 'block';
        this.onUpdateNode(node.id, { mode });
      });

      iterInput.addEventListener('input', (e) => {
        const iterations = this.parseNumberField(e.target.value);
        validateIter(iterations);
        this.onUpdateNode(node.id, { iterations });
      });

      stepOpSel.addEventListener('change', (e) => {
        const stepOperation = e.target.value;
        stepOpGroup.style.display = stepOperation === 'none' ? 'none' : 'block';
        this.onUpdateNode(node.id, { stepOperation });
      });

      stepOperandInput.addEventListener('input', (e) => {
        const stepOperand = this.parseNumberField(e.target.value);
        this.onUpdateNode(node.id, { stepOperand });
      });
    }
  }

  parseNumberField(raw) {
    return raw.trim() === '' ? undefined : Number(raw);
  }

  isMissing(config, key) {
    return Object.prototype.hasOwnProperty.call(config, key) &&
      (config[key] === undefined || Number.isNaN(config[key]));
  }

  displayNumber(config, key, fallback) {
    if (this.isMissing(config, key)) return '';
    return String(config[key] ?? fallback);
  }

  toggleFieldError(inputEl, invalid) {
    const hint = inputEl.parentElement.querySelector('.field-error');
    if (hint) hint.style.display = invalid ? 'block' : 'none';
    inputEl.style.borderColor = invalid ? '#dc2626' : '';
    inputEl.setAttribute('aria-invalid', invalid ? 'true' : 'false');
  }

  escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
