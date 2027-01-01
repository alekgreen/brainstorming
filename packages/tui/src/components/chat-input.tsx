import { mouseDelta } from "../mouse.js";
import stringWidth from "string-width";
import { mint, slate } from "../theme.js";
import React, { useRef, useState } from "react";
import { Box, Text, useInput } from "ink";

/** Current @-token under the cursor (end of line), or null. */
export function mentionPrefix(value: string): string | null {
  const m = /(?:^|\s)@([a-z0-9._:-]*)$/i.exec(value);
  return m ? m[1].toLowerCase() : null;
}

export function suggestions(value: string, roster: string[]): string[] {
  const prefix = mentionPrefix(value);
  if (prefix === null) return [];
  return ["all", ...roster].filter((n) => n.startsWith(prefix) && n !== prefix);
}

function completions(value: string, roster: string[]) {
  if (/^\/\w*$/.test(value)) {
    return ["/help", "/work", "/tools", "/decide", "/budget", "/continue", "/quit"]
      .filter(cmd => cmd.startsWith(value) && cmd !== value);
  }
  return suggestions(value, roster).map(name => "@" + name);
}

const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const chars = (text: string) => Array.from(segmenter.segment(text), s => s.segment);

export function ChatInput({ roster, width, onSubmit, onChange, disabled, readingHistory }: {
  roster: string[];
  width: number;
  disabled: boolean;
  readingHistory: boolean;
  onSubmit: (line: string) => boolean;
  onChange: (line: string) => void;
}) {
  const current = useRef({ left: "", right: "" });
  const [{ left, right }, render] = useState(current.current);
  const history = useRef<string[]>([]);
  const index = useRef(0);
  const draft = useRef("");
  function edit(left: string, right = "") {
    current.current = { left, right };
    render(current.current);
    onChange(left + right);
  }

  useInput((input, key) => {
    if (mouseDelta(input) !== undefined || (key.end && readingHistory)) return;
    const { left, right } = current.current;
    const value = left + right;
    if (input === "\n" || (key.return && (key.shift || key.meta))) return edit(left + "\n", right);
    if (key.return) {
      const line = value.trim();
      if (!line) return;
      if (!onSubmit(line)) return edit(value.trimEnd() + " ");
      if (history.current.at(-1) !== line) history.current.push(line);
      if (history.current.length > 100) history.current.shift();
      index.current = history.current.length;
      return edit("");
    }
    if (key.upArrow || key.downArrow) {
      const end = history.current.length;
      if (index.current === end) draft.current = value;
      index.current = Math.max(0, Math.min(end, index.current + (key.upArrow ? -1 : 1)));
      return edit(history.current[index.current] ?? draft.current);
    }
    if (key.home || (key.ctrl && input === "a")) return edit("", value);
    if (key.end || (key.ctrl && input === "e")) return edit(value);
    if (key.ctrl && input === "u") return edit("");
    if (key.ctrl && input === "w") return edit(left.replace(/\S+\s*$/, ""), right);
    if (key.leftArrow || key.backspace || key.delete) {
      const last = chars(left).at(-1) ?? "";
      return edit(left.slice(0, left.length - last.length), key.leftArrow ? last + right : right);
    }
    if (key.rightArrow || (key.ctrl && input === "d")) {
      const next = chars(right)[0] ?? "";
      return edit(key.rightArrow ? left + next : left, right.slice(next.length));
    }
    if (key.tab) {
      const option = completions(left, roster)[0];
      if (option) edit(left.slice(0, left.lastIndexOf(option[0])) + option + " ", right);
      return;
    }
    if (input && !key.ctrl && !key.meta && !key.escape && !key.pageUp && !key.pageDown) {
      edit(left + input.replace(/\r\n?/g, "\n").replace(/\t/g, "  "), right);
    }
  }, { isActive: !disabled });

  if (disabled) return null;
  const hints = completions(left, roster);
  const preceding = left.split("\n");
  const line = preceding.pop() ?? "";
  const following = right.split("\n");
  const after = chars(following.shift() ?? "");
  let before = "", available = Math.max(1, width - 10);
  const prefix = chars(line);
  for (let i = prefix.length - 1; i >= 0; i--) {
    available -= stringWidth(prefix[i]);
    if (available < 0) break;
    before = prefix[i] + before;
  }
  return <Box borderStyle="round" borderColor={mint} paddingX={1} flexDirection="column">
    {preceding.slice(-2).map((part, i) =>
      <Text key={i} color={slate} wrap="truncate-end">{i === 0 && preceding.length > 2 ? "… " : "  "}{part}</Text>)}
    <Text wrap="truncate-end">
      <Text color={mint} bold>{line === before ? "❯ " : "… "}</Text>
      {before}<Text inverse>{after.shift() ?? " "}</Text>{after.join("")}
      {!left && !right && <Text color={slate}> Сообщение или /команда</Text>}
      {!!hints.length && <Text color={slate}>   Tab  {hints.join("  ")}</Text>}
    </Text>
    {following.slice(0, 2 - Math.min(2, preceding.length)).map((part, i) =>
      <Text key={i} color={slate} wrap="truncate-end">  {part}</Text>)}
  </Box>;
}
