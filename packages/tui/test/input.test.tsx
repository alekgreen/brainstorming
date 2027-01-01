import React from "react";
import { describe, expect, it } from "vitest";
import { render } from "ink-testing-library";
import { FakeAdapter, Room, TranscriptStore } from "@brainstorming/core";
import { App, suggestions } from "@brainstorming/tui";

const CTX = { workspaceDir: "/tmp", persona: "" };
const flush = () => new Promise((r) => setTimeout(r, 40));

describe("input", () => {
  it("suggests roster completions for an @ token", () => {
    expect(suggestions("hey @c", ["claude", "codex"])).toEqual(["claude", "codex"]);
    expect(suggestions("hey @cl", ["claude", "codex"])).toEqual(["claude"]);
    expect(suggestions("plain text", ["claude"])).toEqual([]);
  });

  it("sends plain text immediately to the whole room", async () => {
    const claude = new FakeAdapter("claude", { defaultReply: "yo" });
    const room = new Room({ transcript: new TranscriptStore(), adapters: [claude] });
    await room.start(CTX);
    const { stdin, lastFrame } = render(<App room={room} />);
    await flush(); // let useEffect subscribe and input become active
    stdin.write("hello");
    stdin.write("\r");
    await flush();
    expect(lastFrame()!).toContain("yo");
    expect(claude.lastInput?.addressed.content).toBe("hello");
    expect(lastFrame()).toContain("Всем");
    stdin.write("@claude hi");
    stdin.write("\r");
    await flush();
    expect(lastFrame()!).toContain("yo");
  });
});

it("recalls a previous line and restores an unsent draft", async () => {
  const room = new Room({ transcript: new TranscriptStore(), adapters: [] });
  const { stdin, lastFrame } = render(<App room={room} />);
  await flush();
  stdin.write("/help");
  stdin.write("\r");
  await flush();
  stdin.write("черновик");
  stdin.write("\x1b[A");
  await flush();
  expect(lastFrame()).toContain("/help");
  stdin.write("\x1b[B");
  await flush();
  expect(lastFrame()).toContain("черновик");
});

it("edits in the middle, handles multiline and completes slash commands", async () => {
  const room = new Room({ transcript: new TranscriptStore(), adapters: [new FakeAdapter("cat", {defaultReply:"ok"})] });
  await room.start(CTX);
  const { stdin, lastFrame } = render(<App room={room} />);
  await flush();
  for (const input of ["@cat мям", "\x1b[D", "у", "\x05", "\n", "кот", "\r"]) stdin.write(input);
  await flush();
  expect(room.transcript.all()[0]?.content).toBe("@cat мяум\nкот");
  stdin.write("/too");
  stdin.write("\t");
  await flush();
  expect(lastFrame()).toContain("/tools ");
});
