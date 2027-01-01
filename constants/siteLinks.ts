/**
 * Links from the app to dailypaths.org.
 *
 * Each carries utm labels so Mixpanel and Google Analytics on the website can
 * count visits that came from the app, and which link was tapped. The labels
 * must sit before any "#section", or the website doesn't see them.
 */
const siteLink = (path: string, content: string, readingDate?: string) => {
  const [page, section] = path.split("#");
  const labels = `utm_source=daily_paths_app&utm_medium=app&utm_content=${content}${readingDate ? `&app_reading=${readingDate}` : ""}`;
  return `https://dailypaths.org${page}?${labels}${section ? `#${section}` : ""}`;
};

export const SITE_LINKS = {
  privacy: siteLink("/privacy/", "privacy"),
  support: siteLink("/support/", "support"),
};

/*
 * Links from a reading also carry its date (YYYY-MM-DD) as app_reading, so the
 * website can offer a way back to it: dailypaths://reading?date=YYYY-MM-DD.
 */

/** The general link, for a reading with no page chosen for it. */
export const generalLink = (readingDate: string) => siteLink("/#read", "reading_page", readingDate);

/** A page chosen for one reading, labeled apart from the general link. */
export const readingMatchLink = (path: string, readingDate: string) =>
  siteLink(path, "reading_match", readingDate);
