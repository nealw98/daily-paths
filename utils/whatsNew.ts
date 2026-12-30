import AsyncStorage from "@react-native-async-storage/async-storage";
import { WHATS_NEW } from "../constants/whatsNew";
import { qaLog } from "./qaLog";

const SEEN_KEY = "@daily_paths_whats_new_seen";

// Any of these means the app was used here before this launch.
const EARLIER_USE_KEYS = [
  "@daily_paths_device_id",
  "@daily_paths_last_activity_date",
  "first_use_date",
  "daily_paths_settings_v2",
  "daily_paths_settings_v1",
];

/**
 * True only for someone updating who hasn't seen this release's screen. A new
 * install is marked as having seen it, so it never appears there later.
 */
async function readShouldShow(): Promise<boolean> {
  try {
    const [seen, ...earlier] = await Promise.all(
      [SEEN_KEY, ...EARLIER_USE_KEYS].map((key) => AsyncStorage.getItem(key))
    );
    if (seen === WHATS_NEW.version) return false;
    const updating = seen != null || earlier.some((value) => value != null);
    qaLog("whats-new", updating ? "Showing What's New" : "New install, skipping What's New", {
      version: WHATS_NEW.version,
    });
    if (!updating) await markWhatsNewSeen();
    return updating;
  } catch (e) {
    qaLog("whats-new", "Check failed", { message: String(e) });
    return false;
  }
}

// Read as the app loads: the first launch writes these same keys moments later.
export const shouldShowWhatsNew = readShouldShow();

export async function markWhatsNewSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(SEEN_KEY, WHATS_NEW.version);
  } catch (e) {
    qaLog("whats-new", "Could not save seen", { message: String(e) });
  }
}
