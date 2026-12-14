import { FONTS, THEMES, type ColorTheme, type FontOption } from "./constants";

export function ThemeSelector({
  currentTheme,
  onSelect,
  compact = false,
}: {
  currentTheme: ColorTheme;
  onSelect: (t: ColorTheme) => void;
  compact?: boolean;
}) {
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
  onSelect,
  compact = false,
  twoColumns = false,
}: {
  currentFont: FontOption;
  textColor: string;
  onSelect: (f: FontOption) => void;
  compact?: boolean;
  twoColumns?: boolean;
}) {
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
