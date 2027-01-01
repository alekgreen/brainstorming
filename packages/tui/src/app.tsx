import React, { useEffect, useMemo, useState } from "react";
import { Box, Text, useApp, useInput, useStdout } from "ink";
import { parseMentions, type ChatMessage, type PermissionDecision, type Room } from "@brainstorming/core";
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
  const targets = explicit.length ? explicit : room.stickyTargets;
  const wide = width >= 104 && height >= 23;
  const feedWidth = width - (wide ? 26 : 0);
  const inputExtra = Math.min(2, draft.split("\n").length - 1);
  const feedHeight = Math.max(3, height - 7 - inputExtra);
  const messages = useMemo(() => view.messages.filter(m => showTools || m.kind !== "activity"), [view.messages, showTools]);
  const history = useMemo(() => feedRows(messages, feedWidth), [messages, feedWidth]);
  const live = [...view.live].map(([author, text]): ChatMessage => ({
    id: author, author, ts: Date.now(), content: text + " ▌", kind: "chat", mentions: [],
  }));
  const rows = live.length ? history.concat(feedRows(live, feedWidth)) : history;
  const count = useMemo(() => messages.filter(m => m.kind === "chat").length, [messages]);
  const scroll = (direction: number) => {
    const next = (anchor ?? rows.length) + direction * (feedHeight - 1);
    setAnchor(rows.length <= feedHeight || next >= rows.length ? null : Math.max(feedHeight, next));
  };
  const answer = (card: PermissionPrompt, decision: PermissionDecision) => {
    setAnswered(prev => [...prev, card]);
    card.respond(decision);
  };

  useInput((input, key) => {
    if (key.pageUp || key.pageDown) return scroll(key.pageUp ? -1 : 1);
    if (key.escape) {
      if (activeCard) answer(activeCard, "deny");
      else if (anchor !== null) setAnchor(null);
      else if (localNotice) setLocalNotice(null);
      else room.interrupt();
      return;
    }
    if (activeCard) {
      if (input === "i") answer(activeCard, "allow-once");
      else if (input === "o") answer(activeCard, "allow-session");
      else if (input === "r") answer(activeCard, "deny");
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
        if (!room.stickyTargets.length && !parseMentions(line, room.roster).length) {
          setLocalNotice("Добавь @имя или @all к сообщению");
          return false;
        }
        void room.sendUserMessage(cmd.content);
    }
    return true;
  }

  const targetLabel = !targets.length ? "@имя или @all" : targets.map(n => "@" + n).join(" ");
  const notice = localNotice ?? view.notice;
  return <Box flexDirection="column" width={width}>
    <StatusBar title={title} statuses={view.statuses} wide={wide} count={count} width={width} />
    <Box>
      <Transcript rows={rows} width={feedWidth} height={feedHeight} anchor={anchor} />
      {wide && <Team statuses={view.statuses} targets={targets} height={feedHeight} />}
    </Box>
    {activeCard ? <PermissionCard prompt={activeCard} /> : <>
      <Text color={notice ? "yellow" : slate} wrap="truncate-end">
        {anchor !== null ? "↑ История   ·   Esc к новым сообщениям" : notice ??
          (wide ? "  Enter отправить   Ctrl+J новая строка   Ctrl+U очистить   /tools журнал" : "→ " + targetLabel + "   ·   /help")}
      </Text>
    </>}
    <ChatInput disabled={!!activeCard} roster={room.roster} width={width} onSubmit={handleSubmit} onChange={setDraft} />
  </Box>;
}
