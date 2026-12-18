// Orientation policy, in one place. Copied from Sober Dailies (lib/orientation.ts);
// Hands Off uses the same logic. Keep the three copies in step.
//
// The rule: phone-class displays stay portrait (every regular iPhone), while
// tablet-class displays (the Duo's inner screen, iPad) and the Duo's cover
// screen rotate freely. "Tablet-class" = the display's SHORT side is at least
// 600pt, the same threshold the wide layouts use (useLayoutMode).
//
// The Duo holds no lock on either display. That is what makes the unfold land
// in landscape (Neal, 2026-11-13): a portrait lock held on the cover is what
// iOS carries onto the inner display and then refuses to change. It has come
// up landscape every time since (Neal, 2026-12-17).
//
// Keep this rule QUIET. Every lockAsync/unlockAsync — even one that repeats
// the current lock — makes expo-screen-orientation ask iOS for a geometry
// update on the main thread. The November fold-handoff attempts (a 20-second
// landscape steer, a triple re-assert on every resize, AppState and root
// onLayout triggers) fired those requests while iOS was already resizing the
// scene for a fold, a close or an app-switcher snapshot; each request caused
// another re-layout, and iOS's watchdog killed the app (0x8BADF00D
// scene-update crash logs from the Duo, 2026-12-12 to 12-17). So: a native
// call only when the wanted lock actually changes, and no triggers but the
// display size.
import { Dimensions } from 'react-native';

let ScreenOrientation: any = null;
try { ScreenOrientation = require('expo-screen-orientation'); } catch {}

const TABLET_MIN_DIM = 600;

type Rule = 'portrait' | 'free';

// The lock last sent to native, so a repeat is skipped.
let applied: Rule | null = null;
// While a screen holds its own orientation (a full-screen reader that unlocks
// rotation on phones), the rule stands aside.
let suspended = false;
let watching = false;

// The Duo's cover screen is uniquely squat (~466×678pt); regular iPhones are
// all narrower and taller.
const looksLikeDuoCover = (short: number, long: number) =>
  short >= 440 && short <= 520 && long >= 600 && long <= 740;

function wantedRule(): Rule {
  const { width, height } = Dimensions.get('screen');
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  if (short >= TABLET_MIN_DIM) return 'free';
  if (looksLikeDuoCover(short, long)) return 'free';
  return 'portrait';
}

// force: re-send even if unchanged, for when something else (a screen that
// owned orientation) has changed the native lock behind the rule's back.
export async function applyDisplayOrientationRule(force = false): Promise<void> {
  if (!ScreenOrientation || suspended) return;
  const want = wantedRule();
  if (!force && want === applied) return;
  applied = want;
  try {
    if (want === 'free') {
      await ScreenOrientation.unlockAsync();
    } else {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    }
  } catch {
    applied = null; // let the next size change try again
  }
}

// Screens that hold their own orientation call these around their unlock.
// Resume re-sends the rule, since the screen changed the native lock.
export function suspendOrientationRule(): void {
  suspended = true;
}
export function resumeOrientationRule(): void {
  suspended = false;
  applyDisplayOrientationRule(true);
}

// Apply once now, then again only when the display changes (fold/unfold on
// the Duo or an Android foldable). Repeated size events during a resize or a
// snapshot cost nothing: the rule only reaches native when its answer changes.
// Called once from the app root; the subscription lives as long as the app.
export function watchDisplayOrientationRule(): void {
  if (watching) return;
  watching = true;
  applyDisplayOrientationRule();
  Dimensions.addEventListener('change', () => { applyDisplayOrientationRule(); });
}
