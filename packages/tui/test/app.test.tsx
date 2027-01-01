import React from "react";
import { describe, expect, it } from "vitest";
import { render } from "ink-testing-library";
import { FakeAdapter, Room, TranscriptStore } from "@brainstorming/core";
import { App } from "@brainstorming/tui";

const CTX = { workspaceDir: "/tmp", persona: "" };
const flush = () => new Promise((r) => setTimeout(r, 30));

describe("App", () => {
  it("renders roster in status bar and finalized messages in transcript", async () => {
    const claude = new FakeAdapter("claude", { defaultReply: "hello human" });
    const room = new Room({ transcript: new TranscriptStore(), adapters: [claude] });
    await room.start(CTX);
    const { lastFrame } = render(<App room={room} />);
    await flush(); // let the useEffect subscribe before sending
    await room.sendUserMessage("@claude hi");
    await flush();
    const frame = lastFrame()!;
    expect(frame).toContain("claude"); // status bar
    expect(frame).toContain("Вы"); // finalized user message
    expect(frame).toContain("hello human"); // agent reply
  });
});

it("keeps the composer and team visible when paging through older replies", async () => {
  const transcript = new TranscriptStore();
  for (let n = 0; n < 30; n++) transcript.append({
    id: String(n), ts: 1, author: "glimmer", content: "line-" + n, kind: "chat", mentions: [],
  });
  const room = new Room({ transcript, adapters: [new FakeAdapter("glimmer", { defaultReply: "ok" })] });
  const { stdin, lastFrame } = render(<App room={room} />);
  await flush();
  expect(lastFrame()).toContain("line-29");
  stdin.write("\x1b[5~");
  await flush();
  expect(lastFrame()).not.toContain("line-29");
  expect(lastFrame()).toContain("Сообщение");
  expect(lastFrame()).toContain("glimmer");
  stdin.write("\x1b[6~");
  await flush();
  expect(lastFrame()).toContain("line-29");
});
