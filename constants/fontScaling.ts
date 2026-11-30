/**
 * iOS / Android system text size (Dynamic Type) on top of the app's own sizes
 * (SPEC §12). Every <Text> is capped at UI_MAX_FONT_MULTIPLIER by
 * components/CappedText.tsx, so a large system size can't break buttons,
 * lists, tabs or the wide panes. The text people read or write (the daily
 * reading, prayers, journal entries) passes CONTENT_MAX_FONT_MULTIPLIER
 * instead, which lifts the cap.
 */
export const UI_MAX_FONT_MULTIPLIER = 1.3;
/** 0 = no maximum (React Native). */
export const CONTENT_MAX_FONT_MULTIPLIER = 0;
