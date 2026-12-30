/**
 * Links from the app to dailypaths.org.
 *
 * Each carries utm labels so Mixpanel and Google Analytics on the website can
 * count visits that came from the app, and which link was tapped. The labels
 * must sit before any "#section", or the website doesn't see them.
 */
const siteLink = (path: string, content: string) => {
  const [page, section] = path.split("#");
  const labels = `utm_source=daily_paths_app&utm_medium=app&utm_content=${content}`;
  return `https://dailypaths.org${page}?${labels}${section ? `#${section}` : ""}`;
};

export const SITE_LINKS = {
  articles: siteLink("/#read", "reading_page"),
  privacy: siteLink("/privacy/", "privacy"),
  support: siteLink("/support/", "support"),
};

/** A page chosen for one reading, labeled apart from the general link. */
export const readingMatchLink = (path: string) => siteLink(path, "reading_match");
