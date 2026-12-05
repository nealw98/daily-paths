import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { isAgeCheckDue, runAgeCheck } from "../utils/ageAssurance";

/**
 * Runs the store age check (utils/ageAssurance.ts) on launch and whenever the
 * app returns to the foreground, at most once a day. Asking for the signal
 * lets Apple and Google show their own age-sharing, verification and parent
 * screens. The app shows nothing itself and never blocks: everything else is
 * the store's to handle. Renders nothing.
 *
 * Mounted once in app/_layout.tsx, only while the main app is showing.
 */

// QA (app/qa-logs.tsx): run the check now, skipping the once-a-day limit.
const listeners = new Set<() => void>();
export function runAgeCheckNow() {
  listeners.forEach((l) => l());
}

export function AgeAssuranceGate() {
  const running = useRef(false);

  const check = useCallback(async (force: boolean) => {
    if (running.current) return;
    if (!force && !(await isAgeCheckDue())) return;
    running.current = true;
    try {
      await runAgeCheck();
    } finally {
      running.current = false;
    }
  }, []);

  useEffect(() => {
    void check(false);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void check(false);
    });
    const listener = () => void check(true);
    listeners.add(listener);
    return () => {
      sub.remove();
      listeners.delete(listener);
    };
  }, [check]);

  return null;
}
