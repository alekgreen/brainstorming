import React, { useEffect, useState } from "react";
import { Box, Text, useInput } from "ink";
import wrapAnsi from "wrap-ansi";
import type { ChildStatus } from "@brainstorming/core";
import type { RoomView } from "../use-room.js";
import { authorColor, edge, mint, slate } from "../theme.js";
import { mouseDelta } from "../mouse.js";

interface Props {
  view: Pick<RoomView, "work" | "statuses" | "live">;
  targets: string[];
  height: number;
  width: number;
  expanded?: boolean;
}

const childLabels: Record<ChildStatus, string> = {
  running: "◐ работает", done: "✓ готово", failed: "× ошибка", stopped: "■ стоп", unknown: "? статус",
};
const childColors: Record<ChildStatus, string> = {
  running: "yellow", done: mint, failed: "red", stopped: slate, unknown: slate,
};
const hint = (name: string) => {
  if (name === "glimmer" || name === "ollama") return "Только чат";
  if (name === "antigravity") return "Субагенты · нет данных agy";
  return "Субагенты · нет событий";
};

export function Team({ view, targets, height, width, expanded = false }: Props) {
  const { work, statuses, live } = view;
  const [offset, setOffset] = useState(0);
  const inner = width - 4;
  const groups = [...statuses].map(([name, status]) => {
    const state = work.get(name);
    const idle = status === "idle";
    const tools = [...(state?.operations.values() ?? [])];
    const children = [...(state?.children.values() ?? [])].reverse().sort(
      (a, b) => Number(b.status === "running") - Number(a.status === "running"));
    const busy = children.filter(child => child.status === "running").length;
    const label = status === "awaiting-permission" ? "запрос" : idle ? "ждёт" :
      tools.length ? "работает" : live.has(name) ? "пишет" : "думает";
    const head = <Box key={name} justifyContent="space-between">
      <Text color={authorColor(name)} bold>{idle ? "●" : "◐"} {name}{busy ? " · " + busy + " ↳" : ""}</Text>
      <Text color={idle ? slate : "yellow"}>{label}</Text>
    </Box>;
    const details: React.ReactNode[] = [];
    const add = (text: string, color?: string) => details.push(
      <Text key={name + "-" + details.length} color={color} wrap="truncate-end">  {text}</Text>);
    if (state?.task && (expanded || !idle)) {
      const task = idle ? "Было · " + state.task : state.task;
      for (const line of expanded ? wrapAnsi(task, Math.max(8, inner - 2), {hard: true}).split("\n") : [task]) {
        add(line, idle ? slate : undefined);
      }
    }
    if (expanded) {
      for (const tool of tools) add("› " + tool, mint);
    } else if (tools.length) {
      add("› " + tools.at(-1) + (tools.length > 1 ? "  +" + (tools.length - 1) : ""), mint);
    }
    for (const child of children) {
      details.push(<Box key={name + "-child-" + child.id} justifyContent="space-between">
        <Box flexGrow={1} flexShrink={1} marginRight={1}>
          <Text wrap="truncate-end" color={authorColor(name)}>  ↳ {child.name}</Text>
        </Box>
        <Box flexShrink={0}><Text color={childColors[child.status]}>{childLabels[child.status]}</Text></Box>
      </Box>);
    }
    if (expanded && !children.length) add(hint(name), slate);
    return { head, details };
  });
  const capacity = Math.max(1, height - 2);
  // Keep every owner visible. Divide remaining lines fairly across active agents.
  const limits = groups.map(() => 0);
  let free = capacity - groups.length;
  for (let pass = 0; free > 0 && groups.some(g => g.details.length > pass); pass++) {
    for (let i = 0; i < groups.length && free > 0; i++) {
      if (groups[i].details.length > pass) { limits[i]++; free--; }
    }
  }
  const missing = groups.reduce((sum, g, i) => sum + g.details.length - limits[i], 0);
  const lines = groups.flatMap((g, i) => [
    g.head, ...g.details.slice(0, expanded ? undefined : limits[i]),
    ...(expanded || free >= groups.length ? [<Text key={"space" + i}> </Text>] : []),
  ]);
  const max = Math.max(0, lines.length - capacity);
  const start = expanded ? Math.min(offset, max) : 0;
  useEffect(() => { if (!expanded) setOffset(0); }, [expanded]);
  useInput((input, key) => {
    const step = mouseDelta(input) ?? (key.pageUp ? -capacity : key.pageDown ? capacity : 0);
    if (step) setOffset(old => Math.max(0, Math.min(max, Math.min(max, old) + step)));
    if (key.home || key.end) setOffset(key.home ? 0 : max);
  }, { isActive: expanded });
  const destination = targets.length === statuses.size ? "Всем" : targets.map(n => "@" + n).join(" ");
  return <Box width={width} height={height} flexDirection="column" paddingX={1}
    borderStyle="single" borderColor={edge} borderTop={false} borderBottom={false} borderRight={false}>
    <Box justifyContent="space-between">
      <Text color={slate} bold>КОМАНДА · {statuses.size}</Text>
      <Text color={mint} wrap="truncate-end">→ {destination}</Text>
    </Box>
    <Box height={capacity} flexDirection="column" overflow="hidden">
      {lines.slice(start, start + capacity)}
      {!expanded && capacity - lines.length >= 5 && <Box flexGrow={1} justifyContent="flex-end" flexDirection="column">
        <Text color={slate}>PgUp/Dn   лента</Text>
        <Text color={slate}>↑ ↓       история ввода</Text>
        <Text color={slate}>Tab       дополнить</Text>
        <Text color={slate}>Esc       остановить</Text>
      </Box>}
    </Box>
    <Text color={slate} wrap="truncate-end">{expanded
      ? (max ? (start + 1) + "–" + (start + capacity) + " / " + lines.length + " · PgUp/Dn · " : "") + "Esc к чату"
      : "/work  все задачи" + (missing ? "  +" + missing : "")}</Text>
  </Box>;
}
