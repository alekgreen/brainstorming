import { basename } from "node:path";
import type { ChildStatus, ChildUpdate } from "@brainstorming/core";

type Json = Record<string, unknown>;
const text = (s: unknown) => typeof s === "string" && s ? s : undefined;

const states: Record<string, ChildStatus> = {
  pendingInit: "running", running: "running", active: "running", started: "running",
  idle: "done", completed: "done", errored: "failed", systemError: "failed",
  interrupted: "stopped", shutdown: "stopped", notFound: "unknown", notLoaded: "unknown",
};

/** Only expose lifecycle metadata. Never forward child output into the parent's turn. */
export class CodexChildren {
  #known = new Set<string>();
  report?: (update: ChildUpdate) => void;

  #child(id: string, status?: ChildStatus, name?: string) {
    this.#known.add(id);
    this.report?.({ id, status, name });
  }

  handle(root: string | undefined, method: string, params: Json): void {
    if (!root) return;
    const thread = params.thread as Json | undefined;
    if (method === "thread/started" && thread?.parentThreadId === root && text(thread.id)) {
      this.#child(String(thread.id), "running", text(thread.agentNickname) ?? text(thread.agentRole));
      return;
    }
    const tid = text(params.threadId);
    if (tid && tid !== root) {
      if (!this.#known.has(tid)) return;
      if (method === "thread/status/changed") this.#child(tid, states[String((params.status as Json)?.type)]);
      if (method === "turn/started") this.#child(tid, "running");
      if (method === "turn/completed") {
        const status = (params.turn as Json)?.status;
        this.#child(tid, status === "failed" ? "failed" : status === "interrupted" ? "stopped" : "done");
      }
      return;
    }
    if (method !== "item/started" && method !== "item/completed") return;
    const item = params.item as Json | undefined;
    if (item?.type === "subAgentActivity" && text(item.agentThreadId)) {
      this.#child(String(item.agentThreadId), states[String(item.kind)], text(item.agentPath)?.replace(/^\/root\//, ""));
    }
    if (item?.type !== "collabAgentToolCall" || (item.senderThreadId && item.senderThreadId !== root)) return;
    const snapshots = (item.agentsStates ?? {}) as Record<string, {status?: string}>;
    const ids = Array.isArray(item.receiverThreadIds) ? item.receiverThreadIds : [];
    for (const id of new Set([...ids, ...Object.keys(snapshots)])) {
      if (typeof id !== "string" || !id || id === root) continue;
      let status = states[String(snapshots[id]?.status)];
      if (!status && item.status === "completed") {
        if (item.tool === "closeAgent" || item.tool === "interruptAgent") status = "stopped";
        if (item.tool === "resumeAgent" || item.tool === "followupTask" ||
            (item.tool === "spawnAgent" && !this.#known.has(id))) status = "running";
      }
      if (status || !this.#known.has(id)) this.#child(id, status);
    }
  }
}

export function operationLabel(item: Json): string | undefined {
  switch (item.type) {
    case "commandExecution": {
      const first = (item.commandActions as Json[] | undefined)?.[0];
      if (first?.type === "read") return "Чтение · " + basename(String(first.name ?? first.path));
      if (first?.type === "search") return "Поиск в проекте";
      if (first?.type === "listFiles") return "Список файлов";
      // Show the executable only. Arguments may include credentials or a script.
      const command = String(item.command ?? "").replace(/^(?:\/\S+\/)?(?:ba|z)?sh\s+-\w*c\s+['"]?/, "");
      const executable = command.match(/^(?:[\w./-]+\/)?([\w.-]+)(?=\s|$)/)?.[1];
      return executable ? "Запуск · " + executable : "Команда";
    }
    case "fileChange": {
      const path = text((item.changes as Json[] | undefined)?.[0]?.path);
      return path ? "Правка · " + basename(path) : "Правка файлов";
    }
    case "mcpToolCall":
    case "dynamicToolCall": return text(item.tool) ?? "Инструмент";
    case "collabAgentToolCall": return text(item.tool) ?? "Субагенты";
    case "webSearch": return "Поиск в сети";
    case "imageView": return "Просмотр изображения";
    case "imageGeneration": return "Создание изображения";
    case "contextCompaction": return "Сжатие контекста";
    default: return undefined;
  }
}
