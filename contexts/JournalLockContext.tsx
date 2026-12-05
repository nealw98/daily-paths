import React from "react";
import { AppState, Image, Keyboard, Platform, StyleSheet, View, type AppStateStatus } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as LocalAuthentication from "expo-local-authentication";
import { useSettings, type JournalLockAfter } from "../hooks/useSettings";
import { useTheme } from "../hooks/useTheme";
import { trackEvent } from "../utils/trackEvent";
import { ANALYTICS_EVENTS } from "../utils/analytics";
import { qaLog } from "../utils/qaLog";

/**
 * Journal lock (SPEC §13). The phone's own Face ID / Touch ID / passcode
 * (Android: fingerprint, face or screen lock) guards the private parts of the
 * app: the Notebook, the four journaling tools, the user's own prayers and
 * Backup & Restore. There is no app PIN and nothing biometric is stored; the
 * OS does all of it.
 *
 * - One unlock opens everything private for the session.
 * - Going to the background notes the time; coming back after longer than
 *   "Ask again after" locks again ("Immediately" locks on every background).
 * - While the lock is on, a plain cover hides the window whenever the app is
 *   not active, so the app switcher never shows journal content.
 * - If the phone loses its passcode, the lock turns itself off (and Settings
 *   says why) so nobody is locked out of their own entries.
 *
 * Screens never check this themselves: they're wrapped in JournalLockGate.
 */

const LOCK_AFTER_MS: Record<JournalLockAfter, number> = {
  immediately: 0,
  "1m": 60_000,
  "5m": 5 * 60_000,
};
/** Set when the lock turned itself off because the passcode was removed. */
const AUTO_OFF_KEY = "journal_lock_auto_off_v1";

export type JournalLockCapability = {
  /** The device has biometrics or at least a passcode/screen lock set. */
  available: boolean;
  /** How to name the method in copy: "Face ID", "Touch ID", "your passcode"… */
  methodLabel: string;
  /** Biometrics are enrolled (otherwise only the passcode is). */
  biometric: boolean;
};

type JournalLockValue = {
  /** The lock is switched on in Settings. */
  enabled: boolean;
  /** Private content must be hidden right now. */
  locked: boolean;
  lockAfter: JournalLockAfter;
  capability: JournalLockCapability;
  /** A system prompt is showing. */
  authenticating: boolean;
  /** The app is in the foreground (lock screens only prompt then). */
  appActive: boolean;
  /** Why the lock turned itself off, shown in Settings; null otherwise. */
  autoOffReason: string | null;
  /** Asks the OS to authenticate; resolves true when the journal is open. Single-flight. */
  unlock: () => Promise<boolean>;
  /** Turns the lock on or off, authenticating first. Resolves to the new state. */
  setEnabled: (on: boolean) => Promise<boolean>;
  setLockAfter: (after: JournalLockAfter) => Promise<void>;
};

const JournalLockContext = React.createContext<JournalLockValue | null>(null);

const UNAVAILABLE: JournalLockCapability = { available: false, methodLabel: "your passcode", biometric: false };

async function readCapability(): Promise<JournalLockCapability> {
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (level === LocalAuthentication.SecurityLevel.NONE) return UNAVAILABLE;
    const biometric = level >= LocalAuthentication.SecurityLevel.BIOMETRIC_WEAK;
    if (Platform.OS === "android") {
      return {
        available: true,
        biometric,
        methodLabel: biometric ? "your fingerprint or screen lock" : "your screen lock",
      };
    }
    if (!biometric) return { available: true, biometric, methodLabel: "your passcode" };
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    const methodLabel = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)
      ? "Face ID"
      : types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)
        ? "Touch ID"
        : "your passcode";
    return { available: true, biometric, methodLabel };
  } catch (e) {
    qaLog("journal-lock", "Capability check failed", { error: String(e) });
    return UNAVAILABLE;
  }
}

export function JournalLockProvider({ children }: { children: React.ReactNode }) {
  const { settings, loading, setJournalLockSettings } = useSettings();
  const { colors } = useTheme();
  const enabled = !loading && settings.journalLockEnabled;
  const lockAfter = settings.journalLockAfter;

  const [unlocked, setUnlocked] = React.useState(false);
  const [capability, setCapability] = React.useState<JournalLockCapability>(UNAVAILABLE);
  const [authenticating, setAuthenticating] = React.useState(false);
  const [appState, setAppState] = React.useState<AppStateStatus>((AppState.currentState as AppStateStatus | null) ?? "active");
  const [autoOffReason, setAutoOffReason] = React.useState<string | null>(null);

  const authenticatingRef = React.useRef(false);
  const inFlight = React.useRef<Promise<boolean> | null>(null);
  const backgroundAt = React.useRef<number | null>(null);
  const live = React.useRef({ enabled, lockAfter, capability });
  live.current = { enabled, lockAfter, capability };

  const locked = enabled && !unlocked;

  // Locking hides an entry being written: put its keyboard away too. The
  // entry stays mounted under the lock screen, so the draft survives.
  React.useEffect(() => {
    if (locked) Keyboard.dismiss();
  }, [locked]);

  React.useEffect(() => {
    AsyncStorage.getItem(AUTO_OFF_KEY)
      .then((v) => setAutoOffReason(v))
      .catch(() => {});
  }, []);

  /** Re-reads what the phone offers; turns the lock off if nothing is set any more. */
  const refreshCapability = React.useCallback(async () => {
    const next = await readCapability();
    setCapability(next);
    if (!next.available && live.current.enabled) {
      const reason =
        Platform.OS === "android"
          ? "Your phone no longer has a screen lock, so the notebook lock was turned off."
          : "Your phone no longer has a passcode, so the notebook lock was turned off.";
      qaLog("journal-lock", "Turned off: no passcode on the device");
      await setJournalLockSettings({ journalLockEnabled: false });
      setAutoOffReason(reason);
      AsyncStorage.setItem(AUTO_OFF_KEY, reason).catch(() => {});
      trackEvent(ANALYTICS_EVENTS.JOURNAL_LOCK_DISABLED, { reason: "no_passcode" });
    }
  }, [setJournalLockSettings]);

  React.useEffect(() => {
    if (loading) return;
    refreshCapability();
  }, [loading, refreshCapability]);

  React.useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      setAppState(next);
      // The Face ID / passcode sheet makes the app inactive; that's not leaving.
      if (authenticatingRef.current) return;
      if (next === "background") {
        if (backgroundAt.current == null) backgroundAt.current = Date.now();
      } else if (next === "active") {
        const since = backgroundAt.current;
        backgroundAt.current = null;
        refreshCapability();
        const { enabled: on, lockAfter: after } = live.current;
        if (on && since != null && Date.now() - since >= LOCK_AFTER_MS[after]) {
          setUnlocked(false);
        }
      }
    });
    return () => sub.remove();
  }, [refreshCapability]);

  /** One system prompt at a time, however many lock screens ask. */
  const authenticate = React.useCallback(async (promptMessage: string): Promise<boolean> => {
    if (inFlight.current) return inFlight.current;
    const run = (async () => {
      authenticatingRef.current = true;
      setAuthenticating(true);
      try {
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage,
          cancelLabel: "Cancel",
          // The device passcode is always the fallback (SPEC §13).
          disableDeviceFallback: false,
          requireConfirmation: false,
        });
        if (!result.success) qaLog("journal-lock", "Authentication did not succeed", { error: result.error });
        return result.success;
      } catch (e) {
        qaLog("journal-lock", "Authentication threw", { error: String(e) });
        return false;
      } finally {
        // AppState reports "active" again just after the sheet goes; keep
        // ignoring it until then so the prompt never counts as leaving.
        setTimeout(() => {
          authenticatingRef.current = false;
        }, 400);
        setAuthenticating(false);
        inFlight.current = null;
      }
    })();
    inFlight.current = run;
    return run;
  }, []);

  // The OS doesn't say whether biometrics or the passcode was used; report
  // what the device offers.
  const method = () => (live.current.capability.biometric ? "biometric" : "passcode");

  const unlock = React.useCallback(async () => {
    if (!live.current.enabled) return true;
    const ok = await authenticate("Unlock your journal");
    trackEvent(ok ? ANALYTICS_EVENTS.JOURNAL_UNLOCK_SUCCEEDED : ANALYTICS_EVENTS.JOURNAL_UNLOCK_FAILED, {
      method: method(),
    });
    if (ok) setUnlocked(true);
    return ok;
  }, [authenticate]);

  const setEnabled = React.useCallback(
    async (on: boolean) => {
      const current = live.current.enabled;
      if (on === current) return current;
      if (on && !live.current.capability.available) return false;
      const ok = await authenticate(on ? "Turn on the notebook lock" : "Turn off the notebook lock");
      if (!ok) return current;
      await setJournalLockSettings({ journalLockEnabled: on });
      // Whoever just authenticated may use the journal now.
      setUnlocked(true);
      if (on) {
        setAutoOffReason(null);
        AsyncStorage.removeItem(AUTO_OFF_KEY).catch(() => {});
      }
      trackEvent(on ? ANALYTICS_EVENTS.JOURNAL_LOCK_ENABLED : ANALYTICS_EVENTS.JOURNAL_LOCK_DISABLED, {});
      return on;
    },
    [authenticate, setJournalLockSettings]
  );

  const setLockAfter = React.useCallback(
    async (after: JournalLockAfter) => {
      await setJournalLockSettings({ journalLockAfter: after });
    },
    [setJournalLockSettings]
  );

  const value = React.useMemo<JournalLockValue>(
    () => ({
      enabled,
      locked,
      lockAfter,
      capability,
      authenticating,
      appActive: appState === "active",
      autoOffReason,
      unlock,
      setEnabled,
      setLockAfter,
    }),
    [enabled, locked, lockAfter, capability, authenticating, appState, autoOffReason, unlock, setEnabled, setLockAfter]
  );

  // App-switcher privacy: whenever the lock is on and the app isn't active
  // (except under our own Face ID sheet), cover the whole window.
  const showCover = enabled && appState !== "active" && !authenticating;

  return (
    <JournalLockContext.Provider value={value}>
      {children}
      {showCover ? (
        <View style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: colors.background }]} pointerEvents="none">
          <Image source={require("../assets/round-splash-icon.png")} style={styles.mark} resizeMode="contain" />
        </View>
      ) : null}
    </JournalLockContext.Provider>
  );
}

export function useJournalLock(): JournalLockValue {
  const ctx = React.useContext(JournalLockContext);
  if (!ctx) throw new Error("useJournalLock must be used within a JournalLockProvider");
  return ctx;
}

const styles = StyleSheet.create({
  cover: { alignItems: "center", justifyContent: "center", zIndex: 1000, elevation: 1000 },
  mark: { width: 96, height: 96 },
});
