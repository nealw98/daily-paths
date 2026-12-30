import { useEffect, useState } from "react";
import { Linking } from "react-native";
import { useReadingDate } from "../contexts/ReadingDateContext";
import { SITE_LINKS, readingMatchLink } from "../constants/siteLinks";
import { linkInMemory, loadReadingLink, type ReadingLink } from "../utils/readingLinks";
import { dateFromScheduledDay, getScheduledDayOfYear } from "../utils/dateUtils";

const openSite = (url: string) => () => void Linking.openURL(url);

const GENERAL = {
  title: "Discover related readings and articles",
  subtitle: "dailypaths.org",
  inApp: false,
  open: openSite(SITE_LINKS.articles),
};

/**
 * What the dailypaths.org card under a reading says and opens: the page chosen
 * for that reading, or the general link when none truly extends it. Another
 * daily reading opens here in the app, like picking its date.
 */
export function useReadingLink(date: Date) {
  const { openLinkedReading } = useReadingDate();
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
  if (link.day) {
    const target = dateFromScheduledDay(link.day, date.getFullYear());
    if (!target) return GENERAL;
    return { title: link.title, subtitle: "Read next", inApp: true, open: () => openLinkedReading(target) };
  }
  if (!link.path) return GENERAL;
  return {
    title: link.title,
    subtitle: "Read next at dailypaths.org",
    inApp: false,
    open: openSite(readingMatchLink(link.path)),
  };
}
