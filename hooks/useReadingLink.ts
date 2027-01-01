import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { useReadingDate } from "../contexts/ReadingDateContext";
import { GENERAL_LINK, readingMatchLink } from "../constants/siteLinks";
import { linkInMemory, loadReadingLink, type ReadingLink } from "../utils/readingLinks";
import { leaveForSite } from "../utils/siteReturn";
import type { ReadMoreCardProps } from "../components/ReadMoreCard";
import { dateFromScheduledDay, formatDateLocal, getScheduledDayOfYear } from "../utils/dateUtils";

/**
 * What the card under a reading says and opens: the page chosen
 * for that reading, or the general link when none truly extends it. Website pages
 * open on a screen over the reading; another daily reading opens in its place,
 * like picking its date.
 */
export function useReadingLink(date: Date): ReadMoreCardProps {
  const router = useRouter();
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

  const openSite = (url: string) => () => {
    leaveForSite(formatDateLocal(date));
    router.push({ pathname: "/site-page", params: { url } });
  };
  const general: ReadMoreCardProps = {
    isReading: false,
    title: "Articles, guides and daily readings",
    onPress: openSite(GENERAL_LINK),
  };

  const link = loaded?.day === day ? loaded.link : linkInMemory(day);
  if (!link) return general;
  if (link.day) {
    const target = dateFromScheduledDay(link.day, date.getFullYear());
    if (!target) return general;
    return { isReading: true, title: link.title, onPress: () => openLinkedReading(target) };
  }
  if (!link.path) return general;
  return { isReading: false, title: link.title, onPress: openSite(readingMatchLink(link.path)) };
}
