import React from "react";
import { Box, Text } from "ink";
import { stripVTControlCharacters } from "node:util";
import wrapAnsi from "wrap-ansi";
import type { ChatMessage } from "@brainstorming/core";
import { authorColor, edge, mint, slate } from "../theme.js";

type Row = { author: string; text: string; kind: "head" | "body" | "note" | "space" };

export function feedRows(messages: readonly ChatMessage[], width: number): Row[] {
  const rows: Row[] = [];
  for (const m of messages) {
    if (m.kind === "system" && m.content.startsWith("resumed room with ")) continue;
    const author = m.author;
    const chat = m.kind === "chat";
    if (chat) {
      if (rows.length) rows.push({ author, text: "", kind: "space" });
      const time = new Date(m.ts).toTimeString().slice(0, 5);
      rows.push({ author, text: time, kind: "head" });
    }
    const clean = stripVTControlCharacters(m.content).replace(/\r/g, "").replace(/\t/g, "  ");
    for (const text of wrapAnsi(clean, Math.max(5, width - 3), { hard: true, trim: false }).split("\n")) {
      rows.push({ author, text, kind: chat ? "body" : "note" });
    }
  }
  return rows;
}

export function Transcript({ rows, width, height, anchor }: {
  rows: Row[]; width: number; height: number; anchor: number | null;
}) {
  const end = Math.min(rows.length, anchor ?? rows.length);
  const start = Math.max(0, end - height);
  const page = rows.slice(start, end);
  if (page[0]?.kind === "body" && page[1]?.kind === "body" && height > 2) {
    page[0] = { kind: "head", text: "↑ продолжение", author: page[0].author };
  }
  return <Box flexDirection="column" width={width} height={height} overflow="hidden" justifyContent={rows.length ? "flex-end" : "center"}>
    {!rows.length && <Box flexDirection="column" marginTop={1} marginLeft={1}>
      <Text bold color={mint}>С чего начнём?</Text>
      <Text wrap="truncate-end">Пиши всем или укажи <Text color={mint}>@имя</Text>.</Text>
    </Box>}
    {page.map(({ author, text, kind }, i) => {
      const color = authorColor(author);
      if (kind === "space") return <Text key={i}> </Text>;
      if (kind === "note") return <Text key={i} color={slate} wrap="truncate-end">· {text}</Text>;
      if (kind === "head") return <Text key={i} wrap="truncate-end">
        <Text bold color={color}>╭ {author === "user" ? "Вы" : author}</Text>
        <Text color={slate}>  {text}</Text>
      </Text>;
      return <Text key={i} wrap="truncate-end">
        <Text color={i === 0 ? edge : color}>│ </Text>
        {text.split(/(@[a-z0-9_-]+|`[^`]+`|\*\*[^*]+\*\*)/gi).map((part, n) => n % 2
          ? <Text key={n} color={part.startsWith("@") ? authorColor(part.slice(1)) : mint} bold>{part.startsWith("**") ? part.slice(2, -2) : part}</Text>
          : part)}
      </Text>;
    })}
  </Box>;
}
