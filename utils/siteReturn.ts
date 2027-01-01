/**
 * Keeps someone's place while they read a page from dailypaths.org.
 *
 * The app normally returns to today's reading whenever it is reopened. With a
 * website page open, or after going on to the full site in the browser, it
 * stays on the reading the link was tapped on instead.
 */
const TRIP_MS = 60 * 60 * 1000;

let trip: { dateKey: string; at: number } | null = null;

export function leaveForSite(dateKey: string): void {
  trip = { dateKey, at: Date.now() };
}

/** True while someone is on the website, or just back from it. */
export function isOnSiteTrip(dateKey: string): boolean {
  return trip?.dateKey === dateKey && Date.now() - trip.at < TRIP_MS;
}

/** Another day was chosen in the app, so there is nothing to come back to. */
export function endSiteTrip(): void {
  trip = null;
}
