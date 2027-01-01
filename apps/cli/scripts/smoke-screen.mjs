// Run after building the CLI. A rendered React tree cannot detect stale terminal cells.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmdirSync, unlinkSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const directory = mkdtempSync(join(tmpdir(), "bs-screen-"));
const socket = join(directory, "tmux");
const cli = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const tmux = (...args) => execFileSync("tmux", ["-S", socket, "-f", "/dev/null", ...args], { encoding: "utf8" });

async function check(label, expected) {
  let frame;
  for (let i = 0; i < 60; i++) {
    await delay(50);
    frame = tmux("capture-pane", "-p", "-t", "chat");
    if (!frame.includes(expected)) continue;
    if (frame.split("❯").length !== 2 || frame.split("BRAINSTORMING").length !== 2) break;
    console.log(label, "OK");
    return;
  }
  throw new Error(label + "\n" + frame);
}

let started = false;
try {
  tmux("new-session", "-d", "-s", "chat", "-x", "96", "-y", "23", process.execPath, cli, "--demo");
  started = true;
  await check("launch", "Сообщение");
  await delay(150);
  tmux("send-keys", "-t", "chat", "-l", "м");
  await check("first character", "❯ м");
  tmux("send-keys", "-t", "chat", "Enter");
  await check("responses", "I will do it.");
  tmux("send-keys", "-t", "chat", "-l", "draft");
  await check("next draft", "❯ draft");
  for (const [width, height] of [[133, 30], [65, 17], [107, 26]]) {
    tmux("resize-window", "-t", "chat", "-x", String(width), "-y", String(height));
    await delay(150);
    await check(width + "x" + height, "❯ draft");
  }
  tmux("send-keys", "-t", "chat", "C-j");
  await check("multiline", "│   draft");
  tmux("send-keys", "-t", "chat", "C-u");
  await check("clear", "Сообщение");
} finally {
  if (started) tmux("kill-session", "-t", "chat");
  if (existsSync(socket)) unlinkSync(socket);
  rmdirSync(directory);
}
