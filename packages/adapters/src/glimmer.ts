import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import type { OllamaChatChunk, OllamaChatRequest, OllamaClientLike } from "./ollama.js";

/** llama.cpp sends one JSON event per data line. A clean stop may have no reply. */
export async function* readChatStream(lines: AsyncIterable<string>): AsyncGenerator<OllamaChatChunk> {
  let done = false;
  for await (const line of lines) {
    if (!line.startsWith("data:")) continue;
    const data = line.slice(5).trim();
    if (data === "[DONE]") { done = true; continue; }
    if (!data) continue;
    const event = JSON.parse(data);
    if (event.error) throw new Error(event.error.message ?? "Model server error");
    const choice = event.choices?.[0];
    if (choice?.finish_reason) done = true;
    const content = choice?.delta?.content;
    if (typeof content === "string" && content) yield { message: { content } };
  }
  if (!done) throw new Error("Glimmer stream interrupted before completion");
}

/** Chat-only client. The target comes from trusted user config, never from the room. */
export class GlimmerClient implements OllamaClientLike {
  #request?: ReturnType<typeof spawn>;

  constructor(private readonly host: string) {
    if (!/^[a-zA-Z0-9_][a-zA-Z0-9_.-]*(@[a-zA-Z0-9][a-zA-Z0-9.-]*)?$/.test(host)) {
      throw new Error("Expected an SSH host or user@host");
    }
  }

  abort() { this.#request?.kill(); }

  async chat(request: OllamaChatRequest) {
    return this.stream(request);
  }

  private async *stream(request: OllamaChatRequest): AsyncGenerator<OllamaChatChunk> {
    const child = spawn("ssh", [
      "-T", "-o", "BatchMode=yes", "-o", "ConnectTimeout=8",
      "-o", "ServerAliveInterval=15", "-o", "ServerAliveCountMax=2", "--", this.host,
      "curl -fsSN --max-time 300 --noproxy '*' -H 'Content-Type: application/json' " +
      "--data-binary @- http://127.0.0.1:8081/v1/chat/completions",
    ]);
    this.#request = child;
    let diagnostic = "";
    child.stderr.setEncoding("utf8").on("data", chunk => { diagnostic = (diagnostic + chunk).slice(-800); });
    child.stdin.on("error", err => { diagnostic ||= err.message; });
    const closed = new Promise<number | null>(resolve => {
      child.on("error", err => { diagnostic = err.message; });
      child.once("close", resolve);
    });
    const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
    try {
      child.stdin.end(JSON.stringify({ ...request, max_tokens: 4096 }));
      yield* readChatStream(lines);
      if ((await closed) !== 0) throw new Error("SSH transport failed");
    } catch (err) {
      throw diagnostic.trim() ? new Error(diagnostic.trim()) : err;
    } finally {
      lines.close();
      child.kill();
      this.#request = undefined;
    }
  }
}
