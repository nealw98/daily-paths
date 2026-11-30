// Pane plumbing for the wide Today (SPEC §11), copied from Sober Dailies:
// Today opens the tapped item in its right pane instead of pushing a screen.
// The screens stay routes; when one renders inside the pane, Today wraps it
// in <PaneProvider> and the screen uses these controls instead of the
// navigator. `expand` reopens the same content as its full-screen route
// (PaneExpandButton).
import React from "react";
import { useLocalSearchParams } from "expo-router";
import type { EntryType } from "../../constants/journalCategories";
import { useWideLayout } from "../../hooks/useLayoutMode";

export type PaneControls = {
  /** Leave this content; Today goes back to the Reading. */
  close?: () => void;
  /**
   * The expand button. Most content opens its full-screen route; the
   * Reading instead toggles `expanded` (Today hides its list, SPEC §11).
   */
  expand?: () => void;
  /** The Reading is expanded over Today's list: the button shows Collapse. */
  expanded?: boolean;
  /** "‹ Back" inside the pane (Journal opened from the Reading's "Write about this"). */
  back?: () => void;
  /** Open a journaling tool in this pane ("Write about this"). */
  openTool?: (type: EntryType) => void;
  /** Tell Today whether the pane holds unsaved writing, so it asks before switching. */
  setDirty?: (dirty: boolean) => void;
};

const PaneContext = React.createContext<PaneControls | null>(null);

export const PaneProvider = PaneContext.Provider;

/** Null outside a pane: screens then fall back to the router. */
export function usePane(): PaneControls | null {
  return React.useContext(PaneContext);
}

/**
 * True on a full-screen route that a pane's Expand opened (`expanded=1`)
 * while the window is still wide. There the Expand button becomes Collapse
 * and replaces Back. Narrow the window and it is the ordinary screen again.
 */
export function useExpandedRoute(): boolean {
  const { expanded } = useLocalSearchParams<{ expanded?: string }>();
  const pane = usePane();
  const wide = useWideLayout();
  return pane == null && expanded === "1" && wide;
}
