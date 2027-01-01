import type { ChildStatus, WorkEvent } from "@brainstorming/core";

type Json = Record<string, unknown>;
function field(...values: unknown[]) {
  return values.find((v): v is string => typeof v === "string" && v.trim() !== "");
}

function args(value: unknown): Json {
  if (typeof value === "string") {
    try { value = JSON.parse(value); } catch { return {}; }
  }
  return value && typeof value === "object" ? value as Json : {};
}

const states: Record<string, ChildStatus> = {
  RUNNING: "running", STARTED: "running", IN_PROGRESS: "running", PENDING: "running",
  COMPLETED: "done", SUCCESS: "done", DONE: "done", ERROR: "failed", FAILED: "failed",
  CANCELLED: "stopped", STOPPED: "stopped", KILLED: "stopped",
};

/** agy versions differ in how much of a tool step they expose. */
export function agyWork(step: Json): WorkEvent | undefined {
  const name = step.tool_name;
  const call = args(step.tool_call);
  const input = args(step.tool_input ?? step.arguments ?? step.tool_args ?? step.tool_arguments ?? call.arguments);
  if (name === "update_steps") {
    const steps = input.Steps ?? input.steps;
    if (!Array.isArray(steps)) return;
    const active = steps.find(s => /^(in_progress|running|active)$/i.test(s?.Status ?? s?.status));
    const label = field(active?.Description, active?.description, active?.Title, active?.step);
    if (label) return { type: "task", label };
  }
  const child = args(step.subagent);
  const id = field(child.id, step.subagent_id, input.AgentId, input.SubagentId);
  const role = field(child.name, step.subagent_name, input.Role, input.TypeName, input.role, input.agent_type);
  const status = states[String(child.status ?? step.subagent_status ?? step.state).toUpperCase()];
  if (step.step_type === "subagent" || step.step_type === "subagent_update" || name === "invoke_subagent") {
    const key = id ?? field(step.tool_call_id, step.step_id, call.id) ??
      (typeof step.step_index === "number" ? "step-" + step.step_index : role);
    if (!key) return;
    // A successful invocation alone need not mean that a background job finished.
    const launched = name === "invoke_subagent" && !child.status && !step.subagent_status && status === "done";
    return { type: "subagent", child: { id: key, name: role, status: launched ? "unknown" : status } };
  }
  if (name === "manage_subagents" && id && status === "done" &&
      /^(kill|stop)$/i.test(String(input.Action ?? input.action))) {
    return { type: "subagent", child: { id, status: "stopped" } };
  }
}
