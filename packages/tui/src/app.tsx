import React, { useEffect, useMemo, useState } from "react";
import { Box, Text, useApp, useInput, useStdout } from "ink";
import { mouseDelta } from "./mouse.js";
import { parseMentions, resolveTargets, type ChatMessage, type PermissionDecision, type Room } from "@brainstorming/core";
import { useRoom, type PermissionPrompt } from "./use-room.js";
import { feedRows, Transcript } from "./components/transcript.js";
import { StatusBar, Team } from "./components/status-bar.js";
import { ChatInput } from "./components/chat-input.js";
import { PermissionCard } from "./components/permission-card.js";
import { HELP_TEXT, parseCommand } from "./commands.js";
import { slate } from "./theme.js";

export function App({ room, title = "brainstorming", verbose = false, onDecide }: {
  room: Room;
  title?: string;
  verbose?: boolean;
  onDecide?: (text: string) => void;
}) {
  const view = useRoom(room);
  const { exit } = useApp();
  const { stdout } = useStdout();
  const size = () => ({ width: stdout.columns || 80, height: stdout.rows || 24 });
  const [{ width, height }, setSize] = useState(size);
  const [anchor, setAnchor] = useState<number | null>(null);
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const [answered, setAnswered] = useState<PermissionPrompt[]>([]);
  const [showTools, setShowTools] = useState(verbose);
  const [draft, setDraft] = useState("");
  const activeCard = view.permissions.find(p => !answered.includes(p)) ?? null;
  useEffect(() => {
    const resize = () => { setSize(size()); setAnchor(null); };
    stdout.on("resize", resize);
    return () => { stdout.off("resize", resize); };
  }, [stdout]);

  const explicit = parseMentions(draft, room.roster);
  const targets = resolveTargets({ mentions: explicit, roster: room.roster });
  const wide = width >= 104 && height >= 23;
  const feedWidth = width - (wide ? 26 : 0);
  const inputExtra = Math.min(2, draft.split("\n").length - 1);
  const gap = height >= 14 ? 1 : 0;
  const feedHeight = Math.max(3, height - 7 - inputExtra - gap);
  const messages = useMemo(() => view.messages.filter(m => showTools || m.kind !== "activity"), [view.messages, showTools]);
  const history = useMemo(() => feedRows(messages, feedWidth), [messages, feedWidth]);
  const live = [...view.live].map(([author, text]): ChatMessage => ({
    id: author, author, ts: Date.now(), content: text + " ▌", kind: "chat", mentions: [],
  }));
  const rows = live.length ? history.concat(feedRows(live, feedWidth)) : history;
  const count = useMemo(() => messages.filter(m => m.kind === "chat").length, [messages]);
  // null follows the latest streamed row. A fixed end row keeps history still.
  const scroll = (delta: number) => {
    setAnchor(previous => {
      const next = (previous ?? rows.length) + delta;
      return rows.length <= feedHeight || next >= rows.length ? null : Math.max(feedHeight, next);
    });
  };
  const answer = (card: PermissionPrompt, decision: PermissionDecision) => {
    setAnswered(prev => [...prev, card]);
    card.respond(decision);
  };

  useInput((input, key) => {
    if (activeCard) {
      if (input === "i") answer(activeCard, "allow-once");
      else if (input === "o") answer(activeCard, "allow-session");
      else if (input === "r" || key.escape) answer(activeCard, "deny");
      return;
    }
    const wheel = mouseDelta(input);
    if (wheel !== undefined) {
      if (wheel) scroll(wheel);
      return;
    }
    if (key.pageUp || key.pageDown) return scroll((key.pageUp ? -1 : 1) * (feedHeight - 1));
    if (key.end && anchor !== null) return setAnchor(null);
    if (key.escape) {
      if (anchor !== null) setAnchor(null);
      else if (localNotice) setLocalNotice(null);
      else room.interrupt();
      return;
    }
  });

  function handleSubmit(line: string): boolean {
    setLocalNotice(null);
    setAnchor(null);
    const cmd = parseCommand(line);
    switch (cmd.kind) {
      case "quit": exit(); break;
      case "help": setLocalNotice(HELP_TEXT); break;
      case "tools":
        setShowTools(!showTools);
        setLocalNotice(showTools ? "Команды скрыты" : "Команды видны");
        break;
      case "budget":
        room.setRoundBudget(cmd.n);
        setLocalNotice("Лимит раундов · " + cmd.n);
        break;
      case "continue": void room.continueCascade(); break;
      case "decide":
        room.note("DECISION: " + cmd.text);
        onDecide?.(cmd.text);
        setLocalNotice("Решение сохранено");
        break;
      case "unknown": setLocalNotice("Неизвестная команда /" + cmd.name + "   /help"); break;
      case "message":
        if (!room.roster.length) {
          setLocalNotice("Нет участников");
          return false;
        }
        void room.sendUserMessage(cmd.content);
    }
    return true;
  }

  const targetLabel = !explicit.length ? "Всем" : targets.map(n => "@" + n).join(" ");
  const notice = localNotice ?? view.notice;
  return <Box flexDirection="column" width={width}>
    <StatusBar title={title} statuses={view.statuses} wide={wide} count={count} width={width} />
    {activeCard ? <PermissionCard key={activeCard.agent + activeCard.request.id}
      prompt={activeCard} width={width} height={height - 3} /> : <>
      <Box marginBottom={gap}>
        <Transcript rows={rows} width={feedWidth} height={feedHeight} anchor={anchor} />
        {wide && <Team statuses={view.statuses} targets={targets} height={feedHeight} />}
      </Box>
      <Text color={notice ? "yellow" : slate} wrap="truncate-end">
        {anchor !== null ? "↓ К последним · End или Esc" : notice ??
          (wide ? "  Enter отправить   Ctrl+J новая строка   Ctrl+U очистить   /tools журнал" : "→ " + targetLabel + "   ·   /help")}
      </Text>
    </>}
    <ChatInput readingHistory={anchor !== null} disabled={!!activeCard} roster={room.roster} width={width} onSubmit={handleSubmit} onChange={setDraft} />
  </Box>;
}
