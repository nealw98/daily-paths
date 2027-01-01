import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../lib/supabase";
import { dateFromScheduledDay } from "./dateUtils";
import { qaLog } from "./qaLog";

/**
 * The article, guide, Step essay or other reading each reading recommends,
 * keyed by scheduled day_of_year.
 *
 * The list lives in the Supabase table reading_links, so changing a link needs
 * no app update. A 'general' day has nothing that truly extends its reading
 * and keeps the general link.
 */
const STORAGE_KEY = "reading_links_v3";
const REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000;

export interface ReadingLink {
  /** As the card shows it, with the page or reading's title in quotes. */
  title: string;
  /** The page on dailypaths.org. Not set when the link is another reading. */
  path?: string;
  /** Set when the link is another daily reading: its scheduled day_of_year. */
  day?: number;
}

type LinksByDay = Record<string, ReadingLink>;

interface StoredLinks {
  fetchedAt: number;
  byDay: LinksByDay;
}

let memory: StoredLinks | null = null;
let refreshing: Promise<void> | null = null;

/** The links already on the device, without waiting. */
export function linkInMemory(dayOfYear: number): ReadingLink | null {
  return memory?.byDay[dayOfYear] ?? null;
}

async function readStored(): Promise<void> {
  if (memory) return;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw && !memory) memory = JSON.parse(raw) as StoredLinks;
  } catch (e) {
    console.warn("[ReadingLinks] Failed to read cache", e);
  }
}

interface LinkRow {
  day_of_year: number;
  linked_day: number | null;
  path: string | null;
  title: string | null;
}

/** "November 25": the calendar name of a scheduled day. */
function scheduledDayLabel(day: number): string {
  // Any leap year has all 366 scheduled days.
  const date = dateFromScheduledDay(day, 2024);
  return date ? date.toLocaleDateString("en-US", { month: "long", day: "numeric" }) : "";
}

function toLink(row: LinkRow, readingTitles: Map<number, string>): ReadingLink | null {
  if (row.linked_day) {
    // Taken from the reading itself, so renaming a reading carries over.
    const title = readingTitles.get(row.linked_day);
    return title
      ? { title: `${scheduledDayLabel(row.linked_day)}: “${title}”`, day: row.linked_day }
      : null;
  }
  return row.title && row.path?.startsWith("/") ? { title: `“${row.title}”`, path: row.path } : null;
}

async function fetchRemote(): Promise<void> {
  try {
    const [links, readings] = await Promise.all([
      supabase.from("reading_links").select("day_of_year, linked_day, path, title"),
      supabase.from("readings").select("day_of_year, title"),
    ]);
    if (links.error) throw links.error;
    if (readings.error) throw readings.error;

    const readingTitles = new Map(
      (readings.data as { day_of_year: number; title: string }[]).map((r) => [r.day_of_year, r.title])
    );
    const byDay: LinksByDay = {};
    for (const row of links.data as LinkRow[]) {
      const link = toLink(row, readingTitles);
      if (link) byDay[row.day_of_year] = link;
    }
    // An empty answer means something is wrong with the table, not that every link was removed.
    if (!Object.keys(byDay).length) throw new Error("no links in response");

    memory = { fetchedAt: Date.now(), byDay };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(memory));
    qaLog("reading-links", "Fetched links", { count: Object.keys(byDay).length });
  } catch (e) {
    // Offline or unavailable: keep the stored links, or the general one.
    qaLog("reading-links", "Fetch failed", {
      message: (e as { message?: string })?.message ?? String(e),
    });
  }
}

/**
 * Calls onLink with the stored link for this day, then again if a refresh (at
 * most once a day) brings a new list.
 */
export async function loadReadingLink(
  dayOfYear: number,
  onLink: (link: ReadingLink | null) => void
): Promise<void> {
  await readStored();
  onLink(linkInMemory(dayOfYear));
  if (memory && Date.now() - memory.fetchedAt < REFRESH_INTERVAL_MS) return;
  refreshing ??= fetchRemote().finally(() => {
    refreshing = null;
  });
  await refreshing;
  onLink(linkInMemory(dayOfYear));
}
