/**
 * The way back from dailypaths.org to the reading someone left.
 *
 * The app normally returns to today's reading whenever it is reopened. After a
 * trip to the website it stays on the reading the link was tapped on instead.
 */
const TRIP_MS = 60 * 60 * 1000;

let trip: { dateKey: string; at: number } | null = null;

export function leaveForSite(dateKey: string): void {
  trip = { dateKey, at: Date.now() };
}

/** True while someone is away on, or just back from, the website. */
export function isOnSiteTrip(dateKey: string): boolean {
  return trip?.dateKey === dateKey && Date.now() - trip.at < TRIP_MS;
}

/** Another day was chosen in the app, so there is nothing to come back to. */
export function endSiteTrip(): void {
  trip = null;
}

const LINK = /^dailypaths:\/{2,3}reading\/?\?(?:.*&)?date=(\d{4}-\d{2}-\d{2})(?:&|$)/;

/** The date in the website's "Back to your reading" link, or null for any other link. */
export function returnLinkDate(url: string): string | null {
  return LINK.exec(url)?.[1] ?? null;
}

/**
 * Called when that link is tapped while the app is still open. True when the
 * app is already on that reading, so nothing needs to move.
 */
export function resumeSiteTrip(dateKey: string): boolean {
  if (trip?.dateKey !== dateKey) return false;
  trip.at = Date.now();
  return true;
}
