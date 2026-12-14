import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FONTS,
  STORAGE_KEYS,
  THEMES,
  type ColorTheme,
  type FontOption,
} from "./constants";
import { RoomsPanel } from "./RoomsPanel";
import { StagePane } from "./StagePane";
import { useRoomSession } from "./useRoomSession";

function getGridPlacement(
  index: number,
  total: number,
  isNarrow: boolean,
  dividerColor: string,
): { gridStyle: React.CSSProperties; borderStyle: React.CSSProperties } {
  const border = `1px solid ${dividerColor}`;

  if (total <= 1) {
    return { gridStyle: {}, borderStyle: {} };
  }

  if (total === 2) {
    if (isNarrow) {
      return {
        gridStyle: {
          gridColumn: "1",
          gridRow: index === 0 ? "1" : "2",
        },
        borderStyle: index === 0 ? { borderBottom: border } : {},
      };
    }
    return {
      gridStyle: {
        gridColumn: index === 0 ? "1" : "2",
        gridRow: "1",
      },
      borderStyle: index === 0 ? { borderRight: border } : {},
    };
  }

  if (total === 3) {
    if (isNarrow) {
      if (index === 0) {
        return {
          gridStyle: { gridColumn: "1 / 3", gridRow: "1" },
          borderStyle: { borderBottom: border },
        };
      }
      if (index === 1) {
        return {
          gridStyle: { gridColumn: "1", gridRow: "2" },
          borderStyle: { borderRight: border },
        };
      }
      return {
        gridStyle: { gridColumn: "2", gridRow: "2" },
        borderStyle: {},
      };
    }

    if (index === 0) {
      return {
        gridStyle: { gridColumn: "1", gridRow: "1 / 3" },
        borderStyle: { borderRight: border },
      };
    }
    if (index === 1) {
      return {
        gridStyle: { gridColumn: "2", gridRow: "1" },
        borderStyle: { borderBottom: border },
      };
    }
    return {
      gridStyle: { gridColumn: "2", gridRow: "2" },
      borderStyle: {},
    };
  }

  // 4 people: 2x2 grid (Me top-left, Guest 1 top-right, Guest 2 bottom-left, Guest 3 bottom-right)
  const col = index % 2 === 0 ? "1" : "2";
  const row = index < 2 ? "1" : "2";
  return {
    gridStyle: { gridColumn: col, gridRow: row },
    borderStyle: {
      borderRight: index % 2 === 0 ? border : undefined,
      borderBottom: index < 2 ? border : undefined,
    },
  };
}

export default function App() {
  const [text, setText] = useState<string>(() => {
    const hash = window.location.hash.slice(1);
    return hash
      ? decodeURIComponent(hash)
      : (localStorage.getItem(STORAGE_KEYS.TEXT) ?? "");
  });

  const [font, setFont] = useState<FontOption>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.FONT_ID);
    return FONTS.find((f) => f.id === saved) ?? FONTS[0];
  });

  const [theme, setTheme] = useState<ColorTheme>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME_ID);
    return THEMES.find((t) => t.id === saved) ?? THEMES[0];
  });

  const [nickname, setNickname] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEYS.NICKNAME) ?? "";
  });

  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [focusSignal, setFocusSignal] = useState(0);
  const [isNarrow, setIsNarrow] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 680 : false,
  );

  useEffect(() => {
    const onResize = () => setIsNarrow(window.innerWidth < 680);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const roomSession = useRoomSession({
    text,
    fontId: font.id,
    themeId: theme.id,
    nickname: nickname.trim() || "anon",
  });

  const effectivePanelOpen = isPanelOpen || Boolean(roomSession.error);

  useEffect(() => {
    const fontParams = FONTS.map((f) => f.googleParam).join("&");
    const fontUrl = `https://fonts.googleapis.com/css2?${fontParams}&display=swap`;

    let link = document.querySelector<HTMLLinkElement>(
      'link[data-app-fonts="true"]',
    );
    if (!link) {
      link = document.createElement("link");
      link.rel = "stylesheet";
      link.dataset.appFonts = "true";
      document.head.appendChild(link);
    }
    link.href = fontUrl;
  }, []);

  useEffect(() => {
    let style = document.querySelector<HTMLStyleElement>(
      'style[data-app-reset="true"]',
    );
    if (!style) {
      style = document.createElement("style");
      style.dataset.appReset = "true";
      document.head.appendChild(style);
    }
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      html, body, #root { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; }

      .stage-textarea::selection {
        background-color: var(--selection-bg);
        color: var(--selection-color) !important;
      }
    `;
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.FONT_ID, font.id);
    localStorage.setItem(STORAGE_KEYS.THEME_ID, theme.id);
    localStorage.setItem(STORAGE_KEYS.TEXT, text);
    localStorage.setItem(STORAGE_KEYS.NICKNAME, nickname);

    if (!roomSession.activeRoom) {
      const target = text
        ? `#${encodeURIComponent(text)}`
        : window.location.pathname + window.location.search;
      window.history.replaceState(null, "", target);
    }
  }, [font.id, theme.id, text, nickname, roomSession.activeRoom]);

  const guests = useMemo(() => {
    if (!roomSession.activeRoom) return [];
    return roomSession.activeRoom.members
      .filter((m) => m.clientId !== roomSession.activeRoom?.you)
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .slice(0, 3);
  }, [roomSession.activeRoom]);

  const totalPanes = 1 + guests.length;
  const inRoom = roomSession.activeRoom !== null;

  const gridTemplate: React.CSSProperties = useMemo(() => {
    if (totalPanes <= 1) {
      return { gridTemplateColumns: "1fr", gridTemplateRows: "1fr" };
    }
    if (totalPanes === 2) {
      return isNarrow
        ? { gridTemplateColumns: "1fr", gridTemplateRows: "1fr 1fr" }
        : { gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr" };
    }
    return { gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr 1fr" };
  }, [isNarrow, totalPanes]);

  const closePanel = useCallback(() => {
    setIsPanelOpen(false);
    roomSession.clearError();
    setFocusSignal((s) => s + 1);
  }, [roomSession]);

  const dividerColor = `${theme.text}22`;
  const localPlacement = getGridPlacement(0, totalPanes, isNarrow, dividerColor);

  return (
    <div
      style={{
        position: "relative",
        width: "100vw",
        height: "100vh",
        backgroundColor: theme.bg,
        overflow: "hidden",
      }}
    >
      <main
        style={{
          width: "100%",
          height: "100%",
          display: "grid",
          ...gridTemplate,
        }}
      >
        {/* Local user's pane always has priority (Left for 2, Big Left for 3, Top-Left for 4) */}
        <StagePane
          isLocal
          text={text}
          font={font}
          theme={theme}
          nickname={nickname.trim() || "anon"}
          showBadge={inRoom}
          gridStyle={localPlacement.gridStyle}
          borderStyle={localPlacement.borderStyle}
          onTextChange={setText}
          onFontChange={setFont}
          onThemeChange={setTheme}
          onReaction={roomSession.sendReaction}
          disableGlobalShortcuts={effectivePanelOpen}
          focusSignal={focusSignal}
        />

        {/* Guest panes */}
        {guests.map((guest, idx) => {
          const guestFont =
            FONTS.find((f) => f.id === guest.fontId) ?? FONTS[0];
          const guestTheme =
            THEMES.find((t) => t.id === guest.themeId) ?? THEMES[0];
          const placement = getGridPlacement(
            idx + 1,
            totalPanes,
            isNarrow,
            dividerColor,
          );

          return (
            <StagePane
              key={guest.clientId}
              isLocal={false}
              text={guest.text}
              font={guestFont}
              theme={guestTheme}
              nickname={guest.nickname}
              showBadge
              gridStyle={placement.gridStyle}
              borderStyle={placement.borderStyle}
              incomingReaction={
                roomSession.incomingReactions[guest.clientId] ?? null
              }
            />
          );
        })}
      </main>

      <RoomsPanel
        theme={theme}
        isOpen={effectivePanelOpen}
        onToggle={() => {
          if (effectivePanelOpen) {
            closePanel();
          } else {
            setIsPanelOpen(true);
          }
        }}
        onClose={closePanel}
        nickname={nickname}
        onNicknameChange={setNickname}
        rooms={roomSession.rooms}
        activeRoom={roomSession.activeRoom}
        status={roomSession.status}
        error={roomSession.error}
        onDismissError={roomSession.clearError}
        onCreateRoom={(name, incognito) => {
          roomSession.createRoom(name, incognito);
          closePanel();
        }}
        onJoinRoom={(id, name) => {
          roomSession.joinRoom(id, { roomName: name, mode: "join" });
          closePanel();
        }}
        onJoinIncognitoRoom={(name) => {
          roomSession.joinIncognitoRoom(name);
          closePanel();
        }}
        onLeaveRoom={() => {
          roomSession.leaveRoom();
          closePanel();
        }}
      />
    </div>
  );
}
