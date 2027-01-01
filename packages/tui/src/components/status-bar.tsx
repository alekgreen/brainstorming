import React from "react";
import { Box, Text } from "ink";
import { basename } from "node:path";
import type { AgentStatus } from "@brainstorming/core";
import { authorColor, BUILD, edge, mint, slate } from "../theme.js";

type Roster = ReadonlyMap<string, AgentStatus>;
const labels = { idle: "ждёт", thinking: "пишет", "awaiting-permission": "запрос" };
const icons = { idle: "●", thinking: "◐", "awaiting-permission": "◆" };

export function StatusBar({ title, statuses, wide, count, width }: {
  title: string; statuses: Roster; wide: boolean; count: number; width: number;
}) {
  const room = basename(title.replace(/^brainstorming — /, ""));
  return <Box flexDirection="column">
    <Box justifyContent="space-between">
      <Box flexShrink={0}>
        <Text backgroundColor={mint} color="#10202B" bold> ◆ {width >= 58 ? "BRAINSTORMING" : "BS"} </Text>
      </Box>
      <Box flexGrow={1} marginLeft={1} marginRight={1}>
        <Text bold wrap="truncate-end">{room}</Text>
      </Box>
      <Box flexShrink={0}>
        <Text color={slate}>{width >= 76 ? "✉ " + count + "   " : ""}{BUILD}</Text>
      </Box>
    </Box>
    {wide ? <Text color={edge}>{"─".repeat(width)}</Text> :
      <Text wrap="truncate-end">{[...statuses].map(([name, status]) =>
        <Text key={name} color={authorColor(name)} bold={status !== "idle"}>
          {icons[status]} {name}{"  "}
        </Text>)}</Text>}
  </Box>;
}
