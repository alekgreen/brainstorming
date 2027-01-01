import React, { useState } from "react";
import { Box, Text, useInput } from "ink";
import { stripVTControlCharacters } from "node:util";
import wrapAnsi from "wrap-ansi";
import { authorColor } from "../theme.js";
import { mouseDelta } from "../mouse.js";
import type { PermissionPrompt } from "../use-room.js";

export function PermissionCard({ prompt, width, height }: {
  prompt: PermissionPrompt; width: number; height: number;
}) {
  const [offset, setOffset] = useState(0);
  const lines = wrapAnsi(stripVTControlCharacters(prompt.request.preview), Math.max(5, width - 5),
    { hard: true, trim: false }).split("\n");
  const limit = Math.max(1, height - 5);
  const max = Math.max(0, lines.length - limit);
  const start = Math.min(offset, max);
  useInput((input, key) => {
    const delta = mouseDelta(input) ?? (key.pageUp ? -limit : key.pageDown ? limit : 0);
    if (delta) setOffset(n => Math.max(0, Math.min(max, Math.min(n, max) + delta)));
    if (key.home || key.end) setOffset(key.home ? 0 : max);
  });
  return (
    <Box borderStyle="double" borderColor="yellow" flexDirection="column" paddingX={1}>
      <Text wrap="truncate-end">
        <Text bold color="yellow">ЗАПРОС </Text>
        <Text bold color={authorColor(prompt.agent)}>@{prompt.agent}</Text>
        <Text> · {prompt.request.action}</Text>
      </Text>
      {lines.slice(start, start + limit).map((line, i) =>
        <Text key={i} wrap="truncate-end">{line || " "}</Text>)}
      {max > 0 && <Text color="yellow" wrap="truncate-end">
        {start + 1}–{Math.min(lines.length, start + limit)} / {lines.length} · PgUp/PgDn
      </Text>}
      <Text wrap="truncate-end">
        <Text color="green">[i]</Text> разово <Text color="green">[o]</Text> сессия{" "}
        <Text color="red">[r]</Text> нет
      </Text>
    </Box>
  );
}
