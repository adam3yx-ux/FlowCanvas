import { validateWorkflowStructure } from './engine/workflowEngine.js';

// Parse and validate completely before calling the canvas replacement callback.
export function importWorkflowJson(json, loadWorkflow) {
  let workflow;
  try {
    workflow = JSON.parse(json);
  } catch {
    throw new Error('The file does not contain valid JSON.');
  }
  const validation = validateWorkflowStructure(workflow);
  if (!validation.valid) throw new Error(validation.errors.join('\n'));
  loadWorkflow(workflow);
}
