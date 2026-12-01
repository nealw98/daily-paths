import React from "react";
import { Alert, AppState, Linking, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  ensureNotificationPermissions,
  getNotificationPermissionState,
} from "../utils/dailyReminder";
import { scheduleWeekOfNotifications } from "../utils/notificationSync";
import { trackEvent } from "../utils/trackEvent";
import { ANALYTICS_EVENTS } from "../utils/analytics";

console.log("[STARTUP] useSettings.ts module loading...");

const SETTINGS_STORAGE_KEY = "daily_paths_settings_v2";

export type TextSize = "extraSmall" | "small" | "medium" | "large" | "extraLarge";
export type ColorScheme = "light" | "dark" | "system";
/** How long the app may sit in the background before the journal locks again. */
export type JournalLockAfter = "immediately" | "1m" | "5m";

export interface AppSettings {
  textSize: TextSize;
  /** Selected color scheme id (e.g. "ocean-light", "forest-dark"). */
  themeId: string;
  /** Kept for backward compat and analytics; derived from theme when using themeId. */
  colorScheme: ColorScheme;
  dailyReminderEnabled: boolean;
  dailyReminderTime: string; // "HH:MM" in 24-hour format
  /** Journal lock (SPEC §13): Face ID / Touch ID / passcode on private screens. */
  journalLockEnabled: boolean;
  journalLockAfter: JournalLockAfter;
}

const defaultSettings: AppSettings = {
  textSize: "medium",
  themeId: "ocean-light",
  colorScheme: "light",
  dailyReminderEnabled: false,
  dailyReminderTime: "08:00",
  journalLockEnabled: false,
  journalLockAfter: "1m",
};

interface SettingsContextValue {
  settings: AppSettings;
  loading: boolean;
  setTextSize: (size: TextSize) => Promise<void>;
  setThemeId: (themeId: string) => Promise<void>;
  setColorScheme: (scheme: ColorScheme) => Promise<void>;
  /**
   * True when the OS has notifications blocked for the app and won't show a
   * permission prompt again. Re-checked on every foreground.
   */
  notificationsBlocked: boolean;
  /**
   * What reminder switches should display: the stored preference, unless the
   * OS is blocking notifications.
   */
  dailyReminderActive: boolean;
  /**
   * Turns the reminder on or off and reschedules notifications. Resolves to
   * whether the reminder ended up on. If the OS has notifications blocked, an
   * alert offering to open system Settings is shown and this resolves false.
   */
  setDailyReminderEnabled: (enabled: boolean) => Promise<boolean>;
  /** Saves the reminder time and reschedules notifications. */
  setDailyReminderTime: (time: string) => Promise<void>;
  /**
   * Saves the journal lock settings. Only JournalLockContext calls this: it
   * asks for authentication before turning the lock on or off.
   */
  setJournalLockSettings: (
    partial: Partial<Pick<AppSettings, "journalLockEnabled" | "journalLockAfter">>
  ) => Promise<void>;
}

function showNotificationsBlockedAlert() {
  const where = Platform.OS === "ios" ? "iOS Settings" : "your phone's Settings";
  Alert.alert(
    "Notifications are turned off",
    `Notifications for Daily Paths are turned off in ${where}. To get the Thought for the Day, turn on notifications for Daily Paths there.`,
    [
      { text: "Not Now", style: "cancel" },
      { text: "Open Settings", onPress: () => Linking.openSettings() },
    ]
  );
}

const SettingsContext = React.createContext<SettingsContextValue | undefined>(
  undefined
);

async function loadSettings(): Promise<AppSettings> {
  try {
    const rawV2 = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<AppSettings>;
      const loaded = { ...defaultSettings, ...parsed };
      if (loaded.themeId == null || loaded.themeId === "") {
        loaded.themeId = parsed.colorScheme === "dark" ? "ocean-dark" : "ocean-light";
      }
      // Migrate legacy palettes to current ids
      if (loaded.themeId === "bold-berry-light" || loaded.themeId === "bold-berry-dark" || loaded.themeId === "bold-berry") loaded.themeId = "ocean-light";
      if (loaded.themeId === "rose-petal" || loaded.themeId === "purple-sunset") loaded.themeId = "ocean-light";
      if (loaded.themeId === "earthy-light" || loaded.themeId === "earthy-dark" || loaded.themeId === "earthy") loaded.themeId = "deep-sea";
      if (loaded.themeId === "cotton-candy" || loaded.themeId === "twilight-sky" || loaded.themeId === "desert-sunset" || loaded.themeId === "rose-quartz") loaded.themeId = "ocean-light";
      return loaded;
    }
    const rawV1 = await AsyncStorage.getItem("daily_paths_settings_v1");
    if (rawV1) {
      const parsed = JSON.parse(rawV1) as Partial<AppSettings>;
      const themeId =
        parsed.colorScheme === "dark"
          ? "ocean-dark"
          : parsed.colorScheme === "light"
            ? "ocean-light"
            : "ocean-light";
      const migrated: AppSettings = {
        ...defaultSettings,
        textSize: parsed.textSize ?? defaultSettings.textSize,
        themeId,
        colorScheme: themeId === "ocean-dark" ? "dark" : "light",
        dailyReminderEnabled: parsed.dailyReminderEnabled ?? defaultSettings.dailyReminderEnabled,
        dailyReminderTime: parsed.dailyReminderTime ?? defaultSettings.dailyReminderTime,
      };
      await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
    return defaultSettings;
  } catch (e) {
    console.warn("Failed to load app settings, using defaults", e);
    return defaultSettings;
  }
}

async function saveSettings(next: AppSettings) {
  try {
    await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch (e) {
    console.warn("Failed to save app settings", e);
  }
}

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  console.log("[STARTUP] SettingsProvider rendering...");
  const [settings, setSettings] = React.useState<AppSettings>(defaultSettings);
  const [loading, setLoading] = React.useState(true);
  const [notificationsBlocked, setNotificationsBlocked] = React.useState(false);
  // Latest settings, readable synchronously so updates can be computed and
  // persisted before anything that reads them back from storage runs.
  const settingsRef = React.useRef<AppSettings>(defaultSettings);

  React.useEffect(() => {
    console.log("[STARTUP] SettingsProvider useEffect running - loading settings...");
    let mounted = true;
    (async () => {
      try {
        const loaded = await loadSettings();
        console.log("[STARTUP] Settings loaded successfully:", loaded);
        if (mounted) {
          settingsRef.current = loaded;
          setSettings(loaded);
          setLoading(false);
        }
      } catch (err) {
        console.error("[STARTUP] ERROR loading settings:", err);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const updateSettings = React.useCallback(
    async (partial: Partial<AppSettings>) => {
      const next = { ...settingsRef.current, ...partial };
      settingsRef.current = next;
      setSettings(next);
      // Awaited so the notification scheduler, which reads settings from
      // storage, never sees the previous values.
      await saveSettings(next);
    },
    []
  );

  // Keep the switch honest about OS-level permission, and keep the schedule
  // fresh: re-check on launch and every time the app comes to the foreground.
  React.useEffect(() => {
    if (loading) return;
    const refresh = async () => {
      try {
        const state = await getNotificationPermissionState();
        setNotificationsBlocked(state === "blocked");
        if (state === "granted" && settingsRef.current.dailyReminderEnabled) {
          await scheduleWeekOfNotifications();
        }
      } catch (e) {
        console.warn("[Settings] Failed to refresh notification state", e);
      }
    };
    refresh();
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") refresh();
    });
    return () => sub.remove();
  }, [loading]);

  const setTextSize = React.useCallback(
    async (size: TextSize) => {
      await updateSettings({ textSize: size });
    },
    [updateSettings]
  );

  const setThemeId = React.useCallback(
    async (themeId: string) => {
      const colorScheme: ColorScheme = themeId.endsWith("-dark") ? "dark" : "light";
      await updateSettings({ themeId, colorScheme });
    },
    [updateSettings]
  );

  const setColorScheme = React.useCallback(
    async (scheme: ColorScheme) => {
      if (scheme === "system") {
        await updateSettings({ colorScheme: "system" });
      } else {
        const themeId = scheme === "dark" ? "ocean-dark" : "ocean-light";
        await updateSettings({ colorScheme: scheme, themeId });
      }
    },
    [updateSettings]
  );

  const setDailyReminderEnabled = React.useCallback(
    async (enabled: boolean) => {
      if (!enabled) {
        await updateSettings({ dailyReminderEnabled: false });
        // Clears the schedule (queued behind any run already in progress).
        await scheduleWeekOfNotifications();
        return false;
      }

      const permission = await ensureNotificationPermissions();
      if (permission !== "granted") {
        setNotificationsBlocked(true);
        trackEvent(ANALYTICS_EVENTS.NOTIFICATION_PERMISSION_DENIED, {
          platform: Platform.OS,
        }, true);
        showNotificationsBlockedAlert();
        return false;
      }

      setNotificationsBlocked(false);
      await updateSettings({ dailyReminderEnabled: true });
      await scheduleWeekOfNotifications();
      return true;
    },
    [updateSettings]
  );

  const setDailyReminderTime = React.useCallback(
    async (time: string) => {
      await updateSettings({ dailyReminderTime: time });
      await scheduleWeekOfNotifications();
    },
    [updateSettings]
  );

  const setJournalLockSettings = React.useCallback(
    async (partial: Partial<Pick<AppSettings, "journalLockEnabled" | "journalLockAfter">>) => {
      await updateSettings(partial);
    },
    [updateSettings]
  );

  const value = React.useMemo<SettingsContextValue>(
    () => ({
      settings,
      loading,
      setTextSize,
      setThemeId,
      setColorScheme,
      notificationsBlocked,
      dailyReminderActive: settings.dailyReminderEnabled && !notificationsBlocked,
      setDailyReminderEnabled,
      setDailyReminderTime,
      setJournalLockSettings,
    }),
    [
      setJournalLockSettings,
      settings,
      loading,
      notificationsBlocked,
      setTextSize,
      setThemeId,
      setColorScheme,
      setDailyReminderEnabled,
      setDailyReminderTime,
    ]
  );

  return React.createElement(SettingsContext.Provider, { value }, children);
};

export function useSettings(): SettingsContextValue {
  const ctx = React.useContext(SettingsContext);
  if (!ctx) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return ctx;
}

export function getTextSizeMetrics(textSize: TextSize): {
  h3FontSize: number;
  h3LineHeight: number;
  bodyLargeFontSize: number;
  bodyLargeLineHeight: number;
  bodyFontSize: number;
  bodyLineHeight: number;
  bodySmallFontSize: number;
  bodySmallLineHeight: number;
  labelFontSize: number;
  labelLineHeight: number;
  captionFontSize: number;
  captionLineHeight: number;
  // Deprecated legacy metrics
  favoriteFontSize: number;
  favoriteLineHeight: number;
  favoriteDateFontSize: number;
} {
  // Android renders fonts visually smaller than iOS at the same point size.
  // Set to 2 to compensate if needed; 0 for identical sizing across platforms.
  const androidBump = 0;
  
  switch (textSize) {
    case "extraSmall":
      return {
        h3FontSize: 20 + androidBump,
        h3LineHeight: 26 + androidBump,
        bodyLargeFontSize: 15 + androidBump,
        bodyLargeLineHeight: 26 + androidBump,
        bodyFontSize: 13 + androidBump,
        bodyLineHeight: 23 + androidBump,
        bodySmallFontSize: 12 + androidBump,
        bodySmallLineHeight: 20 + androidBump,
        labelFontSize: 11 + androidBump,
        labelLineHeight: 16 + androidBump,
        captionFontSize: 10 + androidBump,
        captionLineHeight: 14 + androidBump,
        favoriteFontSize: 14 + androidBump,
        favoriteLineHeight: 18 + androidBump,
        favoriteDateFontSize: 12 + androidBump,
      };
    case "small":
      return {
        h3FontSize: 22 + androidBump,
        h3LineHeight: 28 + androidBump,
        bodyLargeFontSize: 17 + androidBump,
        bodyLargeLineHeight: 29 + androidBump,
        bodyFontSize: 15 + androidBump,
        bodyLineHeight: 26 + androidBump,
        bodySmallFontSize: 13 + androidBump,
        bodySmallLineHeight: 22 + androidBump,
        labelFontSize: 12 + androidBump,
        labelLineHeight: 18 + androidBump,
        captionFontSize: 11 + androidBump,
        captionLineHeight: 15 + androidBump,
        favoriteFontSize: 15 + androidBump,
        favoriteLineHeight: 20 + androidBump,
        favoriteDateFontSize: 13 + androidBump,
      };
    case "large":
      return {
        h3FontSize: 28 + androidBump,
        h3LineHeight: 36 + androidBump,
        bodyLargeFontSize: 24 + androidBump,
        bodyLargeLineHeight: 40 + androidBump,
        bodyFontSize: 22 + androidBump,
        bodyLineHeight: 37 + androidBump,
        bodySmallFontSize: 18 + androidBump,
        bodySmallLineHeight: 28 + androidBump,
        labelFontSize: 16 + androidBump,
        labelLineHeight: 24 + androidBump,
        captionFontSize: 14 + androidBump,
        captionLineHeight: 20 + androidBump,
        favoriteFontSize: 18 + androidBump,
        favoriteLineHeight: 24 + androidBump,
        favoriteDateFontSize: 16 + androidBump,
      };
    case "extraLarge":
      return {
        h3FontSize: 32 + androidBump,
        h3LineHeight: 42 + androidBump,
        bodyLargeFontSize: 28 + androidBump,
        bodyLargeLineHeight: 46 + androidBump,
        bodyFontSize: 26 + androidBump,
        bodyLineHeight: 43 + androidBump,
        bodySmallFontSize: 22 + androidBump,
        bodySmallLineHeight: 34 + androidBump,
        labelFontSize: 18 + androidBump,
        labelLineHeight: 28 + androidBump,
        captionFontSize: 16 + androidBump,
        captionLineHeight: 22 + androidBump,
        favoriteFontSize: 20 + androidBump,
        favoriteLineHeight: 26 + androidBump,
        favoriteDateFontSize: 18 + androidBump,
      };
    case "medium":
    default:
      return {
        h3FontSize: 24 + androidBump,
        h3LineHeight: 30 + androidBump,
        bodyLargeFontSize: 19 + androidBump,
        bodyLargeLineHeight: 32 + androidBump,
        bodyFontSize: 18 + androidBump,
        bodyLineHeight: 31 + androidBump,
        bodySmallFontSize: 15 + androidBump,
        bodySmallLineHeight: 24 + androidBump,
        labelFontSize: 13 + androidBump,
        labelLineHeight: 20 + androidBump,
        captionFontSize: 12 + androidBump,
        captionLineHeight: 16 + androidBump,
        favoriteFontSize: 16 + androidBump,
        favoriteLineHeight: 21 + androidBump,
        favoriteDateFontSize: 14 + androidBump,
      };
  }
}

