import { stripVTControlCharacters } from "node:util";

export type ChildStatus = "running" | "done" | "failed" | "stopped" | "unknown";
export interface ChildUpdate {
  id: string;
  name?: string;
  status?: ChildStatus;
}
export type WorkEvent =
  | { type: "task"; label: string }
  | { type: "operation"; id: string; label?: string }
  | { type: "subagent"; child: ChildUpdate };

export interface AgentWork {
  task: string;
  operations: ReadonlyMap<string, string>;
  children: ReadonlyMap<string, Required<ChildUpdate>>;
}

export function cleanLabel(value: string): string {
  return stripVTControlCharacters(value).replace(/[\x00-\x20\x7f]+/g, " ").trim().slice(0, 160);
}

/** Live state only. Never insert telemetry into the chat or future model prompts. */
export function updateWork(old: AgentWork | undefined, event: WorkEvent | {type: "idle"}): AgentWork {
  const work = old ?? { task: "", operations: new Map(), children: new Map() };
  switch (event.type) {
    case "task": return { ...work, task: cleanLabel(event.label) };
    case "idle": return { ...work, operations: new Map() };
    case "operation": {
      const operations = new Map(work.operations);
      operations.delete(event.id);
      if (event.label) operations.set(event.id, cleanLabel(event.label));
      return { ...work, operations };
    }
    case "subagent": {
      const children = new Map(work.children);
      const { id, name, status } = event.child;
      const prior = children.get(id);
      children.delete(id);
      children.set(id, {
        id, name: cleanLabel(name || prior?.name || id.slice(-8)),
        status: status ?? prior?.status ?? "unknown",
      });
      // Retain all live children and the most recent settled results per owner.
      const settled = [...children.values()].filter(c => c.status !== "running");
      for (const child of settled.slice(0, -20)) children.delete(child.id);
      return { ...work, children };
    }
  }
}
