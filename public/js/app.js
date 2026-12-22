/**
 * FlowCanvas - Main Application Coordinator
 */

import { CanvasManager } from './canvas/canvasManager.js';
import { NodeLibrary } from './ui/nodeLibrary.js';
import { NodeInspector } from './ui/inspector.js';
import { ExecutionLog } from './ui/executionLog.js';
import { HistoryPanel } from './ui/historyPanel.js';
import { FormRunnerModal } from './ui/formRunner.js';
import { WorkflowsModal } from './ui/workflowsModal.js';
import { ApiClient } from './apiClient.js';
import { SAMPLES } from './samples.js';

class FlowCanvasApp {
  constructor() {
    this.api = new ApiClient();
    this.currentWorkflowId = null;
    this.currentWorkflowName = SAMPLES.CANONICAL_DEMO.name;
    this.currentUser = null;
    this.isExecuting = false;

    this.initElements();
    this.initModules();
    this.bindToolbarEvents();
    this.loadSample('CANONICAL_DEMO');
    this.bootstrapSession();
  }

  initElements() {
    this.canvasContainer = document.getElementById('canvas-container');
    this.nodeLibraryContainer = document.getElementById('sidebar-node-library');
    this.inspectorContainer = document.getElementById('panel-inspector');
    this.executionLogContainer = document.getElementById('panel-execution-log');
    this.historyContainer = document.getElementById('panel-history');
    this.modalRoot = document.getElementById('modal-root');
    this.toastRoot = document.getElementById('toast-container');

    this.btnRun = document.getElementById('btn-run-workflow');
    this.btnOpenForm = document.getElementById('btn-open-form');
    this.btnMyWorkflows = document.getElementById('btn-my-workflows');
    this.btnReset = document.getElementById('btn-reset-demo');
    this.btnClear = document.getElementById('btn-clear-canvas');
    this.selectPreset = document.getElementById('select-sample-preset');
    this.selectDemoUser = document.getElementById('select-demo-user');
    this.btnExport = document.getElementById('btn-export-json');
    this.btnImport = document.getElementById('btn-import-json');
    this.fileInput = document.getElementById('file-input-json');
    this.workflowTitleEl = document.getElementById('workflow-title-display');

    this.tabInspectorBtn = document.getElementById('tab-btn-inspector');
    this.tabResultsBtn = document.getElementById('tab-btn-results');
    this.tabHistoryBtn = document.getElementById('tab-btn-history');
  }

  initModules() {
    this.canvas = new CanvasManager(this.canvasContainer, {
      onNodeSelect: (node) => {
        this.inspector.inspect(node);
        if (node) {
          this.switchTab('inspector');
        }
      },
      onConnectionError: (message) => {
        this.showToast(message, 'error');
      }
    });

    this.library = new NodeLibrary(this.nodeLibraryContainer, (type) => {
      this.canvas.addNode(type);
    });

    this.inspector = new NodeInspector(
      this.inspectorContainer,
      (nodeId, newConfig, newTitle) => {
        this.canvas.updateNodeConfig(nodeId, newConfig, newTitle);
      },
      (nodeId) => {
        this.canvas.deleteNode(nodeId);
        this.inspector.renderEmpty();
      },
      {
        onOpenFormRunner: () => this.openFormRunner()
      }
    );

    this.executionLog = new ExecutionLog(this.executionLogContainer);

    this.historyPanel = new HistoryPanel(this.historyContainer, {
      onInspectExecution: (exec) => {
        this.executionLog.displayResult({
          success: exec.status === 'success',
          validationFailed: exec.status === 'validation_error',
          error: exec.error,
          logs: exec.logs || [],
          finalOutputs: exec.finalOutputs || {},
          durationMs: exec.durationMs || 0
        });
        this.switchTab('results');
      },
      onExportAllCsv: async () => {
        try {
          await this.api.downloadCsv('/api/executions/export.csv', `flowcanvas-history-${Date.now()}.csv`);
          this.showToast('Execution history exported to CSV.', 'success');
        } catch (err) {
          this.showToast(err.message, 'error');
        }
      },
      onExportSingleCsv: async (execId) => {
        try {
          await this.api.downloadCsv(
            `/api/executions/${encodeURIComponent(execId)}/export.csv`,
            `flowcanvas-trace-${execId}.csv`
          );
          this.showToast('Execution trace exported to CSV.', 'success');
        } catch (err) {
          this.showToast(err.message, 'error');
        }
      },
      onRefresh: () => this.refreshHistory()
    });

    this.formRunner = new FormRunnerModal(this.modalRoot, {
      onSubmitForm: async (values) => {
        const graph = this.canvas.getWorkflowData();
        const targetId = this.currentWorkflowId || 'draft';
        const outcome = await this.api.submitForm(targetId, {
          values,
          graph,
          workflowName: this.currentWorkflowName
        });
        await this.applyExecutionOutcome(outcome);
        return outcome;
      }
    });

    this.workflowsModal = new WorkflowsModal(this.modalRoot, {
      onSaveNew: async (name) => {
        const graph = this.canvas.getWorkflowData();
        const res = await this.api.createWorkflow({ name, graph });
        this.currentWorkflowId = res.workflow.id;
        this.currentWorkflowName = res.workflow.name;
        this.workflowTitleEl.textContent = res.workflow.name;
        this.showToast(`Saved "${res.workflow.name}" to your account.`, 'success');
      },
      onUpdateExisting: async (id, name) => {
        const graph = this.canvas.getWorkflowData();
        const res = await this.api.updateWorkflow(id, { name, graph });
        this.currentWorkflowName = res.workflow.name;
        this.workflowTitleEl.textContent = res.workflow.name;
        this.showToast(`Updated "${res.workflow.name}".`, 'success');
      },
      onLoadWorkflow: async (id) => {
        const res = await this.api.getWorkflow(id);
        const wf = res.workflow;
        this.currentWorkflowId = wf.id;
        this.currentWorkflowName = wf.name;
        this.canvas.loadWorkflow(wf.graph);
        this.canvas.resetAllStates();
        this.inspector.renderEmpty();
        this.executionLog.renderReady();
        this.workflowTitleEl.textContent = wf.name;
        this.showToast(`Loaded "${wf.name}".`, 'success');
      },
      onDeleteWorkflow: async (id) => {
        await this.api.deleteWorkflow(id);
        if (this.currentWorkflowId === id) {
          this.currentWorkflowId = null;
        }
        this.showToast('Workflow deleted.', 'info');
        await this.openWorkflowsModal();
      }
    });

    this.canvasContainer.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    });

    this.canvasContainer.addEventListener('drop', (e) => {
      e.preventDefault();
      const nodeType = e.dataTransfer.getData('application/flowcanvas-node-type');
      if (nodeType) {
        const rect = this.canvasContainer.getBoundingClientRect();
        const pos = {
          x: Math.round(e.clientX - rect.left - 80),
          y: Math.round(e.clientY - rect.top - 40)
        };
        this.canvas.addNode(nodeType, pos);
      }
    });
  }

  async bootstrapSession() {
    try {
      const session = await this.api.getSession();
      if (session.authMode === 'demo' && Array.isArray(session.demoUsers)) {
        this.selectDemoUser.innerHTML = session.demoUsers
          .map(u => `<option value="${u.id}">${u.name} (Demo)</option>`)
          .join('');
        const activeId = session.user?.id || this.api.demoUserId;
        this.selectDemoUser.value = activeId;
        this.api.setDemoUser(activeId);
        this.currentUser = session.demoUsers.find(u => u.id === activeId) || session.user;
      } else {
        this.currentUser = session.user;
        this.selectDemoUser.style.display = 'none';
      }
      await this.refreshHistory();
    } catch {
      this.showToast('Backend session check unavailable. Running in offline canvas mode.', 'error');
    }
  }

  bindToolbarEvents() {
    this.btnRun.addEventListener('click', () => this.runWorkflow());
    this.btnOpenForm.addEventListener('click', () => this.openFormRunner());
    this.btnMyWorkflows.addEventListener('click', () => this.openWorkflowsModal());

    this.selectDemoUser.addEventListener('change', async (e) => {
      const userId = e.target.value;
      this.api.setDemoUser(userId);
      const session = await this.api.getSession();
      this.currentUser = session.user;
      this.currentWorkflowId = null;
      this.showToast(`Switched demo account to ${this.currentUser?.name || userId}`, 'info');
      await this.refreshHistory();
    });

    this.btnReset.addEventListener('click', () => {
      this.loadSample('CANONICAL_DEMO');
      this.selectPreset.value = 'CANONICAL_DEMO';
    });

    this.btnClear.addEventListener('click', () => {
      if (confirm('Clear all nodes and connections from the canvas?')) {
        this.currentWorkflowId = null;
        this.currentWorkflowName = 'Untitled Workflow';
        this.workflowTitleEl.textContent = this.currentWorkflowName;
        this.canvas.loadWorkflow({ nodes: [], edges: [] });
        this.inspector.renderEmpty();
        this.executionLog.renderReady();
      }
    });

    this.selectPreset.addEventListener('change', (e) => {
      this.loadSample(e.target.value);
    });

    this.btnExport.addEventListener('click', () => {
      const data = this.canvas.getWorkflowData();
      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `flowcanvas-workflow-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    this.btnImport.addEventListener('click', () => {
      this.fileInput.click();
    });

    this.fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const parsed = JSON.parse(evt.target.result);
          if (!parsed.nodes || !parsed.edges) {
            this.showToast('Invalid FlowCanvas JSON format.', 'error');
            return;
          }
          this.currentWorkflowId = null;
          this.currentWorkflowName = 'Imported Workflow';
          this.canvas.loadWorkflow(parsed);
          this.inspector.renderEmpty();
          this.executionLog.renderReady();
          this.workflowTitleEl.textContent = this.currentWorkflowName;
        } catch (err) {
          this.showToast('Failed to parse JSON file: ' + err.message, 'error');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    this.tabInspectorBtn.addEventListener('click', () => this.switchTab('inspector'));
    this.tabResultsBtn.addEventListener('click', () => this.switchTab('results'));
    this.tabHistoryBtn.addEventListener('click', () => {
      this.switchTab('history');
      this.refreshHistory();
    });
  }

  switchTab(tabName) {
    this.tabInspectorBtn.classList.toggle('active', tabName === 'inspector');
    this.tabResultsBtn.classList.toggle('active', tabName === 'results');
    this.tabHistoryBtn.classList.toggle('active', tabName === 'history');

    this.inspectorContainer.style.display = tabName === 'inspector' ? 'block' : 'none';
    this.executionLogContainer.style.display = tabName === 'results' ? 'block' : 'none';
    this.historyContainer.style.display = tabName === 'history' ? 'block' : 'none';
  }

  loadSample(sampleKey) {
    const sample = SAMPLES[sampleKey] || SAMPLES.CANONICAL_DEMO;
    this.currentWorkflowId = null;
    this.currentWorkflowName = sample.name;
    this.canvas.loadWorkflow(sample.workflow);
    this.canvas.resetAllStates();
    this.inspector.renderEmpty();
    this.executionLog.renderReady();
    this.workflowTitleEl.textContent = sample.name;
  }

  openFormRunner() {
    const graph = this.canvas.getWorkflowData();
    this.formRunner.open(graph, this.currentWorkflowName);
  }

  async openWorkflowsModal() {
    try {
      const res = await this.api.listWorkflows();
      this.workflowsModal.open({
        workflows: res.workflows || [],
        currentWorkflowId: this.currentWorkflowId,
        currentWorkflowName: this.currentWorkflowName,
        currentUser: this.currentUser
      });
    } catch (err) {
      this.showToast(`Could not load workflows: ${err.message}`, 'error');
    }
  }

  async refreshHistory() {
    try {
      const res = await this.api.listExecutions(null, 50);
      this.historyPanel.render(res.executions || []);
    } catch (err) {
      this.historyPanel.render([], err.message);
    }
  }

  async runWorkflow() {
    if (this.isExecuting) return;

    this.isExecuting = true;
    this.btnRun.disabled = true;
    this.btnRun.innerHTML = `<span class="spinner-small"></span> Running...`;

    this.switchTab('results');
    this.executionLog.showRunning();
    this.canvas.resetAllStates();

    const graph = this.canvas.getWorkflowData();

    try {
      const outcome = await this.api.executeGraph({
        workflowId: this.currentWorkflowId,
        workflowName: this.currentWorkflowName,
        graph,
        triggerType: 'manual'
      });
      await this.applyExecutionOutcome(outcome);
    } catch (err) {
      this.executionLog.displayResult({
        success: false,
        error: `Execution error: ${err.message}`
      });
    } finally {
      this.isExecuting = false;
      this.btnRun.disabled = false;
      this.btnRun.innerHTML = `▶ Run Workflow`;
    }
  }

  async applyExecutionOutcome(outcome) {
    const result = outcome?.result;
    if (!result) return;

    if (!result.success) {
      if (result.nodeResults) {
        for (const [nodeId, nodeRes] of Object.entries(result.nodeResults)) {
          if (nodeRes.status === 'error') {
            this.canvas.setNodeState(nodeId, 'error');
          }
        }
      }
      this.executionLog.displayResult(result);
      await this.refreshHistory();
      return;
    }

    for (const step of result.logs || []) {
      if (step.nodeId) {
        this.canvas.setNodeState(step.nodeId, 'running');
        await this.sleep(140);
        this.canvas.setNodeState(step.nodeId, 'success', step.output);
      }
    }

    if (result.nodeResults) {
      for (const [nodeId, nodeRes] of Object.entries(result.nodeResults)) {
        if (nodeRes.status === 'skipped') {
          this.canvas.setNodeState(nodeId, 'skipped');
        }
      }
    }

    this.executionLog.displayResult(result);
    await this.refreshHistory();
  }

  showToast(message, type = 'info') {
    if (!this.toastRoot) return;
    const toast = document.createElement('div');
    toast.className = `toast-item toast-${type}`;
    toast.textContent = message;
    this.toastRoot.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 4000);
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.flowCanvasApp = new FlowCanvasApp();
});
