import { useLayoutEffect, useState, type RefObject } from "react";
import { MAX_FONT_SIZE, snapToScale, type FontOption } from "./constants";

export interface StageInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
  compact: boolean;
  twoColFonts: boolean;
  phoneDock: boolean;
}

export function getStageInsets(
  width: number,
  height: number,
  hasControls: boolean,
): StageInsets {
  const isPhone = width < 680;

  if (!hasControls) {
    if (isPhone) {
      return {
        top: Math.min(42, Math.max(32, Math.round(height * 0.16))),
        bottom: Math.min(20, Math.max(10, Math.round(height * 0.06))),
        left: 16,
        right: 16,
        compact: true,
        twoColFonts: false,
        phoneDock: false,
      };
    }

    return {
      top: Math.min(56, Math.max(40, Math.round(height * 0.12))),
      bottom: Math.min(48, Math.max(20, Math.round(height * 0.08))),
      left: Math.min(48, Math.max(20, Math.round(width * 0.08))),
      right: Math.min(48, Math.max(20, Math.round(width * 0.08))),
      compact: width < 680 || height < 560,
      twoColFonts: false,
      phoneDock: false,
    };
  }

  const phoneDock = isPhone || height < 360;
  if (phoneDock) {
    return {
      top: 46,
      bottom: 52,
      left: 16,
      right: 16,
      compact: true,
      twoColFonts: false,
      phoneDock: true,
    };
  }

  const compact = height < 560;
  if (!compact) {
    return {
      top: 64,
      bottom: 64,
      left: 84,
      right: 84,
      compact: false,
      twoColFonts: false,
      phoneDock: false,
    };
  }

  const twoColFonts = height < 380;
  return {
    top: twoColFonts ? 42 : 48,
    bottom: twoColFonts ? 54 : 60,
    left: 38,
    right: twoColFonts ? 84 : 56,
    compact: true,
    twoColFonts,
    phoneDock: false,
  };
}

export function useAutoFontSize(
  containerRef: RefObject<HTMLDivElement | null>,
  text: string,
  font: FontOption,
  hasControls = true,
  placeholder = "TYPE...",
) {
  const [fontSize, setFontSize] = useState<number>(MAX_FONT_SIZE);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const calculate = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width <= 0 || height <= 0) return;

      const insets = getStageInsets(width, height, hasControls);
      const availableWidth = Math.min(800, width - insets.left - insets.right);
      const availableHeight = height - insets.top - insets.bottom;
      if (availableWidth <= 0 || availableHeight <= 0) return;

      const dummy = document.createElement("div");
      Object.assign(dummy.style, {
        position: "absolute",
        visibility: "hidden",
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
        fontFamily: font.family,
        fontWeight: font.weight,
        lineHeight: `${font.lineHeight}`,
        width: `${availableWidth}px`,
        textAlign: "left",
      });
      dummy.innerText = text.trim() || placeholder;
      document.body.appendChild(dummy);

      let min = 14;
      let max = MAX_FONT_SIZE;
      let best = min;

      while (min <= max) {
        const mid = Math.floor((min + max) / 2);
        dummy.style.fontSize = `${mid}px`;

        if (
          dummy.offsetHeight <= availableHeight &&
          dummy.offsetWidth <= availableWidth
        ) {
          best = mid;
          min = mid + 1;
        } else {
          max = mid - 1;
        }
      }

      document.body.removeChild(dummy);
      setFontSize(Math.min(MAX_FONT_SIZE, Math.max(14, snapToScale(best))));
    };

    calculate();

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(calculate)
        : null;
    observer?.observe(container);
    window.addEventListener("resize", calculate);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", calculate);
    };
  }, [text, font, containerRef, hasControls, placeholder]);

  return fontSize;
}
