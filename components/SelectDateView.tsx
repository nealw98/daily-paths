import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAppDate } from "../contexts/AppDateContext";
import { useReadingDate } from "../contexts/ReadingDateContext";
import { useTheme } from "../hooks/useTheme";
import { useTypography } from "../hooks/useTypography";
import { useAvailableDates } from "../hooks/useAvailableDates";
import { useReading } from "../hooks/useReading";
import { fonts } from "../constants/theme";
import { FieldShell, SanctuaryButton, SanctuaryCard } from "./ui/Sanctuary";
import { formatDateLocal, getScheduledDayOfYear } from "../utils/dateUtils";
import { getBookmarks, type BookmarkData } from "../utils/bookmarkStorage";

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/**
 * The date picker: a month calendar and a preview of the chosen day's reading,
 * with View to open it. The /select-date route shows it full screen; the wide
 * Today's right pane shows it in place, inside the pane (SPEC §11).
 */
export function SelectDateView({ onClose }: { onClose: () => void }) {
  const { selectedDate: viewedDate, setSelectedDate: setViewedDate } =
    useReadingDate();

  const { colors } = useTheme();
  const { typography } = useTypography();
  const { availableDaysOfYear } = useAvailableDates();
  // Local selection — only committed to the shared reading date on "View".
  const [selectedDate, setSelectedDate] = useState(viewedDate);
  const [currentMonth, setCurrentMonth] = useState(startOfMonth(viewedDate));
  const [bookmarks, setBookmarks] = useState<BookmarkData[]>([]);
  const { reading } = useReading(selectedDate);
  // Use the app-wide today so the "today" ring advances across local midnight.
  const { todayKey } = useAppDate();

  useEffect(() => {
    (async () => {
      const savedBookmarks = await getBookmarks();
      setBookmarks(savedBookmarks);
    })();
  }, []);

  const bookmarkMap = useMemo(
    () => new Map(bookmarks.map((bookmark) => [bookmark.date, bookmark])),
    [bookmarks]
  );

  const monthLabel = currentMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const stepReference = reading?.stepTheme?.trim() || "";

  const calendarCells = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const start = new Date(firstDay);
    start.setDate(firstDay.getDate() - firstDay.getDay());

    return Array.from({ length: 35 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const inMonth = date.getMonth() === month;
      const scheduledDay = getScheduledDayOfYear(date);
      const available = availableDaysOfYear.length === 0 || availableDaysOfYear.includes(scheduledDay);
      const dateKey = formatDateLocal(date);
      const selected = dateKey === formatDateLocal(selectedDate);
      const isToday = dateKey === todayKey;
      const favorite = bookmarkMap.has(dateKey);

      return { date, inMonth, available, selected, isToday, favorite };
    });
  }, [availableDaysOfYear, bookmarkMap, currentMonth, selectedDate, todayKey]);

  const handleRevisitReading = () => {
    // Hand the date to the reading screen through the shared provider and pop
    // back to it. Passing it as route params never worked here: `reading` is a
    // hidden tab, so `router.replace("/(tabs)/reading", ...)` didn't deliver
    // params to the already-mounted screen and it stayed on today's reading.
    setViewedDate(selectedDate);
    onClose();
  };

  const selectedBookmark = bookmarkMap.get(formatDateLocal(selectedDate));

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.surface }]} edges={["top"]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onClose} style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Close">
            <Ionicons name="close" size={28} color={colors.onSurface} />
          </TouchableOpacity>
          <Text style={[styles.topTitle, typography.h3, { color: colors.onSurface }]}>Select Date</Text>
          <View style={styles.iconButton} />
        </View>

        <View style={styles.monthHeader}>
          <View style={styles.monthCopy}>
            <Text
              style={[
                styles.monthTitle,
                typography.h2,
                { color: colors.primaryContainer, fontFamily: fonts.headerFamily },
              ]}
            >
              {monthLabel}
            </Text>
          </View>
          <View style={styles.monthNav}>
            <FieldShell style={styles.monthNavButton}>
              <TouchableOpacity onPress={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))}>
                <Ionicons name="chevron-back" size={22} color={colors.secondary} />
              </TouchableOpacity>
            </FieldShell>
            <FieldShell style={styles.monthNavButton}>
              <TouchableOpacity onPress={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))}>
                <Ionicons name="chevron-forward" size={22} color={colors.secondary} />
              </TouchableOpacity>
            </FieldShell>
          </View>
        </View>

        <View style={styles.weekdayRow}>
          {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((weekday) => (
            <Text
              key={weekday}
              style={[
                styles.weekdayLabel,
                typography.caption,
                { color: colors.onSurfaceVariant, fontFamily: fonts.labelFamily },
              ]}
            >
              {weekday}
            </Text>
          ))}
        </View>

        <View style={styles.calendarGrid}>
          {calendarCells.map(({ date, inMonth, available, selected, isToday, favorite }) => {
            const disabled = !available;
            return (
              <TouchableOpacity
                key={formatDateLocal(date)}
                style={styles.dayCell}
                disabled={disabled}
                onPress={() => setSelectedDate(date)}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.dayInner,
                    selected
                      ? {
                          backgroundColor: colors.secondary,
                        }
                      : null,
                    isToday
                      ? {
                          borderWidth: 1.5,
                          borderColor: selected
                            ? colors.onSecondary
                            : colors.primaryContainer,
                        }
                      : null,
                    !inMonth ? { opacity: 0.28 } : null,
                    disabled ? { opacity: 0.18 } : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayNumber,
                      typography.body,
                      {
                        color: selected ? colors.onSecondary : colors.onSurface,
                      },
                    ]}
                  >
                    {date.getDate()}
                  </Text>
                  {available && !selected ? (
                    favorite ? (
                      <Ionicons
                        name="heart"
                        size={12}
                        color={colors.secondary}
                        style={styles.dayHeart}
                      />
                    ) : (
                      <View style={[styles.dayDot, { backgroundColor: colors.outlineVariant }]} />
                    )
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <SanctuaryCard tone="lowest" style={styles.previewCard} contentStyle={styles.previewCardContent} elevated>
          <View style={styles.previewHeaderRow}>
            <View style={styles.previewDateStepBlock}>
              <Text
                style={[
                  styles.previewDate,
                  typography.label,
                  { color: colors.secondary, fontFamily: fonts.labelFamily },
                ]}
              >
                {selectedDate.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                }).toUpperCase()}
              </Text>
              {stepReference ? (
                <Text
                  style={[
                    styles.previewStep,
                    typography.caption,
                    { color: colors.onSurfaceVariant },
                  ]}
                >
                  {stepReference}
                </Text>
              ) : null}
            </View>
            {selectedBookmark ? (
              <Ionicons name="heart" size={20} color={colors.secondary} />
            ) : null}
          </View>
          <Text style={[typography.h3, styles.previewTitle, { color: colors.primaryContainer }]}>
            {reading?.title || "No reading available"}
          </Text>
          <Text style={[typography.body, styles.previewSubtitle, { color: colors.onSurfaceVariant }]}>
            {reading?.thoughtForDay || "Select an available day to preview the Thought for the Day."}
          </Text>
          <SanctuaryButton
            label="View"
            variant="secondary"
            onPress={handleRevisitReading}
            disabled={!reading}
            style={[styles.previewButton, { backgroundColor: colors.secondary }]}
            textStyle={{ color: colors.onSecondary }}
            icon={<Ionicons name="open-outline" size={18} color={colors.onSecondary} />}
          />
        </SanctuaryCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 22,
    paddingBottom: 32,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 8,
    paddingBottom: 20,
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  topTitle: {},
  monthHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
    gap: 16,
  },
  monthCopy: {
    flex: 1,
  },
  monthTitle: {},
  monthSubtitle: {
    marginTop: 2,
    marginBottom: 14,
  },
  monthNav: {
    flexDirection: "row",
    gap: 10,
  },
  monthNavButton: {
    width: 56,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  weekdayRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
    paddingHorizontal: 6,
  },
  weekdayLabel: {
    width: 36,
    textAlign: "center",
    letterSpacing: 0.8,
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 26,
  },
  dayCell: {
    width: "14.2857%",
    paddingVertical: 4,
    alignItems: "center",
  },
  dayInner: {
    width: 44,
    minHeight: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  dayNumber: {
    fontWeight: "600",
  },
  dayDot: {
    width: 5,
    height: 5,
    borderRadius: 999,
    marginTop: 6,
  },
  dayHeart: {
    marginTop: 2,
  },
  previewCard: {
    borderRadius: 24,
  },
  previewCardContent: {
    padding: 28,
  },
  previewHeaderRow: {
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 8,
  },
  previewDateStepBlock: {
    flex: 1,
    minHeight: 34,
    justifyContent: "center",
  },
  previewDate: {
    letterSpacing: 1.2,
  },
  previewStep: {
    marginTop: 0,
    marginBottom: 0,
  },
  previewTitle: {
    marginTop: 8,
    marginBottom: 10,
    fontSize: 18,
    lineHeight: 24,
  },
  previewSubtitle: {
    lineHeight: 22,
  },
  previewButton: {
    marginTop: 28,
  },
});
