import { DurableObject } from "cloudflare:workers";

export interface Env {
  LOBBY: DurableObjectNamespace<LobbyDO>;
  ROOMS: DurableObjectNamespace<RoomDO>;
}

export interface MemberState {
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

const MAX_ROOM_MEMBERS = 4;
const MAX_TEXT_LENGTH = 4000;
const MAX_NICKNAME_LENGTH = 24;
const MAX_ROOM_NAME_LENGTH = 32;

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function sanitizeRoomId(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function sanitizeNickname(raw: string | null | undefined): string {
  const cleaned = (raw ?? "").trim().slice(0, MAX_NICKNAME_LENGTH);
  return cleaned || "anon";
}

function sanitizeRoomName(raw: string | null | undefined, fallback: string): string {
  const cleaned = (raw ?? "").trim().slice(0, MAX_ROOM_NAME_LENGTH);
  return cleaned || fallback;
}

export class LobbyDO extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS lobby_rooms (
        room_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        count INTEGER NOT NULL,
        nicknames_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `);
  }

  private getRoomsList(): RoomSummary[] {
    const rows = this.ctx.storage.sql
      .exec<{
        room_id: string;
        name: string;
        count: number;
        nicknames_json: string;
        updated_at: number;
      }>(
        `SELECT room_id, name, count, nicknames_json, updated_at
         FROM lobby_rooms
         WHERE count > 0
         ORDER BY updated_at DESC`,
      )
      .toArray();

    return rows.map((row) => {
      let nicknames: string[] = [];
      try {
        nicknames = JSON.parse(row.nicknames_json) as string[];
      } catch {
        nicknames = [];
      }
      return {
        roomId: row.room_id,
        name: row.name,
        count: row.count,
        max: MAX_ROOM_MEMBERS,
        nicknames,
        updatedAt: row.updated_at,
      };
    });
  }

  private broadcastRooms(): void {
    const payload = JSON.stringify({
      type: "rooms",
      rooms: this.getRoomsList(),
    });
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(payload);
      } catch {
        // Ignore broken sockets; close handler cleans up
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "POST" && url.pathname === "/update") {
      const body = (await request.json()) as {
        roomId: string;
        name: string;
        count: number;
        nicknames: string[];
        updatedAt: number;
      };

      if (body.count <= 0) {
        this.ctx.storage.sql.exec(
          "DELETE FROM lobby_rooms WHERE room_id = ?",
          body.roomId,
        );
      } else {
        this.ctx.storage.sql.exec(
          `INSERT INTO lobby_rooms (room_id, name, count, nicknames_json, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(room_id) DO UPDATE SET
             name = excluded.name,
             count = excluded.count,
             nicknames_json = excluded.nicknames_json,
             updated_at = excluded.updated_at`,
          body.roomId,
          body.name,
          body.count,
          JSON.stringify(body.nicknames),
          body.updatedAt,
        );
      }

      this.broadcastRooms();
      return Response.json({ ok: true });
    }

    if (url.pathname === "/api/rooms" || url.pathname === "/rooms") {
      return Response.json(
        { rooms: this.getRoomsList() },
        { headers: CORS_HEADERS },
      );
    }

    if (request.headers.get("Upgrade") === "websocket") {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);

      this.ctx.acceptWebSocket(server);
      server.send(
        JSON.stringify({
          type: "rooms",
          rooms: this.getRoomsList(),
        }),
      );

      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response("Not found", { status: 404, headers: CORS_HEADERS });
  }

  async webSocketMessage(_ws: WebSocket, _message: string | ArrayBuffer): Promise<void> {
    // Keepalive "ping" is handled automatically via setWebSocketAutoResponse.
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    try {
      ws.close();
    } catch {
      // Already closed
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    try {
      ws.close();
    } catch {
      // Already closed
    }
  }
}

export class RoomDO extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS room_meta (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        room_id TEXT NOT NULL,
        room_name TEXT NOT NULL,
        incognito INTEGER NOT NULL DEFAULT 0
      )
    `);
    try {
      this.ctx.storage.sql.exec(
        "ALTER TABLE room_meta ADD COLUMN incognito INTEGER NOT NULL DEFAULT 0",
      );
    } catch {
      // Column already exists
    }
  }

  private getMeta(): { roomId: string; roomName: string; incognito: boolean } | null {
    const rows = this.ctx.storage.sql
      .exec<{ room_id: string; room_name: string; incognito: number }>(
        "SELECT room_id, room_name, incognito FROM room_meta WHERE id = 1",
      )
      .toArray();
    if (rows.length === 0) return null;
    return {
      roomId: rows[0].room_id,
      roomName: rows[0].room_name,
      incognito: Boolean(rows[0].incognito),
    };
  }

  private setMeta(roomId: string, roomName: string, incognito: boolean): void {
    this.ctx.storage.sql.exec(
      `INSERT INTO room_meta (id, room_id, room_name, incognito)
       VALUES (1, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         room_id = excluded.room_id,
         room_name = excluded.room_name,
         incognito = excluded.incognito`,
      roomId,
      roomName,
      incognito ? 1 : 0,
    );
  }

  private clearMeta(): void {
    this.ctx.storage.sql.exec("DELETE FROM room_meta");
  }

  private getMembers(excludeWs?: WebSocket): MemberState[] {
    const members: MemberState[] = [];
    for (const ws of this.ctx.getWebSockets()) {
      if (excludeWs && ws === excludeWs) continue;
      const att = ws.deserializeAttachment() as MemberState | null;
      if (att && att.clientId) {
        members.push(att);
      }
    }
    members.sort((a, b) => a.joinedAt - b.joinedAt);
    return members;
  }

  private broadcast(payload: unknown, excludeWs?: WebSocket): void {
    const json = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      if (excludeWs && ws === excludeWs) continue;
      try {
        ws.send(json);
      } catch {
        // Ignore broken sockets
      }
    }
  }

  private async notifyLobby(
    roomId: string,
    roomName: string,
    members: MemberState[],
  ): Promise<void> {
    const lobbyId = this.env.LOBBY.idFromName("global-lobby");
    const lobbyStub = this.env.LOBBY.get(lobbyId);
    await lobbyStub.fetch("https://lobby/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomId,
        name: roomName,
        count: members.length,
        nicknames: members.map((m) => m.nickname),
        updatedAt: Date.now(),
      }),
    });
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected WebSocket upgrade", {
        status: 426,
        headers: CORS_HEADERS,
      });
    }

    const url = new URL(request.url);
    const rawRoomId = url.searchParams.get("roomId") || "";
    const roomId = sanitizeRoomId(rawRoomId);
    if (!roomId) {
      return new Response("Invalid room id", { status: 400, headers: CORS_HEADERS });
    }

    const rejectConnection = (code: string, message: string, closeCode: number) => {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      server.accept();
      server.send(JSON.stringify({ type: "error", code, message }));
      server.close(closeCode, message);
      return new Response(null, { status: 101, webSocket: client });
    };

    const mode = url.searchParams.get("mode") === "join" ? "join" : "create";
    const wantIncognito = url.searchParams.get("incognito") === "1";

    const currentMembers = this.getMembers();
    if (currentMembers.length === 0 && this.getMeta()) {
      this.clearMeta();
    }

    if (mode === "join" && currentMembers.length === 0) {
      return rejectConnection(
        "ROOM_NOT_FOUND",
        "No active room found with that name",
        4004,
      );
    }

    if (mode === "create" && wantIncognito && currentMembers.length > 0) {
      return rejectConnection(
        "ROOM_EXISTS",
        "An active room already uses that name",
        4002,
      );
    }

    if (currentMembers.length >= MAX_ROOM_MEMBERS) {
      return rejectConnection("ROOM_FULL", "Room is full (4/4)", 4001);
    }

    const existingMeta = this.getMeta();
    const roomName =
      existingMeta?.roomName ??
      sanitizeRoomName(url.searchParams.get("roomName"), roomId);
    const incognito = existingMeta ? existingMeta.incognito : wantIncognito;
    this.setMeta(roomId, roomName, incognito);

    const member: MemberState = {
      clientId: crypto.randomUUID().slice(0, 8),
      nickname: sanitizeNickname(url.searchParams.get("nickname")),
      text: "",
      fontId: (url.searchParams.get("fontId") || "inter").slice(0, 32),
      themeId: (url.searchParams.get("themeId") || "mono-dark").slice(0, 32),
      joinedAt: Date.now(),
    };

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(member);

    const allMembers = this.getMembers();
    server.send(
      JSON.stringify({
        type: "room_state",
        roomId,
        roomName,
        incognito,
        you: member.clientId,
        members: allMembers,
      }),
    );

    this.broadcast({ type: "member_joined", member }, server);
    if (!incognito) {
      this.ctx.waitUntil(this.notifyLobby(roomId, roomName, allMembers));
    }

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(
    ws: WebSocket,
    message: string | ArrayBuffer,
  ): Promise<void> {
    if (typeof message !== "string") return;

    let data: Record<string, unknown>;
    try {
      data = JSON.parse(message) as Record<string, unknown>;
    } catch {
      return;
    }

    const current = ws.deserializeAttachment() as MemberState | null;
    if (!current) return;

    if (data.type === "update") {
      const nextNickname =
        typeof data.nickname === "string"
          ? sanitizeNickname(data.nickname)
          : current.nickname;
      const nextText =
        typeof data.text === "string"
          ? data.text.slice(0, MAX_TEXT_LENGTH)
          : current.text;
      const nextFontId =
        typeof data.fontId === "string"
          ? data.fontId.slice(0, 32)
          : current.fontId;
      const nextThemeId =
        typeof data.themeId === "string"
          ? data.themeId.slice(0, 32)
          : current.themeId;

      const updated: MemberState = {
        ...current,
        nickname: nextNickname,
        text: nextText,
        fontId: nextFontId,
        themeId: nextThemeId,
      };
      ws.serializeAttachment(updated);

      this.broadcast({ type: "member_updated", member: updated }, ws);

      if (nextNickname !== current.nickname) {
        const meta = this.getMeta();
        if (meta && !meta.incognito) {
          this.ctx.waitUntil(
            this.notifyLobby(meta.roomId, meta.roomName, this.getMembers()),
          );
        }
      }
      return;
    }

    if (data.type === "reaction") {
      const idx = data.index;
      if (typeof idx === "number" && Number.isInteger(idx) && idx >= 0 && idx < 16) {
        this.broadcast(
          { type: "reaction", clientId: current.clientId, index: idx },
          ws,
        );
      }
    }
  }

  private async handleDisconnect(ws: WebSocket): Promise<void> {
    const leaving = ws.deserializeAttachment() as MemberState | null;
    try {
      ws.close();
    } catch {
      // Already closed
    }

    const remaining = this.getMembers(ws);
    if (leaving) {
      this.broadcast({ type: "member_left", clientId: leaving.clientId }, ws);
    }

    const meta = this.getMeta();
    if (meta) {
      if (remaining.length === 0) {
        this.clearMeta();
      }
      if (!meta.incognito) {
        await this.notifyLobby(meta.roomId, meta.roomName, remaining);
      }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.handleDisconnect(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.handleDisconnect(ws);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return Response.json({ ok: true }, { headers: CORS_HEADERS });
    }

    if (url.pathname === "/ws/lobby" || url.pathname === "/api/rooms") {
      const lobbyId = env.LOBBY.idFromName("global-lobby");
      const lobbyStub = env.LOBBY.get(lobbyId);
      return lobbyStub.fetch(request);
    }

    if (url.pathname.startsWith("/ws/room/")) {
      const rawId = decodeURIComponent(url.pathname.slice("/ws/room/".length));
      const roomId = sanitizeRoomId(rawId);
      if (!roomId) {
        return new Response("Invalid room id", { status: 400, headers: CORS_HEADERS });
      }

      const roomStubId = env.ROOMS.idFromName(roomId);
      const roomStub = env.ROOMS.get(roomStubId);

      const forwardUrl = new URL(request.url);
      forwardUrl.searchParams.set("roomId", roomId);
      return roomStub.fetch(new Request(forwardUrl.toString(), request));
    }

    return new Response("Not found", { status: 404, headers: CORS_HEADERS });
  },
};
