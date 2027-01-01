import type { ChatMessage, PromptInput } from "./types.js";

export const PASS = "[PASS]";
export const ROOM_PROMPT = "[Open discussion. Reply only if you can contribute. If someone else is better placed or you have nothing to add, return exactly " + PASS + " and take no action.]";

export function formatLine(msg: ChatMessage): string {
  return `[${msg.author}]: ${msg.content}`;
}

/** Render the uniform text protocol delivered to every agent. */
export function renderPrompt(input: PromptInput): string {
  const lines: string[] = [];
  if (input.digest.length > 0) {
    lines.push("[Chat since your last turn]");
    for (const m of input.digest) lines.push(formatLine(m));
    lines.push("---");
  }
  lines.push(input.optionalReply ? ROOM_PROMPT : "[You are addressed]");
  lines.push(formatLine(input.addressed));
  return lines.join("\n");
}
