import { useMemo } from "react";
import { useSettings, getTextSizeMetrics } from "./useSettings";
import { typography as staticTypography, fonts } from "../constants/theme";

type Metrics = ReturnType<typeof getTextSizeMetrics>;

/**
 * Body styles from one set of size metrics. `useTypography()` builds it twice:
 * fixed (the "medium" step) for the app's own text, and scaled by the Text
 * Size setting for `typography.content`.
 */
function buildStyles(m: Metrics) {
  return {
    bodyLarge: {
      ...staticTypography.bodyLarge,
      fontSize: m.bodyLargeFontSize,
      lineHeight: m.bodyLargeLineHeight,
    },
    quoteBox: {
      ...staticTypography.quoteBox,
      fontSize: m.bodyLargeFontSize,
      lineHeight: Math.round(m.bodyLargeFontSize * 1.35),
    },
    body: {
      ...staticTypography.body,
      fontSize: m.bodyFontSize,
      lineHeight: m.bodyLineHeight,
    },
    bodySmall: {
      ...staticTypography.bodySmall,
      fontSize: m.bodySmallFontSize,
      lineHeight: m.bodySmallLineHeight,
    },
    label: {
      ...staticTypography.label,
      fontSize: m.labelFontSize,
      lineHeight: m.labelLineHeight,
    },
    caption: {
      ...staticTypography.caption,
      fontSize: m.captionFontSize,
      lineHeight: m.captionLineHeight,
    },
    // Flat metrics, kept for older call sites.
    bodyLargeFontSize: m.bodyLargeFontSize,
    bodyLargeLineHeight: m.bodyLargeLineHeight,
    bodyFontSize: m.bodyFontSize,
    bodyLineHeight: m.bodyLineHeight,
    bodySmallFontSize: m.bodySmallFontSize,
    bodySmallLineHeight: m.bodySmallLineHeight,
    labelFontSize: m.labelFontSize,
    labelLineHeight: m.labelLineHeight,
    captionFontSize: m.captionFontSize,
    captionLineHeight: m.captionLineHeight,
  };
}

// The app's own text (buttons, labels, lists, titles) stays at the default
// "medium" step whatever the Text Size setting says (SPEC §12).
const fixedStyles = buildStyles(getTextSizeMetrics("medium"));

/**
 * The typography system.
 *
 * - Top-level styles (`body`, `label`, `bodyLargeFontSize`…) are FIXED: use
 *   them for UI text. iOS Dynamic Type still applies, capped app-wide (see
 *   components/CappedText.tsx).
 * - `typography.content.*` follows the Text Size setting. Use it only for the
 *   text people read or write: the daily reading (body, quote, Thought for the
 *   Day, Today's practice), prayer text and journal entry text. Pair it with
 *   `maxFontSizeMultiplier={CONTENT_MAX_FONT_MULTIPLIER}` so Dynamic Type isn't
 *   capped there.
 */
export function useTypography() {
  const { settings } = useSettings();

  const typography = useMemo(
    () => ({
      h1: staticTypography.h1,
      h2: staticTypography.h2,
      h3: staticTypography.h3,
      h3FontSize: staticTypography.h3.fontSize,
      h3LineHeight: staticTypography.h3.lineHeight,
      ...fixedStyles,
      content: buildStyles(getTextSizeMetrics(settings.textSize)),
    }),
    [settings.textSize]
  );

  return {
    typography,
    fonts,
    textSize: settings.textSize,
  };
}
