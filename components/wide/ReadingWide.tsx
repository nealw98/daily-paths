import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { Ionicons, MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import { fonts, layout, wideType } from "../../constants/theme";
import { READING_ASIDE_FRACTION } from "../../constants/wideLayout";
import { useReadingLink } from "../../hooks/useReadingLink";
import { useTheme } from "../../hooks/useTheme";
import { useTypography } from "../../hooks/useTypography";
import { ReturnToReading } from "../ReturnToReading";
import type { DailyReading } from "../../types/readings";
import { getScheduledDayOfYear } from "../../utils/dateUtils";
import { renderInlineMarkdown } from "../ReadingScreen";
import { ReadingFeedback } from "../ReadingFeedback";
import { TextSizeButton } from "../TextSizeButton";
import { CONTENT_MAX_FONT_MULTIPLIER } from "../../constants/fontScaling";
import { PaneExpandButton } from "../layout/PaneExpandButton";
import { useExpandedRoute, usePane } from "../layout/PaneContext";
import { BackLink } from "./BackLink";

/**
 * The Reading in the wide layout.
 *
 * - variant "pane" (wide Today's right pane, SPEC §11): one column. Its
 *   expand button hides the Today list and switches to the two columns
 *   below (the same button collapses back). The top
 *   bar has previous day, the calendar and next day (as on the phone, with the
 *   date under the title), then text size and expand; the
 *   heart, share and pencil ("Write about this") sit beside "Your favorites"
 *   under the reading. Below the reading come the Thought for the Day,
 *   Today's practice and the dailypaths.org link.
 * - variant "screen" (the full-screen route, docs/widescreen-2.9/02-Reading):
 *   the reading on the left and a fixed column with those three on the right.
 *   Back (or Collapse, when the pane's Expand opened it) leads the top bar.
 *
 * app/(tabs)/reading.tsx owns the data and actions and passes them in.
 */
type Props = {
  reading: DailyReading;
  onPreviousDay: () => void;
  onNextDay: () => void;
  canGoPrevious: boolean;
  canGoNext: boolean;
  onOpenDatePicker: () => void;
  onOpenFavorites: () => void;
  isBookmarked: boolean;
  onBookmarkToggle: () => Promise<void>;
  onShare: () => void;
  onWriteAboutThis: () => void;
  variant?: "pane" | "screen";
};

// The right column is a share of the page, as on the Duo (constants/wideLayout.ts).
// The reading fills what is left, so its line length matches the Duo too.
const ASIDE_FALLBACK_WIDTH = 264;
const PAGE_LEFT = 18;

const paragraphs = (text?: string | null) =>
  (text ?? "")
    .replace(/\\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

// A transparent version of a #RRGGBB color, for the fade under the reading.
const clear = (hex: string) => (/^#[0-9a-f]{6}$/i.test(hex) ? `${hex}00` : "transparent");

export function ReadingWide({
  reading,
  onPreviousDay,
  onNextDay,
  canGoPrevious,
  canGoNext,
  onOpenDatePicker,
  onOpenFavorites,
  isBookmarked,
  onBookmarkToggle,
  onShare,
  onWriteAboutThis,
  variant = "screen",
}: Props) {
  const paneControls = usePane();
  // In Today's pane, expanded: the two-column layout beside the rail.
  const paneExpanded = variant === "pane" && !!paneControls?.expanded;
  const pane = variant === "pane" && !paneExpanded;
  const inPane = variant === "pane";
  const expandedRoute = useExpandedRoute();
  const { colors } = useTheme();
  const { typography } = useTypography();
  const insets = useSafeAreaInsets();
  const siteCard = useReadingLink(reading.date);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // Kept locally so the heart flips at once, as on the phone Reading.
  const [bookmarked, setBookmarked] = useState(isBookmarked);
  useEffect(() => setBookmarked(isBookmarked), [isBookmarked]);
  const [pageWidth, setPageWidth] = useState(0);
  const asideWidth = pageWidth > 0 ? Math.round(pageWidth * READING_ASIDE_FRACTION) : ASIDE_FALLBACK_WIDTH;

  // A new day starts at the top.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [reading.id]);

  const opening = useMemo(() => paragraphs(reading.opening), [reading.opening]);
  const practice = useMemo(() => paragraphs(reading.application), [reading.application]);
  // The quote, with a trailing "(Source, p. 89)" split off as its reference.
  const { quote, reference } = useMemo(() => {
    const raw = paragraphs(reading.quote)[0] ?? "";
    const match = raw.match(/^(.*?)(\s*\(([^()]*)\))\s*$/);
    return match ? { quote: match[1].trim(), reference: match[3].trim() } : { quote: raw, reference: "" };
  }, [reading.quote]);
  const dateLabel = useMemo(
    () => reading.date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }),
    [reading.date],
  );

  // The reading's own text follows the Text Size setting (SPEC §12): body,
  // quote, Thought for the Day and Today's practice. Each keeps its ratio to
  // the default ("medium") size, where body is 18 and bodyLarge 19.
  const content = typography.content;
  const bodyText = {
    fontFamily: fonts.loraRegular,
    fontSize: content.body.fontSize,
    lineHeight: Math.round(content.body.fontSize * 1.6),
    color: colors.onSurface,
  };
  const smallSize = Math.round(content.body.fontSize * (14 / 18));
  const referenceText = { fontSize: smallSize, lineHeight: Math.round(smallSize * (20 / 14)) };
  const practiceText = { fontSize: smallSize, lineHeight: Math.round(smallSize * 1.5) };
  const thoughtSize = Math.round(content.bodyLargeFontSize * (22 / 19));
  const thoughtText = { fontSize: thoughtSize, lineHeight: Math.round(thoughtSize * (26 / 22)) };
  const italic = { fontFamily: fonts.loraItalic };

  const toggleBookmark = async () => {
    // From the value tapped, not an updater: the saved favorite also syncs
    // `bookmarked`, and flipping that again would undo the tap.
    const next = !bookmarked;
    setBookmarked(next);
    await onBookmarkToggle();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };

  const circle = [
    styles.circleButton,
    { borderColor: colors.outlineVariant, backgroundColor: colors.surfaceContainerLowest },
  ];
  const arrowColor = (enabled: boolean) => (enabled ? colors.onSurfaceVariant : colors.outlineVariant);

  const dayNav = (
    <View style={styles.controls}>
      <Pressable
        onPress={onPreviousDay}
        disabled={!canGoPrevious}
        accessibilityRole="button"
        accessibilityLabel="Previous day's reading"
        accessibilityState={{ disabled: !canGoPrevious }}
        style={styles.arrow}
      >
        <Ionicons name="chevron-back" size={22} color={arrowColor(canGoPrevious)} />
      </Pressable>
      <Pressable
        onPress={onOpenDatePicker}
        accessibilityRole="button"
        accessibilityLabel={`${dateLabel}. Choose a date`}
        style={styles.arrow}
      >
        <Ionicons name="calendar-outline" size={22} color={colors.onSurfaceVariant} />
      </Pressable>
      <Pressable
        onPress={onNextDay}
        disabled={!canGoNext}
        accessibilityRole="button"
        accessibilityLabel="Next day's reading"
        accessibilityState={{ disabled: !canGoNext }}
        style={styles.arrow}
      >
        <Ionicons name="chevron-forward" size={22} color={arrowColor(canGoNext)} />
      </Pressable>
    </View>
  );
  const textSizeButton = <TextSizeButton />;

  // The two-column layout's bar spans the whole page: the day controls
  // centered on it, text size and Collapse (or Back) at its right.
  const pageBar = (
    <View style={[styles.pageBar, { paddingTop: insets.top + 6 }]}>
      <View style={[styles.pageBarCenter, { right: asideWidth + 24 }]} pointerEvents="box-none">
        {dayNav}
      </View>
      {!inPane && !expandedRoute ? <BackLink /> : <View />}
      <View style={styles.controls}>
        {textSizeButton}
        {inPane || expandedRoute ? (
          <View style={styles.expandGap}>
            <PaneExpandButton />
          </View>
        ) : null}
      </View>
    </View>
  );

  const topBar = (
    <View style={styles.topBar}>
      {inPane ? null : expandedRoute ? <PaneExpandButton /> : <BackLink />}
      <View style={[styles.controls, inPane && styles.controlsPane]}>
        {dayNav}
        <View style={styles.controls}>
          <View style={styles.controlGap} />
          {textSizeButton}
          {inPane ? (
            <View style={styles.expandGap}>
              <PaneExpandButton />
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );

  const article = (
    <>
      <ReturnToReading />
      <Text style={[wideType.bigTitle, styles.title, { color: colors.onSurface }]}>
        {reading.title}
      </Text>
      {/* The reading's date under its title, as on the phone Reading. */}
      <Text style={[wideType.secondary, styles.dateLine, { color: colors.onSurfaceVariant }]}>{dateLabel}</Text>

      {!!quote && (
        <View style={styles.quote}>
          <Text style={[styles.quoteGlyph, { color: colors.secondary }]}>{"“"}</Text>
          <Text
            maxFontSizeMultiplier={CONTENT_MAX_FONT_MULTIPLIER}
            style={[bodyText, { fontFamily: fonts.loraItalic, lineHeight: Math.round(content.body.fontSize * 1.5), color: colors.onSurface }]}
          >
            {renderInlineMarkdown(quote, { fontFamily: fonts.loraRegular })}
          </Text>
          {!!reference && (
            <Text
              maxFontSizeMultiplier={CONTENT_MAX_FONT_MULTIPLIER}
              style={[wideType.secondary, styles.reference, referenceText, { color: colors.onSurfaceVariant }]}
            >
              {reference}
            </Text>
          )}
        </View>
      )}

      <View style={styles.body}>
        {[...opening, ...reading.body].map((p, i) => (
          <Text key={i} maxFontSizeMultiplier={CONTENT_MAX_FONT_MULTIPLIER} style={bodyText}>
            {renderInlineMarkdown(p, italic)}
          </Text>
        ))}
      </View>
    </>
  );

  // Kept from the phone Reading: Favorites with the heart and share beside
  // it, as at the foot of the phone Reading, then the reading's feedback.
  const extras = (
    <>
      <View style={styles.actionsRow}>
        <Pressable
          onPress={onOpenFavorites}
          accessibilityRole="button"
          style={({ pressed }) => [styles.favorites, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons name="heart-multiple" size={20} color={colors.primaryContainer} />
          <Text style={[wideType.link, { color: colors.primaryContainer }]}>Your favorites</Text>
        </Pressable>
        <View style={styles.actionsRight}>
          <Pressable
            onPress={toggleBookmark}
            accessibilityRole="button"
            accessibilityLabel={bookmarked ? "Remove from favorites" : "Add to favorites"}
            hitSlop={8}
            style={({ pressed }) => [styles.actionIcon, pressed && styles.pressed]}
          >
            <Ionicons
              name={bookmarked ? "heart" : "heart-outline"}
              size={26}
              color={bookmarked ? colors.primaryContainer : colors.onSurfaceVariant}
            />
          </Pressable>
          <Pressable
            onPress={onShare}
            accessibilityRole="button"
            accessibilityLabel="Share"
            hitSlop={8}
            style={({ pressed }) => [styles.actionIcon, pressed && styles.pressed]}
          >
            <MaterialIcons
              name={Platform.OS === "ios" ? "ios-share" : "share"}
              size={24}
              color={colors.onSurfaceVariant}
            />
          </Pressable>
          <Pressable
            onPress={onWriteAboutThis}
            accessibilityRole="button"
            accessibilityLabel="Write about this. Journal on today's reading"
            hitSlop={8}
            style={({ pressed }) => [styles.actionIcon, pressed && styles.pressed]}
          >
            <Ionicons name="create-outline" size={25} color={colors.onSurfaceVariant} />
          </Pressable>
        </View>
      </View>
      <View style={styles.feedback}>
        <ReadingFeedback
          readingId={reading.id}
          dayOfYear={getScheduledDayOfYear(reading.date)}
          readingTitle={reading.title}
          readingDate={reading.date}
        />
      </View>
    </>
  );

  const asideBlocks = (
    <>
      <View style={[styles.thought, { backgroundColor: colors.primaryFixed }]}>
        <Text style={[wideType.smallCaps, styles.caps, styles.thoughtLabel]}>Thought for the day</Text>
        <Text maxFontSizeMultiplier={CONTENT_MAX_FONT_MULTIPLIER} style={[wideType.quote, styles.thoughtText, thoughtText]}>
          {reading.thoughtForDay}
        </Text>
      </View>

      {practice.length > 0 && (
        <View style={[styles.practice, { backgroundColor: colors.surfaceContainerLowest }]}>
          <View style={[styles.practiceLine, { backgroundColor: colors.primary }]} />
          <View style={styles.labelRow}>
            <Ionicons name="checkmark-circle-outline" size={14} color={colors.secondary} />
            <Text style={[wideType.smallCaps, styles.caps, { color: colors.secondary }]}>Today's practice</Text>
          </View>
          {practice.map((p, i) => (
            <Text
              key={i}
              maxFontSizeMultiplier={CONTENT_MAX_FONT_MULTIPLIER}
              style={[wideType.secondary, practiceText, { color: colors.onSurface }]}
            >
              {renderInlineMarkdown(p, { fontStyle: "italic" })}
            </Text>
          ))}
        </View>
      )}


      <ReturnToReading />
      <Pressable
        onPress={siteCard.open}
        accessibilityRole={siteCard.inApp ? "button" : "link"}
        accessibilityLabel={`${siteCard.title}. ${siteCard.subtitle}`}
        style={({ pressed }) => [styles.related, { backgroundColor: colors.surfaceContainerHigh }, pressed && styles.pressed]}
      >
        <View style={[styles.relatedIcon, { backgroundColor: colors.surfaceContainerLowest }]}>
          <MaterialIcons name={siteCard.inApp ? "menu-book" : "language"} size={20} color={colors.secondary} />
        </View>
        <View style={styles.flex}>
          <Text style={[wideType.row, { color: colors.primaryContainer }]}>{siteCard.title}</Text>
          <Text style={[wideType.secondary, { color: colors.onSurfaceVariant }]}>{siteCard.subtitle}</Text>
        </View>
        <MaterialIcons name={siteCard.inApp ? "chevron-right" : "north-east"} size={14} color={colors.secondary} />
      </Pressable>
    </>
  );


  if (pane) {
    return (
      <View style={[styles.paneRoot, { backgroundColor: colors.surface, paddingTop: insets.top + 6 }]}>
        {topBar}
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={[{ paddingBottom: Math.max(insets.bottom, 24) + 16 }]}
          showsVerticalScrollIndicator={false}
        >
          {article}
          <View style={styles.paneAside}>{asideBlocks}</View>
          {extras}
        </ScrollView>
      </View>
    );
  }

  return (
    <View
      style={[styles.page, { backgroundColor: colors.surface }]}
      onLayout={(e) => setPageWidth(e.nativeEvent.layout.width)}
    >
      {pageBar}
      <View style={styles.root}>
        {/* Left: the reading */}
        <View style={styles.article}>
          <View style={styles.flex}>
            <ScrollView ref={scrollRef} style={styles.flex} contentContainerStyle={styles.articleContent} showsVerticalScrollIndicator={false}>
              {article}
              {extras}
            </ScrollView>
            <LinearGradient
              pointerEvents="none"
              colors={[clear(colors.surface), colors.surface]}
              locations={[0, 0.88]}
              style={styles.fade}
            />
          </View>
        </View>

        {/* A full-height hairline: two columns that scroll on their own. */}
        <View style={[styles.columnDivider, { backgroundColor: colors.surfaceContainerHighest }]} />

        {/* Right: a fixed column beside the reading */}
        <ScrollView
          style={[styles.aside, { width: asideWidth }]}
          contentContainerStyle={[
            styles.asideContent,
            { paddingTop: 10, paddingBottom: Math.max(insets.bottom, 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {asideBlocks}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { flex: 1 },
  pageBar: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: PAGE_LEFT,
    paddingRight: 16,
    marginBottom: 6,
  },
  // Centered over the reading column (right is set from the aside width).
  pageBarCenter: { position: "absolute", left: PAGE_LEFT, bottom: 0, alignItems: "center" },
  root: { flex: 1, flexDirection: "row", paddingLeft: PAGE_LEFT },
  pressed: { opacity: 0.8 },
  caps: { textTransform: "uppercase" },

  article: { flex: 1, minWidth: 0, paddingRight: 24 },
  columnDivider: { width: StyleSheet.hairlineWidth, alignSelf: "stretch" },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  controls: { flexDirection: "row", alignItems: "center", gap: 4 },
  // In the pane the date sits left and the buttons right.
  controlsPane: { flex: 1, justifyContent: "space-between" },
  expandGap: { marginLeft: 8 },
  paneRoot: { flex: 1, paddingHorizontal: 24 },
  paneAside: { gap: 12, marginTop: 28 },
  arrow: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  controlGap: { width: 8 },
  circleButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 2,
  },

  articleContent: { paddingBottom: 64 },
  title: { marginTop: 10 },
  dateLine: { marginTop: 4, marginBottom: 18 },
  quote: { paddingLeft: 34, marginBottom: 18 },
  quoteGlyph: {
    position: "absolute",
    left: 0,
    top: -14,
    fontFamily: fonts.cormorantGaramondMedium,
    fontSize: 64,
    lineHeight: 72,
  },
  reference: { marginTop: 6 },
  body: { gap: 14 },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 28,
  },
  actionsRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  actionIcon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  favorites: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
  },
  feedback: { marginTop: 8 },
  fade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 64 },

  aside: { flexGrow: 0 },
  asideContent: { paddingLeft: 20, paddingRight: 16, gap: 12 },
  thought: { padding: 18, borderRadius: layout.borderRadius, gap: 6 },
  thoughtLabel: { color: "rgba(255,255,255,0.8)", textAlign: "center" },
  thoughtText: { color: "#FFFFFF", textAlign: "center" },
  practice: {
    padding: 18,
    borderRadius: layout.borderRadiusLarge,
    overflow: "hidden",
    gap: 8,
    shadowColor: "#214743",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  practiceLine: { position: "absolute", left: 0, top: 0, bottom: 0, width: 4 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  related: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 4,
    borderRadius: layout.borderRadius,
  },
  relatedIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
});
