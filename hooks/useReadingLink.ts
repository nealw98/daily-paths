import { useEffect, useState } from "react";
import { SITE_LINKS, readingMatchLink } from "../constants/siteLinks";
import { linkInMemory, loadReadingLink, type ReadingLink } from "../utils/readingLinks";
import { getScheduledDayOfYear } from "../utils/dateUtils";

const GENERAL = {
  title: "Discover related readings and articles",
  subtitle: "dailypaths.org",
  url: SITE_LINKS.articles,
};

/**
 * What the dailypaths.org card under a reading says and opens: the page chosen
 * for that reading, or the general link when none truly extends it.
 */
export function useReadingLink(date: Date) {
  const day = getScheduledDayOfYear(date);
  const [loaded, setLoaded] = useState<{ day: number; link: ReadingLink | null } | null>(null);

  useEffect(() => {
    let active = true;
    void loadReadingLink(day, (link) => {
      if (active) setLoaded({ day, link });
    });
    return () => {
      active = false;
    };
  }, [day]);

  const link = loaded?.day === day ? loaded.link : linkInMemory(day);
  if (!link) return GENERAL;
  return { title: link.title, subtitle: "Read next at dailypaths.org", url: readingMatchLink(link.path) };
}
