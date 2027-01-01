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

it("pauses on wheel up, keeps a draft intact and follows replies after End", async () => {
  const room = new Room({ transcript: new TranscriptStore(), adapters: [
    new FakeAdapter("glimmer", { defaultReply: "last-reply" }),
  ] });
  await room.start(CTX);
  for (let i = 0; i < 45; i++) room.note("item-" + i);
  const { stdin, lastFrame, unmount } = render(<App room={room} />);
  await flush();
  expect(lastFrame()).toContain("item-44");
  stdin.write("draft");
  stdin.write("\x1b[<64;10;3M\x1b[<64;10;3M");
  stdin.write("\x1b[<0;11;3m");
  await flush();
  expect(lastFrame()).toContain("item-38");
  expect(lastFrame()).not.toContain("item-39");
  room.note("while-reading");
  await flush();
  expect(lastFrame()).not.toContain("while-reading");
  stdin.write("\x1b[F");
  await flush();
  expect(lastFrame()).toContain("while-reading");
  room.note("another-one");
  await flush();
  expect(lastFrame()).toContain("another-one");
  stdin.write("\x1b[<64;10;3M");
  await flush();
  stdin.write("\r");
  await flush();
  expect(room.transcript.all().at(-2)?.content).toBe("draft");
  expect(lastFrame()).toContain("last-reply");
  expect(lastFrame()).toMatch(/last-reply *\n *\n→ Всем/);
  unmount();
});

it("pages a long approval locally without changing chat scroll or the draft", async () => {
  const preview = Array.from({length: 50}, (_, i) => "command-" + i).join("\n");
  const adapter = new FakeAdapter("codex", {replies: [{reply: "yes", permission: {action: "run", preview}}]});
  const room = new Room({ transcript: new TranscriptStore(), adapters: [adapter] });
  await room.start(CTX);
  const { stdin, lastFrame, unmount } = render(<App room={room} />);
  await flush();
  stdin.write("draft");
  const pending = room.sendUserMessage("@codex test");
  await flush();
  expect(lastFrame()).toContain("command-0");
  expect(lastFrame()).not.toContain("command-49");
  stdin.write("\x1b[F");
  await flush();
  expect(lastFrame()).toContain("command-49");
  stdin.write("r");
  await pending;
  await flush();
  expect(lastFrame()).toContain("draft");
  unmount();
});

it("opens live work in a narrow terminal and returns to the same conversation", async () => {
  const adapter = new FakeAdapter("codex", { defaultReply: "finished" });
  const room = new Room({ transcript: new TranscriptStore(), adapters: [adapter] });
  await room.start(CTX);
  const {stdin,lastFrame,unmount} = render(<App room={room}/>);
  await flush();
  await room.sendUserMessage("Review files");
  stdin.write("/work");
  stdin.write("\r");
  await flush();
  expect(lastFrame()).toContain("КОМАНДА");
  expect(lastFrame()).toContain("Review files");
  stdin.write("\x1b");
  await flush();
  expect(lastFrame()).toContain("finished");
  expect(room.transcript.length).toBe(2);
  unmount();
});
