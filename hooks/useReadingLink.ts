import { useEffect, useState } from "react";
import { Linking } from "react-native";
import { useReadingDate } from "../contexts/ReadingDateContext";
import { generalLink, readingMatchLink } from "../constants/siteLinks";
import { linkInMemory, loadReadingLink, type ReadingLink } from "../utils/readingLinks";
import { leaveForSite } from "../utils/siteReturn";
import type { ReadMoreCardProps } from "../components/ReadMoreCard";
import { dateFromScheduledDay, formatDateLocal, getScheduledDayOfYear } from "../utils/dateUtils";

/**
 * What the card under a reading says and opens: the page chosen
 * for that reading, or the general link when none truly extends it. Another
 * daily reading opens here in the app, like picking its date.
 */
export function useReadingLink(date: Date): ReadMoreCardProps {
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

  const dateKey = formatDateLocal(date);
  const openSite = (url: string) => () => {
    leaveForSite(dateKey);
    void Linking.openURL(url);
  };
  const general: ReadMoreCardProps = {
    inApp: false,
    title: "Articles, guides and daily readings",
    onPress: openSite(generalLink(dateKey)),
  };

  const link = loaded?.day === day ? loaded.link : linkInMemory(day);
  if (!link) return general;
  if (link.day) {
    const target = dateFromScheduledDay(link.day, date.getFullYear());
    if (!target) return general;
    return { inApp: true, title: link.title, onPress: () => openLinkedReading(target) };
  }
  if (!link.path) return general;
  return { inApp: false, title: link.title, onPress: openSite(readingMatchLink(link.path, dateKey)) };
}
