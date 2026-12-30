import AsyncStorage from "@react-native-async-storage/async-storage";
import { qaLog } from "./qaLog";

/**
 * The article, guide or Step essay each reading recommends, keyed by scheduled
 * day_of_year.
 *
 * dailypaths.org publishes the list (data/reading-links.json in dailypaths-web),
 * so changing a link needs no app update. A day that isn't listed has no page
 * that truly extends its reading and keeps the general link.
 */
const LINKS_URL = "https://dailypaths.org/reading-links.json";
const STORAGE_KEY = "reading_links_v1";
const REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000;

export interface ReadingLink {
  title: string;
  path: string;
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

async function fetchRemote(): Promise<void> {
  try {
    const response = await fetch(LINKS_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { links } = (await response.json()) as { links?: Record<string, Partial<ReadingLink>> };
    if (!links) throw new Error("no links in response");

    const byDay: LinksByDay = {};
    for (const [day, link] of Object.entries(links)) {
      if (link?.title && link.path?.startsWith("/")) {
        byDay[day] = { title: link.title, path: link.path, day: link.day };
      }
    }
    memory = { fetchedAt: Date.now(), byDay };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(memory));
    qaLog("reading-links", "Fetched links", { count: Object.keys(byDay).length });
  } catch (e) {
    // Offline or not published yet: keep the stored links, or the general one.
    qaLog("reading-links", "Fetch failed", {
      message: e instanceof Error ? e.message : String(e),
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
