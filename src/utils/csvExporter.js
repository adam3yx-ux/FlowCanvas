/**
 * FlowCanvas - CSV Exporter Utility
 *
 * Exports execution history records and step traces as RFC 4180 compliant CSV
 * with a UTF-8 BOM (\uFEFF) so Microsoft Excel on Windows displays both Arabic
 * and English text accurately.
 */

const UTF8_BOM = '\uFEFF';

/**
 * Escape a single CSV cell according to RFC 4180.
 * Protects string cells from spreadsheet formula injection while preserving
 * negative numbers cleanly.
 */
export function escapeCsvCell(value) {
  if (value === null || value === undefined) {
    return '';
  }

  let str;
  if (typeof value === 'object') {
    str = JSON.stringify(value);
  } else {
    str = String(value);
  }

  // Neutralize spreadsheet formula triggers on non-numeric strings
  if (typeof value !== 'number' && /^[=+\-@\t\r]/.test(str) && !/^-\d+(\.\d+)?$/.test(str)) {
    str = `'${str}`;
  }

  // Quote if cell contains comma, quote, CR, or LF
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatFinalOutputs(finalOutputs) {
  if (!finalOutputs || typeof finalOutputs !== 'object') return '';
  const entries = Object.values(finalOutputs);
  if (entries.length === 0) return '';
  if (entries.length === 1) {
    const val = entries[0].value;
    return typeof val === 'object' ? JSON.stringify(val) : String(val ?? '');
  }
  return entries
    .map(item => `${item.title || 'Output'}: ${typeof item.value === 'object' ? JSON.stringify(item.value) : item.value}`)
    .join(' | ');
}

/**
 * Export a list of execution summary records to CSV.
 */
export function executionsToCsv(executions = []) {
  const headers = [
    'Execution ID',
    'Workflow ID',
    'Workflow Name',
    'Owner ID',
    'Trigger Type',
    'Status',
    'Started At',
    'Completed At',
    'Duration (ms)',
    'Final Output',
    'Steps Count',
    'Error'
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];

  for (const exec of executions) {
    const row = [
      exec.id,
      exec.workflowId || 'ad-hoc',
      exec.workflowName,
      exec.ownerId,
      exec.triggerType,
      exec.status,
      exec.startedAt,
      exec.completedAt,
      exec.durationMs ?? 0,
      formatFinalOutputs(exec.finalOutputs),
      Array.isArray(exec.logs) ? exec.logs.length : 0,
      exec.error || ''
    ];
    rows.push(row.map(escapeCsvCell).join(','));
  }

  return UTF8_BOM + rows.join('\r\n');
}

/**
 * Export a single execution's full step-by-step trace to CSV.
 */
export function executionTraceToCsv(execution) {
  const headers = [
    'Execution ID',
    'Workflow Name',
    'Status',
    'Step',
    'Node ID',
    'Node Title',
    'Node Type',
    'Step Success',
    'Output Value',
    'Details',
    'Timestamp',
    'Execution Error'
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];
  const logs = Array.isArray(execution?.logs) ? execution.logs : [];

  if (logs.length === 0) {
    rows.push(
      [
        execution?.id || '',
        execution?.workflowName || '',
        execution?.status || '',
        '',
        '',
        '',
        '',
        '',
        formatFinalOutputs(execution?.finalOutputs),
        '',
        execution?.startedAt || '',
        execution?.error || ''
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    return UTF8_BOM + rows.join('\r\n');
  }

  for (const step of logs) {
    const row = [
      execution.id,
      execution.workflowName,
      execution.status,
      step.step ?? '',
      step.nodeId || '',
      step.nodeTitle || '',
      step.nodeType || '',
      step.success === undefined ? (step.type === 'error' ? 'false' : '') : String(step.success),
      step.output !== undefined && step.output !== null ? step.output : '',
      step.details || step.message || '',
      step.timestamp || execution.startedAt || '',
      execution.error || ''
    ];
    rows.push(row.map(escapeCsvCell).join(','));
  }

  return UTF8_BOM + rows.join('\r\n');
}
