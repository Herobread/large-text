import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Copy, EyeOff, KeyRound, LogOut, Plus, Users, X } from "lucide-react";
import { type ColorTheme } from "./constants";
import { type ActiveRoomState, type RoomSummary } from "./useRoomSession";

interface RoomsPanelProps {
  theme: ColorTheme;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  nickname: string;
  onNicknameChange: (next: string) => void;
  rooms: RoomSummary[];
  activeRoom: ActiveRoomState | null;
  status: "idle" | "connecting" | "connected";
  error: string | null;
  onDismissError: () => void;
  onCreateRoom: (roomName?: string, incognito?: boolean) => void;
  onJoinRoom: (roomId: string, roomName?: string) => void;
  onJoinIncognitoRoom: (roomName: string) => void;
  onLeaveRoom: () => void;
}

export function RoomsPanel({
  theme,
  isOpen,
  onToggle,
  onClose,
  nickname,
  onNicknameChange,
  rooms,
  activeRoom,
  status,
  error,
  onDismissError,
  onCreateRoom,
  onJoinRoom,
  onJoinIncognitoRoom,
  onLeaveRoom,
}: RoomsPanelProps) {
  const [newRoomName, setNewRoomName] = useState("");
  const [createIncognito, setCreateIncognito] = useState(false);
  const [showIncognitoJoin, setShowIncognitoJoin] = useState(false);
  const [incognitoTargetName, setIncognitoTargetName] = useState("");
  const [copied, setCopied] = useState(false);
  const incognitoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (showIncognitoJoin) {
          setShowIncognitoJoin(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose, showIncognitoJoin]);

  useEffect(() => {
    if (showIncognitoJoin) {
      incognitoInputRef.current?.focus();
    }
  }, [showIncognitoJoin]);

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    onCreateRoom(newRoomName, createIncognito);
    setNewRoomName("");
  };

  const handleJoinIncognito = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = incognitoTargetName.trim();
    if (!trimmed) return;
    onJoinIncognitoRoom(trimmed);
    setIncognitoTargetName("");
    setShowIncognitoJoin(false);
  };

  const copyInviteLink = async () => {
    if (!activeRoom) return;
    const url = new URL(window.location.href);
    url.searchParams.set("room", activeRoom.roomId);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const memberCount = activeRoom?.members.length ?? 0;

  return (
    <>
      {/* Top-right floating Rooms trigger button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        title="Open live rooms panel"
        style={{
          position: "fixed",
          top: "12px",
          right: "14px",
          zIndex: 75,
          display: "inline-flex",
          alignItems: "center",
          gap: "8px",
          padding: "7px 13px",
          borderRadius: "999px",
          border: `1px solid ${theme.text}2a`,
          backgroundColor: `${theme.bg}dd`,
          backdropFilter: "blur(8px)",
          color: theme.text,
          fontFamily: '"Inter", sans-serif',
          fontSize: "13px",
          fontWeight: 600,
          cursor: "pointer",
          transition: "all 0.15s ease",
        }}
      >
        {activeRoom ? (
          <>
            <span
              style={{
                width: "7px",
                height: "7px",
                borderRadius: "50%",
                backgroundColor: status === "connected" ? "#4ade80" : "#facc15",
              }}
            />
            {activeRoom.incognito && (
              <EyeOff size={13} style={{ opacity: 0.75, flexShrink: 0 }} />
            )}
            <span
              style={{
                maxWidth: "130px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {activeRoom.roomName}
            </span>
            <span style={{ opacity: 0.6 }}>{memberCount}/4</span>
          </>
        ) : (
          <>
            <Users size={14} />
            <span>Rooms</span>
            {rooms.length > 0 && (
              <span
                style={{
                  padding: "1px 6px",
                  borderRadius: "999px",
                  backgroundColor: `${theme.text}1f`,
                  fontSize: "11px",
                }}
              >
                {rooms.length}
              </span>
            )}
          </>
        )}
      </button>

      {/* Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 80,
            backgroundColor: "rgba(0, 0, 0, 0.35)",
            backdropFilter: "blur(2px)",
          }}
        />
      )}

      {/* Slide-over Side Panel */}
      <aside
        onClick={(e) => e.stopPropagation()}
        aria-hidden={!isOpen}
        style={{
          position: "fixed",
          top: 0,
          right: 0,
          bottom: 0,
          width: "min(350px, 92vw)",
          zIndex: 90,
          backgroundColor: theme.bg,
          color: theme.text,
          borderLeft: `1px solid ${theme.text}22`,
          boxShadow: "-12px 0 36px rgba(0, 0, 0, 0.35)",
          transform: isOpen ? "translateX(0)" : "translateX(102%)",
          transition: "transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
          display: "flex",
          flexDirection: "column",
          fontFamily: '"Inter", sans-serif',
          pointerEvents: isOpen ? "auto" : "none",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "18px 20px",
            borderBottom: `1px solid ${theme.text}1a`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Users size={16} />
            <span style={{ fontSize: "15px", fontWeight: 700 }}>Live Rooms</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rooms panel"
            style={{
              background: "transparent",
              border: "none",
              color: theme.text,
              opacity: 0.65,
              cursor: "pointer",
              padding: "4px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "18px 20px",
            display: "flex",
            flexDirection: "column",
            gap: "20px",
          }}
        >
          {error && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
                padding: "10px 12px",
                borderRadius: "10px",
                backgroundColor: "rgba(239, 68, 68, 0.14)",
                border: "1px solid rgba(239, 68, 68, 0.38)",
                fontSize: "12px",
              }}
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={onDismissError}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "inherit",
                  cursor: "pointer",
                  padding: "2px",
                }}
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Nickname */}
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <label
              htmlFor="nickname-input"
              style={{
                fontSize: "11px",
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                opacity: 0.6,
              }}
            >
              Your Nickname (saved locally)
            </label>
            <input
              id="nickname-input"
              type="text"
              maxLength={24}
              value={nickname}
              onChange={(e) => onNicknameChange(e.target.value)}
              placeholder="anon"
              style={{
                width: "100%",
                padding: "9px 12px",
                borderRadius: "10px",
                border: `1px solid ${theme.text}26`,
                backgroundColor: `${theme.text}0a`,
                color: theme.text,
                fontSize: "16px",
                outline: "none",
              }}
            />
          </div>

          {/* Active Room Controls */}
          {activeRoom && (
            <div
              style={{
                padding: "12px 14px",
                borderRadius: "12px",
                border: `1px solid ${theme.text}28`,
                backgroundColor: `${theme.text}0c`,
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      fontSize: "11px",
                      opacity: 0.6,
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                    }}
                  >
                    <span>
                      {status === "connected" ? "Connected" : "Reconnecting..."}
                    </span>
                    {activeRoom.incognito && (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "3px",
                          padding: "1px 6px",
                          borderRadius: "999px",
                          backgroundColor: `${theme.text}18`,
                          fontSize: "10px",
                          fontWeight: 700,
                        }}
                      >
                        <EyeOff size={10} />
                        Incognito
                      </span>
                    )}
                  </div>
                  <div
                    style={{
                      fontSize: "15px",
                      fontWeight: 700,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      marginTop: "2px",
                    }}
                  >
                    {activeRoom.roomName}
                  </div>
                </div>
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    padding: "3px 8px",
                    borderRadius: "999px",
                    backgroundColor: `${theme.text}18`,
                    flexShrink: 0,
                  }}
                >
                  {memberCount}/4
                </span>
              </div>

              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  onClick={copyInviteLink}
                  style={{
                    flex: 1,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: `1px solid ${theme.text}26`,
                    backgroundColor: "transparent",
                    color: theme.text,
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copied ? "Copied" : "Copy link"}</span>
                </button>
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: "1px solid rgba(239, 68, 68, 0.35)",
                    backgroundColor: "rgba(239, 68, 68, 0.12)",
                    color: theme.text,
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <LogOut size={14} />
                  <span>Leave</span>
                </button>
              </div>
            </div>
          )}

          {/* Create Temp Room */}
          <form
            onSubmit={handleCreate}
            style={{ display: "flex", flexDirection: "column", gap: "8px" }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              <label
                htmlFor="new-room-input"
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  opacity: 0.6,
                }}
              >
                New Temp Room
              </label>

              <button
                type="button"
                aria-pressed={createIncognito}
                onClick={() => setCreateIncognito((v) => !v)}
                title="Hide room from Live Channels — friends join by entering the room name"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "3px 9px",
                  borderRadius: "999px",
                  border: `1px solid ${
                    createIncognito ? theme.text : `${theme.text}28`
                  }`,
                  backgroundColor: createIncognito
                    ? `${theme.text}1f`
                    : "transparent",
                  color: theme.text,
                  fontSize: "11px",
                  fontWeight: 600,
                  cursor: "pointer",
                  opacity: createIncognito ? 1 : 0.65,
                  transition: "all 0.15s ease",
                }}
              >
                <EyeOff size={12} />
                <span>Incognito</span>
              </button>
            </div>

            <div style={{ display: "flex", gap: "8px" }}>
              <input
                id="new-room-input"
                type="text"
                maxLength={32}
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                placeholder={
                  createIncognito
                    ? "Secret room name (or auto)"
                    : "Room name (optional)"
                }
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: "9px 12px",
                  borderRadius: "10px",
                  border: `1px solid ${theme.text}26`,
                  backgroundColor: `${theme.text}0a`,
                  color: theme.text,
                  fontSize: "16px",
                  outline: "none",
                }}
              />
              <button
                type="submit"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "9px 14px",
                  borderRadius: "10px",
                  border: "none",
                  backgroundColor: theme.text,
                  color: theme.bg,
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <Plus size={15} />
                <span>Create</span>
              </button>
            </div>

            {createIncognito && (
              <div style={{ fontSize: "11px", opacity: 0.6, lineHeight: 1.35 }}>
                Hidden from the public list. Share the exact room name or link
                for others to join.
              </div>
            )}
          </form>

          {/* Join Incognito Room */}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {!showIncognitoJoin ? (
              <button
                type="button"
                onClick={() => setShowIncognitoJoin(true)}
                style={{
                  width: "100%",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "7px",
                  padding: "9px 12px",
                  borderRadius: "10px",
                  border: `1px solid ${theme.text}28`,
                  backgroundColor: `${theme.text}0a`,
                  color: theme.text,
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <KeyRound size={14} />
                <span>Join incognito room</span>
              </button>
            ) : (
              <form
                onSubmit={handleJoinIncognito}
                style={{
                  padding: "12px",
                  borderRadius: "12px",
                  border: `1px solid ${theme.text}2e`,
                  backgroundColor: `${theme.text}0c`,
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      fontSize: "11px",
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      opacity: 0.75,
                    }}
                  >
                    <EyeOff size={12} />
                    Join Incognito Room
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowIncognitoJoin(false)}
                    aria-label="Cancel joining incognito room"
                    style={{
                      background: "transparent",
                      border: "none",
                      color: theme.text,
                      opacity: 0.6,
                      cursor: "pointer",
                      padding: "2px",
                      display: "flex",
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    ref={incognitoInputRef}
                    type="text"
                    maxLength={40}
                    value={incognitoTargetName}
                    onChange={(e) => setIncognitoTargetName(e.target.value)}
                    placeholder="Enter room name..."
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: "8px 11px",
                      borderRadius: "8px",
                      border: `1px solid ${theme.text}26`,
                      backgroundColor: `${theme.text}0a`,
                      color: theme.text,
                      fontSize: "16px",
                      outline: "none",
                    }}
                  />
                  <button
                    type="submit"
                    disabled={!incognitoTargetName.trim()}
                    style={{
                      padding: "8px 13px",
                      borderRadius: "8px",
                      border: "none",
                      backgroundColor: theme.text,
                      color: theme.bg,
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: incognitoTargetName.trim() ? "pointer" : "default",
                      opacity: incognitoTargetName.trim() ? 1 : 0.45,
                      flexShrink: 0,
                    }}
                  >
                    Join
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Live Channels */}
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: "11px",
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                opacity: 0.6,
              }}
            >
              <span>Live Channels</span>
              <span>{rooms.length}</span>
            </div>

            {rooms.length === 0 ? (
              <div
                style={{
                  padding: "16px 14px",
                  borderRadius: "10px",
                  border: `1px dashed ${theme.text}22`,
                  fontSize: "13px",
                  opacity: 0.6,
                  textAlign: "center",
                }}
              >
                No live channels right now. Create one to start.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {rooms.map((room) => {
                  const isCurrent = activeRoom?.roomId === room.roomId;
                  const isFull = room.count >= room.max;
                  const disabled = isCurrent || isFull;

                  return (
                    <div
                      key={room.roomId}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "10px",
                        padding: "10px 12px",
                        borderRadius: "10px",
                        border: `1px solid ${
                          isCurrent ? `${theme.text}44` : `${theme.text}1c`
                        }`,
                        backgroundColor: isCurrent
                          ? `${theme.text}12`
                          : `${theme.text}06`,
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "14px",
                              fontWeight: 600,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {room.name}
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              opacity: 0.65,
                              flexShrink: 0,
                            }}
                          >
                            {room.count}/{room.max}
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: "12px",
                            opacity: 0.55,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            marginTop: "2px",
                          }}
                        >
                          {room.nicknames.join(", ")}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onJoinRoom(room.roomId, room.name)}
                        style={{
                          padding: "6px 12px",
                          borderRadius: "8px",
                          border: `1px solid ${theme.text}28`,
                          backgroundColor: disabled
                            ? "transparent"
                            : `${theme.text}18`,
                          color: theme.text,
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: disabled ? "default" : "pointer",
                          opacity: disabled ? 0.45 : 1,
                          flexShrink: 0,
                        }}
                      >
                        {isCurrent ? "Joined" : isFull ? "Full" : "Join"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
