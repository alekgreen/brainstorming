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

export function Team({ statuses, targets, height }: {
  statuses: Roster; targets: string[]; height: number;
}) {
  return <Box width={26} height={height} flexDirection="column" paddingX={1}
    borderStyle="single" borderColor={edge} borderTop={false} borderBottom={false} borderRight={false}>
    <Text color={slate} bold>УЧАСТНИКИ   {statuses.size}</Text>
    <Box flexDirection="column" marginTop={1}>
      {[...statuses].map(([name, status]) =>
        <Box key={name} justifyContent="space-between">
          <Text color={authorColor(name)} bold>{icons[status]} {name}</Text>
          <Text color={status === "idle" ? slate : "yellow"}>{labels[status]}</Text>
        </Box>)}
    </Box>
    <Box flexDirection="column" marginTop={1}>
      <Text color={slate} bold>КОМУ</Text>
      <Text color={mint}>{!targets.length ? "@имя или @all" : targets.length === statuses.size && statuses.size > 1
        ? "@all" : targets.map(n => "@" + n).join(" ")}</Text>
    </Box>
    {height >= statuses.size + 14 && <Box flexGrow={1} justifyContent="flex-end" flexDirection="column">
      <Text color={slate} bold>КЛАВИШИ</Text>
      <Text>PgUp/Dn  <Text color={slate}>лента</Text></Text>
      <Text>↑ ↓      <Text color={slate}>ввод</Text></Text>
      <Text>Tab      <Text color={slate}>дополнить</Text></Text>
      <Text>Esc      <Text color={slate}>остановить</Text></Text>
      <Text>/help    <Text color={slate}>команды</Text></Text>
    </Box>}
  </Box>;
}
