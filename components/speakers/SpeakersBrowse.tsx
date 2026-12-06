import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  Pressable,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import Fuse from "fuse.js";
import { useTheme } from "../../hooks/useTheme";
import { fonts, layout, typography } from "../../constants/theme";
import { getTextSizeMetrics } from "../../hooks/useSettings";
import type { Speaker } from "../../types/speakers";
import { FieldShell, SanctuaryCard } from "../ui/Sanctuary";
import { EqualizerBars } from "./EqualizerBars";
import { useSpeakerPlayer } from "../../contexts/SpeakerPlayerContext";
import { useSpeakerProgressMap } from "../../hooks/useSpeakerProgressMap";
import {
  NEW_SPEAKER_MIN_LISTEN_MS,
  hasStartedSpeaker,
  isNewSpeaker,
  type SpeakerProgress,
} from "../../utils/speakerProgress";

// ─── Types ─────────────────────────────────────────────────────────────────

interface SpeakersBrowseProps {
  speakers: Speaker[];
  loading: boolean;
  error: string | null;
  /** Opens the talk in the player (tap on the card). */
  onSelectSpeaker: (speaker: Speaker, autoPlay: boolean) => void;
  onRefresh: () => void;
  downloadedIds: Set<string>;
  /** Wide layout only: outline the talk open in the right pane. */
  selectedSpeakerId?: string | null;
  /**
   * The round play / pause button. Defaults to playing in place on the shared
   * player; the wide Speakers tab passes its own so the player beside the
   * list follows the talk that's playing.
   */
  onPlayPress?: (speaker: Speaker) => void;
}

type Filter = "all" | "new";

// Fuzzy search (SPEC §10): title and name count most, then themes and
// hometown, then the description. Tuned on the 41 real talks: 0.3 with
// field-length norms off finds typos ("detachmnt", "seatle") without long
// descriptions pulling in loose matches.
const FUSE_OPTIONS = {
  keys: [
    { name: "title", weight: 3 },
    { name: "speaker", weight: 3 },
    { name: "core_themes", weight: 2 },
    { name: "hometown", weight: 2 },
    { name: "subtitle", weight: 1 },
  ],
  threshold: 0.3,
  ignoreLocation: true,
  ignoreFieldNorm: true,
  ignoreDiacritics: true,
  includeScore: true,
};

function minutesLeft(progress: { positionMs: number; durationMs: number }): number | null {
  if (!progress.durationMs) return null;
  return Math.max(1, Math.ceil((progress.durationMs - progress.positionMs) / 60000));
}

function createdTime(s: Speaker): number {
  const t = s.created_at ? Date.parse(s.created_at) : NaN;
  return Number.isNaN(t) ? 0 : t;
}

// ─── Component ─────────────────────────────────────────────────────────────

/**
 * The Speakers list as a listening list (SPEC §10): the talk leads, with its
 * listening state (status line, progress line, round play / pause) on each
 * card. Used by the Speakers tab, the list beside the player on wide screens
 * and the list in Today's pane.
 */
export const SpeakersBrowse: React.FC<SpeakersBrowseProps> = ({
  speakers,
  loading,
  error,
  onSelectSpeaker,
  onRefresh,
  downloadedIds,
  selectedSpeakerId = null,
  onPlayPress,
}) => {
  const { colors, isDark } = useTheme();
  const { player, nowPlaying, toggleSpeaker } = useSpeakerPlayer();
  const progressMap = useSpeakerProgressMap();
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.resolve(onRefresh());
    } finally {
      setRefreshing(false);
    }
  };

  // The full library is the default view each time the list comes back.
  useFocusEffect(
    useCallback(() => {
      setFilter("all");
    }, []),
  );

  // Typing a search starts from every talk; New can narrow it afterwards.
  const hadQuery = useRef(false);
  const onChangeSearch = (text: string) => {
    const has = text.trim().length > 0;
    if (has && !hadQuery.current) setFilter("all");
    hadQuery.current = has;
    setSearchQuery(text);
  };

  const loadedId = player.isLoaded || player.isBuffering ? nowPlaying?.id ?? null : null;

  // Progress for each talk: live for the loaded one, saved for the rest.
  const progressFor = useCallback(
    (id: string): SpeakerProgress | null => {
      const saved = progressMap[id] ?? null;
      if (id === loadedId && player.isLoaded && player.durationMs > 0) {
        return {
          positionMs: player.positionMs,
          durationMs: player.durationMs,
          rate: player.rate,
          didFinish: false,
          updatedAt: saved?.updatedAt ?? "",
        };
      }
      return saved;
    },
    [progressMap, loadedId, player.isLoaded, player.durationMs, player.positionMs, player.rate],
  );

  // Talks with the New label. The talk playing now uses its live position,
  // so the label goes as soon as it passes the 5-minute mark.
  const newIds = useMemo(() => {
    const ids = new Set<string>();
    for (const s of speakers) {
      if (s.id === loadedId && player.positionMs >= NEW_SPEAKER_MIN_LISTEN_MS) continue;
      if (isNewSpeaker(s, progressMap[s.id])) ids.add(s.id);
    }
    return ids;
  }, [speakers, progressMap, loadedId, player.positionMs]);

  const fuse = useMemo(() => new Fuse(speakers, FUSE_OPTIONS), [speakers]);

  // Every talk (A–Z) or the search results (best match first).
  const base = useMemo(() => {
    const q = searchQuery.trim();
    if (q) return fuse.search(q).map((r) => r.item);
    return [...speakers].sort((a, b) => a.speaker.localeCompare(b.speaker));
  }, [fuse, speakers, searchQuery]);

  const newCount = useMemo(() => base.filter((s) => newIds.has(s.id)).length, [base, newIds]);

  // Back to All once nothing in view is new (e.g. the last new talk was played).
  useEffect(() => {
    if (filter === "new" && newCount === 0) setFilter("all");
  }, [filter, newCount]);

  const data = useMemo(() => {
    if (filter !== "new") return base;
    const onlyNew = base.filter((s) => newIds.has(s.id));
    // Searching keeps the best match first; otherwise newest upload first.
    return searchQuery.trim() ? onlyNew : onlyNew.sort((a, b) => createdTime(b) - createdTime(a));
  }, [base, filter, newIds, searchQuery]);

  const handlePlay = (speaker: Speaker) => (onPlayPress ? onPlayPress(speaker) : toggleSpeaker(speaker));

  // ─── Render: Speaker Card ───────────────────────────────────────────────

  const renderCard = ({ item: speaker }: { item: Speaker }) => {
    const isLoadedTalk = speaker.id === loadedId;
    const playing = isLoadedTalk && player.isPlaying;
    const starting = isLoadedTalk && !player.isPlaying && (player.isBuffering || !player.isLoaded);
    const progress = progressFor(speaker.id);
    const started = hasStartedSpeaker(progress) || (isLoadedTalk && player.positionMs > 0);
    const left = progress ? minutesLeft(progress) : null;
    const leftLabel = left != null ? `${left} min left` : null;

    let status: { text: string; color: string; bars?: boolean } | null = null;
    if (playing) {
      status = { text: ["NOW PLAYING", leftLabel].filter(Boolean).join(" · "), color: colors.secondary, bars: true };
    } else if (isLoadedTalk && player.isLoaded) {
      status = { text: ["PAUSED", leftLabel].filter(Boolean).join(" · "), color: colors.onSurfaceVariant };
    } else if (progress?.didFinish) {
      status = { text: "LISTENED", color: colors.onSurfaceVariant };
    } else if (started && leftLabel) {
      status = { text: leftLabel, color: colors.onSurfaceVariant };
    }

    const fraction = progress?.didFinish && !isLoadedTalk
      ? 1
      : progress && progress.durationMs > 0
        ? Math.min(1, progress.positionMs / progress.durationMs)
        : 0;
    const showProgress = started && fraction > 0;

    const isNew = newIds.has(speaker.id);
    const downloaded = downloadedIds.has(speaker.id);
    const hometown = speaker.hometown?.trim();

    return (
      <Pressable
        style={({ pressed }) => [styles.cardTouchable, pressed && styles.pressed]}
        onPress={() => onSelectSpeaker(speaker, false)}
        accessibilityRole="button"
        accessibilityLabel={`${speaker.title}, by ${speaker.speaker}${status ? `. ${status.text.toLowerCase()}` : ""}. Opens the player.`}
        accessibilityState={{ selected: speaker.id === selectedSpeakerId }}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.surfaceContainerHighest },
            speaker.id === selectedSpeakerId && { borderWidth: 1.5, borderColor: colors.secondary },
          ]}
        >
          <View style={styles.cardRow}>
            <View style={styles.cardBody}>
              {status ? (
                <View style={styles.statusRow}>
                  {status.bars ? <EqualizerBars isPlaying color={colors.secondary} barCount={3} height={11} /> : null}
                  <Text style={[styles.status, { color: status.color }]} numberOfLines={1}>
                    {status.text}
                  </Text>
                </View>
              ) : null}
              <Text style={[styles.title, { color: colors.onSurface }]} numberOfLines={2}>
                {speaker.title}
              </Text>
              <Text style={[styles.nameLine, { color: colors.onSurfaceVariant }]} numberOfLines={1}>
                {speaker.speaker}
                {hometown ? ` · ${hometown}` : ""}
              </Text>
              {downloaded || isNew || speaker.explicit ? (
                <View style={styles.chips}>
                  {downloaded ? (
                    <View style={[styles.chip, { backgroundColor: colors.secondary + "1F" }]}>
                      <Ionicons name="arrow-down-circle-outline" size={12} color={colors.secondary} />
                      <Text style={[styles.chipText, { color: colors.secondary }]}>Downloaded</Text>
                    </View>
                  ) : null}
                  {isNew ? (
                    <View style={[styles.chip, { backgroundColor: colors.secondary + "1F" }]}>
                      <Text style={[styles.chipText, { color: colors.secondary }]}>New</Text>
                    </View>
                  ) : null}
                  {speaker.explicit ? (
                    <View style={[styles.chip, { backgroundColor: colors.danger + "1A" }]}>
                      <Text style={[styles.chipText, { color: colors.danger }]}>E</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={() => handlePlay(speaker)}
              activeOpacity={0.7}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`${playing ? "Pause" : "Play"} ${speaker.title}`}
              style={[
                styles.playButton,
                playing
                  ? { backgroundColor: colors.secondary, borderColor: colors.secondary }
                  : { borderColor: colors.secondary },
              ]}
            >
              {starting ? (
                <ActivityIndicator size="small" color={colors.secondary} />
              ) : playing ? (
                <Ionicons name="pause" size={18} color={colors.onSecondary} />
              ) : (
                <Ionicons name="play" size={18} color={colors.secondary} style={styles.playNudge} />
              )}
            </TouchableOpacity>
          </View>
          {showProgress ? (
            <View style={[styles.progressTrack, { backgroundColor: colors.surfaceContainerHighest }]}>
              <View style={[styles.progressFill, { backgroundColor: colors.secondary, width: `${fraction * 100}%` }]} />
            </View>
          ) : null}
        </View>
      </Pressable>
    );
  };

  // ─── Render: Empty State ────────────────────────────────────────────────

  const ListEmpty = () => {
    if (loading) return null;

    if (error) {
      return (
        <View style={styles.emptyContainer}>
          <Ionicons name="cloud-offline-outline" size={48} color={colors.danger + "80"} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>Unable to load speakers</Text>
          <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>Pull down to try again.</Text>
        </View>
      );
    }

    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="mic-off-outline" size={48} color={colors.textSecondary + "60"} />
        <Text style={[styles.emptyTitle, { color: colors.textSecondary }]}>
          {searchQuery ? "No speakers found" : "No speakers yet"}
        </Text>
        <Text style={[styles.emptySubtitle, { color: colors.textSecondary + "80" }]}>
          {searchQuery ? "Try adjusting your search terms." : "Speaker recordings will appear here."}
        </Text>
      </View>
    );
  };

  // ─── Render: List Header ────────────────────────────────────────────────

  const segment = (key: Filter, label: string) => {
    const selected = filter === key;
    return (
      <Pressable
        onPress={() => setFilter(key)}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        style={[
          styles.segment,
          // The selected half is the raised one: white in Light, lighter in Dark.
          selected && [
            styles.segmentSelected,
            { backgroundColor: isDark ? colors.surfaceContainerHighest : colors.surfaceContainerLowest },
          ],
        ]}
      >
        <Text style={[styles.segmentText, { color: selected ? colors.onSurface : colors.onSurfaceVariant }]}>
          {label}
        </Text>
      </Pressable>
    );
  };

  const listHeader = (
    <View style={styles.listHeader}>
      <SanctuaryCard tone="lowest" style={styles.searchCard} contentStyle={styles.searchCardContent} elevated>
        <FieldShell
          style={[
            styles.searchContainer,
            // Light uses the theme's strongest container tint (close to the
            // shipped mint in the default theme, and follows other color
            // themes); Dark uses the field token.
            { backgroundColor: isDark ? colors.surfaceContainerHigh : colors.surfaceContainerHighest },
          ]}
        >
          <Ionicons name="search" size={18} color={colors.deepTeal} style={styles.searchIcon} />
          <TextInput
            style={[styles.searchInput, { color: colors.text, fontFamily: fonts.bodyFamilyRegular }]}
            placeholder="Search speakers, titles, topics"
            placeholderTextColor={colors.textSecondary + "99"}
            value={searchQuery}
            onChangeText={onChangeSearch}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Search speakers"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => onChangeSearch("")}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </FieldShell>
      </SanctuaryCard>
      {newCount > 0 ? (
        <View style={[styles.segmented, { backgroundColor: colors.surfaceContainerHigh }]}>
          {segment("all", "All")}
          {segment("new", "New")}
        </View>
      ) : null}
    </View>
  );

  // ─── Main Render ────────────────────────────────────────────────────────

  return (
    <View style={styles.wrapper}>
      <FlatList
        data={data}
        renderItem={renderCard}
        // Cards show the playing state, progress and (wide) the open talk.
        extraData={`${selectedSpeakerId}|${loadedId}|${player.isPlaying}|${player.isLoaded}|${player.isBuffering}|${Math.floor(player.positionMs / 30000)}|${progressMap}|${newIds.size}`}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={ListEmpty}
        contentContainerStyle={styles.listContent}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.accent} />}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
};

// ─── Styles ──────────────────────────────────────────────────────────────────

const PRAYER_TITLE_SIZE = getTextSizeMetrics("medium").bodySmallFontSize + 2;

const styles = StyleSheet.create({
  wrapper: { flex: 1 },
  listContent: {
    paddingHorizontal: layout.spacing.md,
    paddingTop: layout.spacing.sm,
    paddingBottom: 100,
  },
  listHeader: { marginBottom: layout.spacing.sm },

  // ─── Search ────────────────────────────────────────────────────────────────
  searchCard: { marginBottom: layout.spacing.sm },
  searchCardContent: { paddingHorizontal: 12, paddingVertical: 12, borderRadius: 12 },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  searchIcon: { marginRight: layout.spacing.sm },
  searchInput: { flex: 1, minWidth: 0, fontSize: 15, padding: 0 },

  // ─── All | New switch ─────────────────────────────────────────────────────
  segmented: {
    flexDirection: "row",
    borderRadius: 10,
    padding: 3,
    marginBottom: layout.spacing.xs,
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 34,
    borderRadius: 8,
  },
  segmentSelected: {
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  segmentText: { fontFamily: fonts.bodyFamilySemiBold, fontSize: 14, lineHeight: 20 },

  // ─── Card ──────────────────────────────────────────────────────────────────
  cardTouchable: { marginBottom: 10, borderRadius: layout.borderRadiusLarge },
  pressed: { opacity: 0.85 },
  card: {
    borderWidth: 1,
    borderRadius: layout.borderRadiusLarge,
    overflow: "hidden",
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  cardBody: { flex: 1, minWidth: 0 },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
  status: { fontFamily: fonts.bodyFamilySemiBold, fontSize: 12, lineHeight: 16, letterSpacing: 0.4 },
  // The Prayers list title size (bodySmallFontSize + 2 at the fixed UI size), SPEC §10.
  title: {
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: PRAYER_TITLE_SIZE,
    lineHeight: Math.round(PRAYER_TITLE_SIZE * (22 / 17)),
  },
  nameLine: { fontFamily: fonts.bodyFamily, fontSize: 14, lineHeight: 20, marginTop: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  chipText: { fontFamily: fonts.bodyFamilySemiBold, fontSize: 11, lineHeight: 15, letterSpacing: 0.2 },
  playButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  // The play triangle sits optically left of centre.
  playNudge: { marginLeft: 2 },
  progressTrack: { position: "absolute", left: 0, right: 0, bottom: 0, height: 3 },
  progressFill: { height: 3 },

  // ─── Empty State ───────────────────────────────────────────────────────────
  emptyContainer: {
    alignItems: "center",
    paddingTop: layout.spacing.xl + layout.spacing.lgPlus,
    paddingHorizontal: layout.spacing.xl + layout.spacing.sm,
  },
  emptyTitle: {
    fontFamily: typography.titleLarge.fontFamily,
    fontSize: 18,
    lineHeight: typography.titleLarge.lineHeight,
    fontWeight: "600",
    marginTop: layout.spacing.md,
    marginBottom: layout.spacing.sm,
  },
  emptySubtitle: {
    fontFamily: typography.bodyMedium.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
});
