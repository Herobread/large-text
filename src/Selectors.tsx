import { useEffect, useRef, useState } from "react";
import { FONTS, THEMES, type ColorTheme, type FontOption } from "./constants";

export function ThemeSelector({
  currentTheme,
  onSelect,
  compact = false,
  docked = false,
}: {
  currentTheme: ColorTheme;
  onSelect: (t: ColorTheme) => void;
  compact?: boolean;
  docked?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!docked || !open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [docked, open]);

  if (docked) {
    return (
      <div
        ref={rootRef}
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "absolute",
          left: "12px",
          bottom: "10px",
          zIndex: 30,
        }}
      >
        {open && (
          <div
            style={{
              position: "absolute",
              left: 0,
              bottom: "42px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "10px",
              padding: "10px 8px",
              borderRadius: "999px",
              border: `1px solid ${currentTheme.text}28`,
              backgroundColor: `${currentTheme.bg}ee`,
              backdropFilter: "blur(12px)",
              boxShadow: "0 10px 28px rgba(0, 0, 0, 0.35)",
            }}
          >
            {THEMES.map((t) => {
              const isSelected = t.id === currentTheme.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onSelect(t);
                    setOpen(false);
                  }}
                  title={t.name}
                  style={{
                    width: "20px",
                    height: "20px",
                    borderRadius: "50%",
                    backgroundColor: t.dot,
                    border: isSelected
                      ? `2px solid ${currentTheme.text}`
                      : "2px solid transparent",
                    cursor: "pointer",
                    opacity: isSelected ? 1 : 0.65,
                    padding: 0,
                  }}
                />
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          title={`Theme: ${currentTheme.name}`}
          aria-label="Choose theme"
          style={{
            width: "32px",
            height: "32px",
            borderRadius: "50%",
            backgroundColor: currentTheme.dot,
            border: `2px solid ${currentTheme.text}66`,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 0,
          }}
        />
      </div>
    );
  }

  const dotSize = compact ? 15 : 20;

  return (
    <aside
      onClick={(e) => e.stopPropagation()}
      style={{
        position: "absolute",
        left: compact ? "10px" : "24px",
        top: "50%",
        transform: "translateY(-50%)",
        zIndex: 10,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: compact ? "9px" : "14px",
      }}
    >
      {THEMES.map((t) => {
        const isSelected = t.id === currentTheme.id;
        return (
          <button
            key={t.id}
            onClick={() => onSelect(t)}
            title={t.name}
            style={{
              width: `${dotSize}px`,
              height: `${dotSize}px`,
              borderRadius: "50%",
              backgroundColor: t.dot,
              border: isSelected
                ? `2px solid ${currentTheme.text}`
                : "2px solid transparent",
              outline: isSelected ? `2px solid ${t.dot}` : "none",
              outlineOffset: "2px",
              cursor: "pointer",
              opacity: isSelected ? 1 : 0.45,
              transition: "all 0.15s ease",
              padding: 0,
            }}
          />
        );
      })}
    </aside>
  );
}

export function FontSelector({
  currentFont,
  textColor,
  bgColor = "#0c0c0e",
  onSelect,
  compact = false,
  twoColumns = false,
  docked = false,
}: {
  currentFont: FontOption;
  textColor: string;
  bgColor?: string;
  onSelect: (f: FontOption) => void;
  compact?: boolean;
  twoColumns?: boolean;
  docked?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!docked || !open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [docked, open]);

  if (docked) {
    return (
      <div
        ref={rootRef}
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "absolute",
          right: "12px",
          bottom: "10px",
          zIndex: 30,
        }}
      >
        {open && (
          <div
            style={{
              position: "absolute",
              right: 0,
              bottom: "42px",
              display: "grid",
              gridTemplateColumns: "repeat(2, auto)",
              gap: "6px",
              padding: "8px",
              borderRadius: "14px",
              border: `1px solid ${textColor}28`,
              backgroundColor: `${bgColor}ee`,
              backdropFilter: "blur(12px)",
              boxShadow: "0 10px 28px rgba(0, 0, 0, 0.35)",
            }}
          >
            {FONTS.map((item) => {
              const isSelected = item.id === currentFont.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item);
                    setOpen(false);
                  }}
                  title={item.name}
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "10px",
                    border: isSelected
                      ? `2px solid ${textColor}`
                      : `1px solid ${textColor}26`,
                    backgroundColor: isSelected
                      ? `${textColor}18`
                      : "transparent",
                    color: textColor,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    fontFamily: item.family,
                    fontWeight: item.weight,
                    fontSize: "15px",
                    lineHeight: 1,
                    opacity: isSelected ? 1 : 0.65,
                    padding: 0,
                  }}
                >
                  Aa
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          title={`Font: ${currentFont.name}`}
          aria-label="Choose font"
          style={{
            width: "32px",
            height: "32px",
            borderRadius: "9px",
            border: `1px solid ${textColor}44`,
            backgroundColor: `${textColor}14`,
            color: textColor,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            fontFamily: currentFont.family,
            fontWeight: currentFont.weight,
            fontSize: "14px",
            lineHeight: 1,
            padding: 0,
          }}
        >
          Aa
        </button>
      </div>
    );
  }

  const btnSize = compact ? 32 : 46;

  return (
    <aside
      onClick={(e) => e.stopPropagation()}
      style={{
        position: "absolute",
        right: compact ? "10px" : "24px",
        top: "50%",
        transform: "translateY(-50%)",
        zIndex: 10,
        display: twoColumns ? "grid" : "flex",
        gridTemplateColumns: twoColumns ? "repeat(2, auto)" : undefined,
        flexDirection: twoColumns ? undefined : "column",
        gap: compact ? "6px" : "12px",
      }}
    >
      {FONTS.map((item) => {
        const isSelected = item.id === currentFont.id;
        return (
          <button
            key={item.id}
            onClick={() => onSelect(item)}
            title={item.name}
            style={{
              width: `${btnSize}px`,
              height: `${btnSize}px`,
              borderRadius: compact ? "9px" : "12px",
              border: isSelected
                ? `2px solid ${textColor}`
                : `1px solid ${textColor}26`,
              backgroundColor: isSelected ? `${textColor}18` : "transparent",
              color: textColor,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              fontFamily: item.family,
              fontWeight: item.weight,
              fontSize: compact ? "14px" : "19px",
              lineHeight: 1,
              opacity: isSelected ? 1 : 0.35,
              transition: "all 0.15s ease",
              padding: 0,
            }}
          >
            Aa
          </button>
        );
      })}
    </aside>
  );
}
