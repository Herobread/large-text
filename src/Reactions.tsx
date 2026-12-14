import { useCallback, useEffect, useRef } from "react";
import { EMOJIS, type ColorTheme } from "./constants";

/**
 * Generates true physics-based parabolic trajectory keyframes with:
 * - Upward ballistic impulse & random horizontal velocity vector
 * - Gravitational acceleration (curved apex & descent)
 * - Snappy burst pop scale & graceful fade-out
 */
function generatePhysicsKeyframes(
  speed: number,
  angleRad: number,
  gravity: number,
  durationSec: number,
  steps = 16,
): Keyframe[] {
  let vx = Math.cos(angleRad) * speed;
  let vy = Math.sin(angleRad) * speed;
  let x = 0;
  let y = 0;
  const dt = durationSec / steps;
  const drag = 0.985;
  const keyframes: Keyframe[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;

    let scale: number;
    if (t < 0.08) {
      scale = 0.25 + (t / 0.08) * 1.1;
    } else if (t < 0.22) {
      scale = 1.35 - ((t - 0.08) / 0.14) * 0.32;
    } else if (t < 0.65) {
      scale = 1.03 - ((t - 0.22) / 0.43) * 0.08;
    } else {
      scale = 0.95 - ((t - 0.65) / 0.35) * 0.3;
    }

    let opacity: number;
    if (t < 0.05) {
      opacity = t / 0.05;
    } else if (t < 0.65) {
      opacity = 1;
    } else {
      opacity = Math.max(0, 1 - (t - 0.65) / 0.35);
    }

    keyframes.push({
      transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(2)})`,
      opacity: Number(opacity.toFixed(2)),
      offset: Number(t.toFixed(4)),
    });

    x += vx * dt;
    y += vy * dt;
    vy += gravity * dt;
    vx *= drag;
  }

  return keyframes;
}

export interface ReactionsProps {
  theme: ColorTheme;
  showBar?: boolean;
  compact?: boolean;
  phoneDock?: boolean;
  disableShortcuts?: boolean;
  onReact?: (index: number) => void;
  incomingReaction?: { seq: number; index: number } | null;
}

export function Reactions({
  theme,
  showBar = true,
  compact = false,
  phoneDock = false,
  disableShortcuts = false,
  onReact,
  incomingReaction,
}: ReactionsProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const activeKeysRef = useRef<Set<number>>(new Set());
  const activePointersRef = useRef<Map<number, number>>(new Map());
  const showerIntervalRef = useRef<number | null>(null);
  const lastSeqRef = useRef<number>(0);

  const isMac =
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPod|iPad/.test(navigator.platform || navigator.userAgent);
  const modKeyLabel = isMac ? "⌘" : "Ctrl";

  const spawnParticle = useCallback(
    (index: number, notifyParent: boolean) => {
      if (index < 0 || index >= EMOJIS.length) return;

      if (notifyParent) {
        onReact?.(index);
      }

      const emoji = EMOJIS[index];
      const btn = buttonRefs.current[index];
      const container = containerRef.current;
      if (!container) return;

      const containerRect = container.getBoundingClientRect();
      const paneWidth = containerRect.width || window.innerWidth;
      const paneHeight = containerRect.height || window.innerHeight;

      let startX = paneWidth / 2;
      let startY = paneHeight - (compact ? 34 : 47);

      if (btn) {
        const rect = btn.getBoundingClientRect();
        startX = rect.left - containerRect.left + rect.width / 2;
        startY = rect.top - containerRect.top + rect.height * 0.25;
      } else {
        const slotStep = compact ? 40 : 58;
        const totalWidth = EMOJIS.length * slotStep;
        const leftOffset = (paneWidth - totalWidth) / 2;
        startX = leftOffset + index * slotStep + slotStep / 2;
      }

      const centerBias =
        (index - (EMOJIS.length - 1) / 2) / ((EMOJIS.length - 1) / 2);
      const baseAngleDeg = -90 - centerBias * 22;
      const angleDeg = baseAngleDeg + (Math.random() - 0.5) * 60;
      const angleRad = (angleDeg * Math.PI) / 180;

      // Scale launch speed to pane height so particles arc nicely in split tiles
      const heightScale = Math.min(1, Math.max(0.55, paneHeight / 750));
      const speed = (700 + Math.random() * 220) * heightScale;
      const gravity = (950 + Math.random() * 150) * heightScale;
      const durationSec = 1.25 + Math.random() * 0.3;
      const durationMs = durationSec * 1000;

      const jitterX = (Math.random() - 0.5) * 10;
      const jitterY = (Math.random() - 0.5) * 6;
      const size = (compact ? 32 : 42) + Math.random() * 8;

      const el = document.createElement("div");
      el.textContent = emoji;
      Object.assign(el.style, {
        position: "absolute",
        left: `${startX + jitterX}px`,
        top: `${startY + jitterY}px`,
        width: "48px",
        height: "48px",
        marginLeft: "-24px",
        marginTop: "-24px",
        fontSize: `${Math.round(size)}px`,
        lineHeight: "48px",
        textAlign: "center",
        pointerEvents: "none",
        userSelect: "none",
        willChange: "transform, opacity",
        textShadow: "0 2px 8px rgba(0, 0, 0, 0.2)",
        fontFamily:
          '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif',
      });

      container.appendChild(el);

      if (container.childElementCount > 120) {
        container.firstElementChild?.remove();
      }

      const keyframes = generatePhysicsKeyframes(
        speed,
        angleRad,
        gravity,
        durationSec,
        16,
      );

      const animation = el.animate(keyframes, {
        duration: durationMs,
        fill: "forwards",
      });

      animation.onfinish = () => {
        el.remove();
      };

      const icon = btn?.querySelector<HTMLElement>(".reaction-icon");
      if (icon) {
        icon.getAnimations().forEach((a) => a.cancel());
        icon.animate(
          [
            { transform: "scale(1)", easing: "ease-out" },
            {
              transform: "scale(0.72) translateY(2px)",
              offset: 0.25,
              easing: "ease-out",
            },
            {
              transform: "scale(1.22) translateY(-2px)",
              offset: 0.6,
              easing: "cubic-bezier(0.175, 0.885, 0.32, 1.275)",
            },
            { transform: "scale(1) translateY(0)", offset: 1 },
          ],
          { duration: 200 },
        );
      }
    },
    [compact, onReact],
  );

  // Trigger particle bursts from remote guests
  useEffect(() => {
    if (!incomingReaction) return;
    if (incomingReaction.seq <= lastSeqRef.current) return;
    lastSeqRef.current = incomingReaction.seq;
    spawnParticle(incomingReaction.index, false);
  }, [incomingReaction, spawnParticle]);

  const getActiveIndices = useCallback((): Set<number> => {
    const indices = new Set<number>();
    for (const idx of activeKeysRef.current) {
      indices.add(idx);
    }
    for (const idx of activePointersRef.current.values()) {
      indices.add(idx);
    }
    return indices;
  }, []);

  const stopShower = useCallback(() => {
    if (showerIntervalRef.current !== null) {
      window.clearInterval(showerIntervalRef.current);
      showerIntervalRef.current = null;
    }
  }, []);

  const startShowerIfNeeded = useCallback(() => {
    if (showerIntervalRef.current !== null) return;
    showerIntervalRef.current = window.setInterval(() => {
      const active = getActiveIndices();
      if (active.size === 0) {
        stopShower();
        return;
      }
      for (const idx of active) {
        spawnParticle(idx, true);
      }
    }, 85);
  }, [getActiveIndices, spawnParticle, stopShower]);

  const checkStopShower = useCallback(() => {
    if (getActiveIndices().size === 0) {
      stopShower();
    }
  }, [getActiveIndices, stopShower]);

  useEffect(() => {
    if (!showBar || disableShortcuts) {
      activeKeysRef.current.clear();
      checkStopShower();
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey) return;
      const hasModifier = e.ctrlKey || e.metaKey;
      if (!hasModifier) return;

      const activeTag = document.activeElement?.tagName;
      if (activeTag === "INPUT") return;

      let index = -1;
      const digitCodeMatch = e.code.match(/^(?:Digit|Numpad)([1-9])$/);
      if (digitCodeMatch) {
        index = parseInt(digitCodeMatch[1], 10) - 1;
      } else if (e.key >= "1" && e.key <= String(EMOJIS.length)) {
        index = parseInt(e.key, 10) - 1;
      }

      if (index >= 0 && index < EMOJIS.length) {
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;

        if (!activeKeysRef.current.has(index)) {
          activeKeysRef.current.add(index);
          spawnParticle(index, true);
          startShowerIfNeeded();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Control" || e.key === "Meta" || (!e.ctrlKey && !e.metaKey)) {
        activeKeysRef.current.clear();
        checkStopShower();
        return;
      }

      let index = -1;
      const digitCodeMatch = e.code.match(/^(?:Digit|Numpad)([1-9])$/);
      if (digitCodeMatch) {
        index = parseInt(digitCodeMatch[1], 10) - 1;
      } else if (e.key >= "1" && e.key <= String(EMOJIS.length)) {
        index = parseInt(e.key, 10) - 1;
      }

      if (index >= 0 && index < EMOJIS.length) {
        activeKeysRef.current.delete(index);
        checkStopShower();
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    window.addEventListener("keyup", handleKeyUp, { capture: true });
    return () => {
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
      window.removeEventListener("keyup", handleKeyUp, { capture: true });
    };
  }, [checkStopShower, disableShortcuts, showBar, spawnParticle, startShowerIfNeeded]);

  useEffect(() => {
    const handleBlur = () => {
      activeKeysRef.current.clear();
      activePointersRef.current.clear();
      stopShower();
    };
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("blur", handleBlur);
    };
  }, [stopShower]);

  useEffect(() => {
    const container = containerRef.current;
    return () => {
      if (showerIntervalRef.current !== null) {
        window.clearInterval(showerIntervalRef.current);
        showerIntervalRef.current = null;
      }
      if (container) {
        container.innerHTML = "";
      }
    };
  }, []);

  const btnSize = phoneDock ? 32 : compact ? 36 : 46;

  return (
    <>
      <div
        ref={containerRef}
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          zIndex: 60,
          overflow: "hidden",
        }}
      />

      {showBar && (
        <aside
          className={phoneDock ? "no-scrollbar" : undefined}
          onClick={(e) => e.stopPropagation()}
          style={
            {
              position: "absolute",
              bottom: phoneDock ? "10px" : compact ? "12px" : "24px",
              left: "50%",
              transform: "translateX(-50%)",
              display: "flex",
              gap: phoneDock ? "4px" : compact ? "6px" : "12px",
              zIndex: 20,
              maxWidth: phoneDock ? "calc(100% - 104px)" : "calc(100% - 24px)",
              overflowX: phoneDock ? "auto" : "visible",
              "--reaction-hover-bg": `${theme.text}18`,
            } as React.CSSProperties
          }
        >
          {EMOJIS.map((emoji, index) => (
            <button
              key={emoji}
              ref={(el) => {
                buttonRefs.current[index] = el;
              }}
              className="reaction-btn"
              onPointerDown={(e) => {
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore pointer capture errors
                }
                activePointersRef.current.set(e.pointerId, index);
                spawnParticle(index, true);
                startShowerIfNeeded();
              }}
              onPointerUp={(e) => {
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // Ignore
                }
                activePointersRef.current.delete(e.pointerId);
                checkStopShower();
              }}
              onPointerCancel={(e) => {
                activePointersRef.current.delete(e.pointerId);
                checkStopShower();
              }}
              onLostPointerCapture={(e) => {
                activePointersRef.current.delete(e.pointerId);
                checkStopShower();
              }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.detail === 0) {
                  spawnParticle(index, true);
                }
              }}
              title={`React with ${emoji} (${modKeyLabel}+${index + 1})`}
              aria-label={`Reaction ${emoji}, shortcut ${modKeyLabel}+${index + 1}`}
              style={{
                position: "relative",
                width: `${btnSize}px`,
                height: `${btnSize}px`,
                flexShrink: 0,
                borderRadius: phoneDock || compact ? "9px" : "12px",
                border: `1px solid ${theme.text}26`,
                backgroundColor: "transparent",
                color: theme.text,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                fontSize: phoneDock ? "17px" : compact ? "18px" : "22px",
                userSelect: "none",
                padding: 0,
              }}
            >
              <span
                className="reaction-icon"
                style={{
                  display: "inline-block",
                  transform: "translateY(-1px)",
                  pointerEvents: "none",
                  willChange: "transform",
                }}
              >
                {emoji}
              </span>
              {!compact && (
                <span
                  className="reaction-shortcut-badge"
                  style={{ color: theme.text }}
                >
                  {index + 1}
                </span>
              )}
            </button>
          ))}
        </aside>
      )}
    </>
  );
}
