import { describe, expect, it } from "vitest";
import { GlimmerClient, readChatStream } from "@brainstorming/adapters";

async function collect(...lines: string[]) {
  const stream = (async function* () { yield* lines; })();
  let content = "";
  for await (const chunk of readChatStream(stream)) content += chunk.message?.content;
  return content;
}

describe("Glimmer SSH transport", () => {
  it("allows intentional silence and a final stop with no extra marker", async () => {
    expect(await collect("data: [DONE]")).toBe("");
    expect(await collect('data: {"choices":[{"delta":{"content":"привет"},"finish_reason":"stop"}]}')).toBe("привет");
  });
  it("rejects a broken stream or server error", async () => {
    await expect(collect('data: {"choices":[{"delta":{"content":"да"}}]}')).rejects.toThrow("interrupted");
    await expect(collect('data: {"error":{"message":"unavailable"}}')).rejects.toThrow("unavailable");
  });
  it("rejects SSH options in the host", () => {
    expect(() => new GlimmerClient("-oProxyCommand=cmd")).toThrow("SSH host");
  });
});
