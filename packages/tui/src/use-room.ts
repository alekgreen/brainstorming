import { useEffect, useState } from "react";
import type {
  AgentStatus,
  AgentWork,
  ChatMessage,
  PermissionDecision,
  PermissionRequest,
  Room,
} from "@brainstorming/core";

export interface PermissionPrompt {
  agent: string;
  request: PermissionRequest;
  respond: (d: PermissionDecision) => void;
}

export interface RoomView {
  work: ReadonlyMap<string, AgentWork>;
  messages: ChatMessage[];
  live: ReadonlyMap<string, string>;
  statuses: ReadonlyMap<string, AgentStatus>;
  permissions: PermissionPrompt[];
  notice: string | null;
}

/** Subscribe to RoomEvents and project them into immutable view state. */
export function useRoom(room: Room): RoomView {
  const [work, setWork] = useState(() => new Map(room.work));
  const [messages, setMessages] = useState<ChatMessage[]>([...room.transcript.all()]);
  const [live, setLive] = useState<ReadonlyMap<string, string>>(new Map());
  const [statuses, setStatuses] = useState<ReadonlyMap<string, AgentStatus>>(
    new Map(room.roster.map((n) => [n, "idle" as AgentStatus])),
  );
  const [permissions, setPermissions] = useState<PermissionPrompt[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    return room.on((ev) => {
      switch (ev.type) {
        case "work":
          setWork(prev => new Map(prev).set(ev.agent, ev.work));
          break;
        case "message":
          // Re-read the transcript (the source of truth) so no message is lost
          // even if an earlier event fired before this listener registered.
          setMessages([...room.transcript.all()]);
          if (ev.message.kind === "chat" && ev.message.author !== "user") {
            setLive((prev) => {
              const next = new Map(prev);
              next.delete(ev.message.author);
              return next;
            });
          }
          break;
        case "stream-delta":
          setLive((prev) => {
            const next = new Map(prev);
            next.set(ev.agent, (next.get(ev.agent) ?? "") + ev.text);
            return next;
          });
          break;
        case "agent-status":
          setStatuses((prev) => new Map(prev).set(ev.agent, ev.status));
          if (ev.status === "idle") {
            setLive((prev) => {
              const next = new Map(prev);
              next.delete(ev.agent);
              return next;
            });
          }
          break;
        case "permission": {
          const prompt: PermissionPrompt = {
            agent: ev.agent,
            request: ev.request,
            respond: ev.respond,
          };
          setPermissions((prev) => [...prev, prompt]);
          break;
        }
        case "budget-exhausted":
          setNotice("Round budget exhausted — /continue to let agents proceed.");
          break;
      }
    });
  }, [room]);

  return { work, messages, live, statuses, permissions, notice };
}

/** Remove an answered permission from the queue (used by App). */
export function dropPermission(
  list: PermissionPrompt[],
  target: PermissionPrompt,
): PermissionPrompt[] {
  return list.filter((p) => p !== target);
}
