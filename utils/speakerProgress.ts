import AsyncStorage from "@react-native-async-storage/async-storage";
import { notifyUserDataChanged } from "../lib/syncEvents";

const STORAGE_KEY = "@daily_paths_speaker_progress";

export interface SpeakerProgress {
  positionMs: number;
  durationMs: number;
  rate: number;
  didFinish: boolean;
  updatedAt: string;
}

type ProgressMap = Record<string, SpeakerProgress>;

async function readMap(): Promise<ProgressMap> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function writeMap(map: ProgressMap): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  notifyUserDataChanged();
}

/**
 * Get saved progress for a single speaker.
 */
export async function getSpeakerProgress(
  speakerId: string
): Promise<SpeakerProgress | null> {
  const map = await readMap();
  return map[speakerId] ?? null;
}

/**
 * Save progress for a single speaker.
 * Merges into the existing map so other speakers are unaffected.
 */
export async function saveSpeakerProgress(
  speakerId: string,
  data: Omit<SpeakerProgress, "updatedAt">
): Promise<void> {
  const map = await readMap();
  map[speakerId] = {
    ...data,
    updatedAt: new Date().toISOString(),
  };
  await writeMap(map);
}

/**
 * Get progress for all speakers.
 */
export async function getAllSpeakerProgress(): Promise<ProgressMap> {
  return readMap();
}

/**
 * Clear saved progress for a single speaker.
 */
export async function clearSpeakerProgress(
  speakerId: string
): Promise<void> {
  const map = await readMap();
  delete map[speakerId];
  await writeMap(map);
}

// ─── Listening state shared by the Speakers list and Today ────────────────

/** A talk counts as "New" for this long after it was uploaded (SPEC §10). */
export const NEW_SPEAKER_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/** A talk stays "New" until it has been listened to this far (SPEC §10). */
export const NEW_SPEAKER_MIN_LISTEN_MS = 5 * 60 * 1000;

/** The person has played some of this talk (opening it without playing doesn't count). */
export function hasStartedSpeaker(progress: SpeakerProgress | null | undefined): boolean {
  return !!progress && (progress.didFinish || progress.positionMs > 0);
}

/**
 * The "New" rule (SPEC §10): uploaded (`created_at`) in the last 30 days and
 * not yet listened to past the first 5 minutes (or finished). Used by the Speakers list label and filter and by Today's
 * "N new" label, so they always agree.
 */
export function isNewSpeaker(
  speaker: { created_at?: string | null },
  progress: SpeakerProgress | null | undefined,
  now: number = Date.now(),
): boolean {
  if (progress && (progress.didFinish || progress.positionMs >= NEW_SPEAKER_MIN_LISTEN_MS)) return false;
  const ts = speaker.created_at ? Date.parse(speaker.created_at) : NaN;
  return !Number.isNaN(ts) && now - ts <= NEW_SPEAKER_WINDOW_MS;
}
