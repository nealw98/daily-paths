import { resumeSiteTrip, returnLinkDate } from "../utils/siteReturn";

/** Links that open the app, before expo-router follows them. */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  const date = returnLinkDate(path);
  if (!date) return path;
  // Still open on that reading, perhaps inside Today's pane: stay exactly there.
  if (!initial && resumeSiteTrip(date)) return null;
  return `/(tabs)/reading?date=${date}`;
}
