// Device and layout super properties for Mixpanel, so events can be split by
// phone / foldable (Duo, Galaxy Fold) / tablet and by the layout on screen.
//
//   device_form   "phone" | "foldable" | "tablet"
//   layout_mode   "phone" (bottom tab bar) | "rail" (tab rail beside the phone
//                 screens) | "side_by_side" (the two-pane wide layout)
//   device_model  raw model code: modelId on iOS ("iPhone19,4"), modelName on
//                 Android
//
// The layout rules are the app's own (hooks/useLayoutMode.ts and
// useTabsInRail in SideInsetGuard), so layout_mode always matches what's
// drawn. useLayoutAnalytics() keeps layout_mode current; it's mounted once,
// in SideInsetGuard.
import { useEffect, useRef } from "react";
import { AppState, Dimensions, Platform, useWindowDimensions } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Device from "expo-device";
import { initialWindowMetrics, useSafeAreaInsets } from "react-native-safe-area-context";
import type { Mixpanel } from "mixpanel-react-native";
import { isOpenCanvas, isWideLayout } from "../hooks/useLayoutMode";
import { stripSide } from "../components/layout/SideInsetGuard";
import { getMixpanel } from "./mixpanel";

export type DeviceForm = "phone" | "foldable" | "tablet";
export type LayoutModeProp = "phone" | "rail" | "side_by_side";

const STORAGE_KEY = "@daily_paths_device_form_v1";
// Wait for the window to settle (a rotation or Split View drag fires several
// sizes) before sending layout_changed.
const LAYOUT_SETTLE_MS = 1500;

// What this device has ever shown, kept across launches.
// seenPhoneType: expo-device called it a PHONE on some launch. Android decides
// PHONE / TABLET from the screen in use at launch, so a Galaxy Fold launched
// open reads TABLET; once it's been seen as a PHONE too, it's a foldable.
// seenOpenCanvas: the window has been big in both directions (isOpenCanvas).
type Seen = { seenPhoneType: boolean; seenOpenCanvas: boolean };
let seen: Seen = { seenPhoneType: false, seenOpenCanvas: false };

function deviceForm(): DeviceForm {
  if (seen.seenPhoneType && seen.seenOpenCanvas) return "foldable";
  if (Device.deviceType === Device.DeviceType.TABLET) return "tablet";
  return "phone";
}

export function layoutModeFor(
  width: number,
  height: number,
  insets: { left: number; right: number },
): LayoutModeProp {
  if (isWideLayout(width, height)) return "side_by_side";
  // Same rule as useTabsInRail: the Duo's strip (either display) or an open canvas.
  if (stripSide(insets) != null || isOpenCanvas(width, height)) return "rail";
  return "phone";
}

function deviceModel(): string | null {
  return Platform.OS === "ios" ? Device.modelId : Device.modelName;
}

let currentLayout: LayoutModeProp | null = null;

async function rememberSeen(next: Partial<Seen>): Promise<void> {
  const merged = { ...seen, ...next };
  if (merged.seenPhoneType === seen.seenPhoneType && merged.seenOpenCanvas === seen.seenOpenCanvas) return;
  seen = merged;
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(seen));
  } catch {}
}

/**
 * Called from initMixpanel before the instance is handed out, so the first
 * app_opened of every launch already carries all three properties.
 */
export async function registerDeviceProperties(mp: Mixpanel): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) seen = { ...seen, ...JSON.parse(raw) };
  } catch {}
  const { width, height } = Dimensions.get("window");
  await rememberSeen({
    seenPhoneType: seen.seenPhoneType || Device.deviceType === Device.DeviceType.PHONE,
    seenOpenCanvas: seen.seenOpenCanvas || isOpenCanvas(width, height),
  });
  const insets = initialWindowMetrics?.insets ?? { left: 0, right: 0 };
  currentLayout = layoutModeFor(width, height, insets);
  const props = { device_form: deviceForm(), layout_mode: currentLayout, device_model: deviceModel() };
  mp.registerSuperProperties(props);
  console.log("[ANALYTICS] Device properties:", props);
}

/**
 * Keeps layout_mode (and device_form, the first time a phone opens up) current
 * as the window changes, and sends one layout_changed per settled change while
 * the app is in the foreground.
 */
export function useLayoutAnalytics(): void {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const layout = layoutModeFor(width, height, insets);
  const openCanvas = isOpenCanvas(width, height);
  // The layout the last layout_changed (or launch) reported.
  const reported = useRef<LayoutModeProp | null>(null);

  useEffect(() => {
    const mp = getMixpanel();
    if (!mp) return; // registerDeviceProperties sets the launch values
    if (reported.current == null) reported.current = currentLayout ?? layout;

    if (openCanvas && !seen.seenOpenCanvas) {
      void rememberSeen({ seenOpenCanvas: true }).then(() =>
        mp.registerSuperProperties({ device_form: deviceForm() }),
      );
    }
    if (layout !== currentLayout) {
      console.log("[ANALYTICS] layout_mode:", currentLayout, "->", layout);
      currentLayout = layout;
      mp.registerSuperProperties({ layout_mode: layout });
    }

    const timer = setTimeout(() => {
      const from = reported.current;
      if (from == null || from === layout) return;
      reported.current = layout;
      if (AppState.currentState !== "active") return;
      mp.track("layout_changed", { from, to: layout });
      console.log("[ANALYTICS] layout_changed", { from, to: layout });
    }, LAYOUT_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [layout, openCanvas]);
}
