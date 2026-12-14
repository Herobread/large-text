import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_WS_ORIGIN } from "./constants";

export interface RoomMember {
  clientId: string;
  nickname: string;
  text: string;
  fontId: string;
  themeId: string;
  joinedAt: number;
}

export interface RoomSummary {
  roomId: string;
  name: string;
  count: number;
  max: number;
  nicknames: string[];
  updatedAt: number;
}

export interface ActiveRoomState {
  roomId: string;
  roomName: string;
  incognito: boolean;
  you: string;
  members: RoomMember[];
}

export interface LocalSyncPayload {
  text: string;
  fontId: string;
  themeId: string;
  nickname: string;
}

export interface JoinRoomOptions {
  roomName?: string;
  mode?: "create" | "join";
  incognito?: boolean;
}

const ADJECTIVES = [
  "amber",
  "brisk",
  "calm",
  "dusk",
  "echo",
  "frost",
  "glow",
  "haze",
  "ivory",
  "jade",
  "lunar",
  "mint",
  "neon",
  "opal",
  "plum",
  "quiet",
  "sage",
  "tidal",
  "vivid",
  "warm",
];

const NOUNS = [
  "anchor",
  "bloom",
  "cloud",
  "drift",
  "ember",
  "fox",
  "grove",
  "haven",
  "isle",
  "lark",
  "meadow",
  "nova",
  "owl",
  "peak",
  "quill",
  "reed",
  "spark",
  "tide",
  "vale",
  "wave",
];

export function sanitizeRoomSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function generateRoomSlug(
  customName?: string,
  incognito = false,
): { roomId: string; roomName: string } {
  const cleanedName = (customName ?? "").trim().slice(0, 32);

  if (incognito) {
    if (cleanedName) {
      const slug = sanitizeRoomSlug(cleanedName);
      if (slug) {
        return { roomId: slug, roomName: cleanedName };
      }
    }
    const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
    const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
    const code = `${adj}-${noun}`;
    return { roomId: code, roomName: code };
  }

  const randSuffix = Math.random().toString(36).slice(2, 6);
  if (cleanedName) {
    const slug = sanitizeRoomSlug(cleanedName).slice(0, 28);
    const roomId = slug ? `${slug}-${randSuffix}` : `room-${randSuffix}`;
    return { roomId, roomName: cleanedName };
  }

  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const roomId = `${adj}-${noun}-${randSuffix}`;
  return { roomId, roomName: `${adj} ${noun}` };
}

export function useRoomSession(localState: LocalSyncPayload) {
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<ActiveRoomState | null>(null);
  const [status, setStatus] = useState<"idle" | "connecting" | "connected">("idle");
  const [error, setError] = useState<string | null>(null);
  const [incomingReactions, setIncomingReactions] = useState<
    Record<string, { seq: number; index: number }>
  >({});

  const localStateRef = useRef<LocalSyncPayload>(localState);
  useEffect(() => {
    localStateRef.current = localState;
  }, [localState]);

  const roomWsRef = useRef<WebSocket | null>(null);
  const roomIntentionalCloseRef = useRef<boolean>(false);
  const roomReconnectTimerRef = useRef<number | null>(null);
  const targetRoomRef = useRef<{
    roomId: string;
    roomName?: string;
    mode: "create" | "join";
    incognito: boolean;
  } | null>(null);
  const reactionSeqRef = useRef<number>(0);

  const sendTimerRef = useRef<number | null>(null);
  const lastSentAtRef = useRef<number>(0);

  // Live lobby directory WebSocket
  useEffect(() => {
    let closed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;

    const connectLobby = () => {
      if (closed) return;
      try {
        ws = new WebSocket(`${DEFAULT_WS_ORIGIN}/ws/lobby`);
      } catch {
        return;
      }

      ws.addEventListener("open", () => {
        pingTimer = window.setInterval(() => {
          if (ws?.readyState === WebSocket.OPEN) {
            ws.send("ping");
          }
        }, 25000);
      });

      ws.addEventListener("message", (ev) => {
        if (ev.data === "pong") return;
        try {
          const msg = JSON.parse(String(ev.data)) as {
            type: string;
            rooms?: RoomSummary[];
          };
          if (msg.type === "rooms" && Array.isArray(msg.rooms)) {
            setRooms(msg.rooms);
          }
        } catch {
          // Ignore malformed frames
        }
      });

      ws.addEventListener("close", () => {
        if (pingTimer !== null) {
          window.clearInterval(pingTimer);
          pingTimer = null;
        }
        if (!closed) {
          reconnectTimer = window.setTimeout(connectLobby, 2000);
        }
      });
    };

    connectLobby();

    return () => {
      closed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (pingTimer !== null) window.clearInterval(pingTimer);
      ws?.close();
    };
  }, []);

  const clearRoomConnection = useCallback((clearTarget: boolean) => {
    if (roomReconnectTimerRef.current !== null) {
      window.clearTimeout(roomReconnectTimerRef.current);
      roomReconnectTimerRef.current = null;
    }
    if (sendTimerRef.current !== null) {
      window.clearTimeout(sendTimerRef.current);
      sendTimerRef.current = null;
    }
    if (clearTarget) {
      targetRoomRef.current = null;
    }
    if (roomWsRef.current) {
      roomIntentionalCloseRef.current = true;
      roomWsRef.current.close();
      roomWsRef.current = null;
    }
  }, []);

  const sendImmediateUpdate = useCallback((payload: LocalSyncPayload) => {
    const ws = roomWsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    lastSentAtRef.current = performance.now();
    ws.send(
      JSON.stringify({
        type: "update",
        text: payload.text,
        fontId: payload.fontId,
        themeId: payload.themeId,
        nickname: payload.nickname,
      }),
    );
  }, []);

  const scheduleUpdate = useCallback(
    (payload: LocalSyncPayload) => {
      const ws = roomWsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;

      const elapsed = performance.now() - lastSentAtRef.current;
      if (elapsed >= 35) {
        if (sendTimerRef.current !== null) {
          window.clearTimeout(sendTimerRef.current);
          sendTimerRef.current = null;
        }
        sendImmediateUpdate(payload);
        return;
      }

      if (sendTimerRef.current !== null) {
        window.clearTimeout(sendTimerRef.current);
      }
      sendTimerRef.current = window.setTimeout(() => {
        sendTimerRef.current = null;
        sendImmediateUpdate(localStateRef.current);
      }, 35 - elapsed);
    },
    [sendImmediateUpdate],
  );

  const activeRoomId = activeRoom?.roomId ?? null;
  const { text, fontId, themeId, nickname } = localState;

  // Sync local changes while inside a room (only when local state or joined room changes)
  useEffect(() => {
    if (status === "connected" && activeRoomId) {
      scheduleUpdate({ text, fontId, themeId, nickname });
    }
  }, [activeRoomId, fontId, nickname, scheduleUpdate, status, text, themeId]);

  const joinRoom = useCallback(
    (rawRoomId: string, options: JoinRoomOptions = {}) => {
      const roomId = sanitizeRoomSlug(rawRoomId);
      if (!roomId) {
        setError("Enter a valid room name");
        return;
      }

      const mode = options.mode ?? "join";
      const incognito = Boolean(options.incognito);

      clearRoomConnection(false);
      targetRoomRef.current = {
        roomId,
        roomName: options.roomName,
        mode,
        incognito,
      };
      setError(null);
      setStatus("connecting");
      setIncomingReactions({});

      const connect = () => {
        const currentTarget = targetRoomRef.current;
        if (!currentTarget) return;

        const cur = localStateRef.current;
        const params = new URLSearchParams({
          nickname: cur.nickname || "anon",
          fontId: cur.fontId,
          themeId: cur.themeId,
          mode: currentTarget.mode,
        });
        if (currentTarget.incognito) {
          params.set("incognito", "1");
        }
        if (currentTarget.roomName) {
          params.set("roomName", currentTarget.roomName);
        }

        roomIntentionalCloseRef.current = false;
        const ws = new WebSocket(
          `${DEFAULT_WS_ORIGIN}/ws/room/${encodeURIComponent(currentTarget.roomId)}?${params.toString()}`,
        );
        roomWsRef.current = ws;

        let pingTimer: number | null = null;

        ws.addEventListener("open", () => {
          setStatus("connected");
          // Once connected, reconnects should join the active room rather than re-creating
          if (targetRoomRef.current) {
            targetRoomRef.current = {
              ...targetRoomRef.current,
              mode: "join",
            };
          }
          const url = new URL(window.location.href);
          url.searchParams.set("room", currentTarget.roomId);
          window.history.replaceState(null, "", url.toString());

          pingTimer = window.setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send("ping");
            }
          }, 25000);
        });

        ws.addEventListener("message", (ev) => {
          if (ev.data === "pong") return;
          let msg: Record<string, unknown>;
          try {
            msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
          } catch {
            return;
          }

          if (msg.type === "error") {
            roomIntentionalCloseRef.current = true;
            setError(
              typeof msg.message === "string"
                ? msg.message
                : "Could not join room",
            );
            setActiveRoom(null);
            setStatus("idle");
            targetRoomRef.current = null;
            const url = new URL(window.location.href);
            url.searchParams.delete("room");
            window.history.replaceState(null, "", url.toString());
            ws.close();
            return;
          }

          if (msg.type === "room_state") {
            const members = Array.isArray(msg.members)
              ? (msg.members as RoomMember[])
              : [];
            const you = String(msg.you || "");
            const nextState: ActiveRoomState = {
              roomId: String(msg.roomId || currentTarget.roomId),
              roomName: String(msg.roomName || currentTarget.roomId),
              incognito: Boolean(msg.incognito),
              you,
              members,
            };
            setActiveRoom(nextState);
            sendImmediateUpdate(localStateRef.current);
            return;
          }

          if (msg.type === "member_joined" && msg.member) {
            const joined = msg.member as RoomMember;
            setActiveRoom((prev) => {
              if (!prev) return prev;
              const exists = prev.members.some(
                (m) => m.clientId === joined.clientId,
              );
              const members = exists
                ? prev.members.map((m) =>
                    m.clientId === joined.clientId ? joined : m,
                  )
                : [...prev.members, joined];
              return { ...prev, members };
            });
            return;
          }

          if (msg.type === "member_updated" && msg.member) {
            const updated = msg.member as RoomMember;
            setActiveRoom((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                members: prev.members.map((m) =>
                  m.clientId === updated.clientId ? updated : m,
                ),
              };
            });
            return;
          }

          if (msg.type === "member_left" && typeof msg.clientId === "string") {
            const leftId = msg.clientId;
            setActiveRoom((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                members: prev.members.filter((m) => m.clientId !== leftId),
              };
            });
            return;
          }

          if (
            msg.type === "reaction" &&
            typeof msg.clientId === "string" &&
            typeof msg.index === "number"
          ) {
            const clientId = msg.clientId;
            const index = msg.index;
            reactionSeqRef.current += 1;
            const seq = reactionSeqRef.current;
            setIncomingReactions((prev) => ({
              ...prev,
              [clientId]: { seq, index },
            }));
          }
        });

        ws.addEventListener("close", () => {
          if (pingTimer !== null) {
            window.clearInterval(pingTimer);
            pingTimer = null;
          }
          if (!roomIntentionalCloseRef.current && targetRoomRef.current) {
            setStatus("connecting");
            roomReconnectTimerRef.current = window.setTimeout(connect, 1500);
          }
        });
      };

      connect();
    },
    [clearRoomConnection, sendImmediateUpdate],
  );

  const createRoom = useCallback(
    (customName?: string, incognito = false) => {
      const { roomId, roomName } = generateRoomSlug(customName, incognito);
      joinRoom(roomId, { roomName, mode: "create", incognito });
    },
    [joinRoom],
  );

  const joinIncognitoRoom = useCallback(
    (roomNameInput: string) => {
      joinRoom(roomNameInput, { mode: "join" });
    },
    [joinRoom],
  );

  const leaveRoom = useCallback(() => {
    clearRoomConnection(true);
    setActiveRoom(null);
    setStatus("idle");
    setError(null);
    setIncomingReactions({});

    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    window.history.replaceState(null, "", url.toString());
  }, [clearRoomConnection]);

  const sendReaction = useCallback((index: number) => {
    const ws = roomWsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: "reaction", index }));
  }, []);

  // Auto-join if ?room= is present in URL on mount
  const didCheckInitialRoomRef = useRef(false);
  useEffect(() => {
    if (didCheckInitialRoomRef.current) return;
    didCheckInitialRoomRef.current = true;
    const roomParam = new URLSearchParams(window.location.search).get("room");
    if (roomParam) {
      queueMicrotask(() => joinRoom(roomParam, { mode: "join" }));
    }
  }, [joinRoom]);

  useEffect(() => {
    return () => {
      clearRoomConnection(true);
    };
  }, [clearRoomConnection]);

  const clearError = useCallback(() => setError(null), []);

  return {
    rooms,
    activeRoom,
    status,
    error,
    clearError,
    incomingReactions,
    joinRoom,
    createRoom,
    joinIncognitoRoom,
    leaveRoom,
    sendReaction,
  };
}
