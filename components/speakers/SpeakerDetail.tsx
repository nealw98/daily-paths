import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { CONTENT_MAX_FONT_MULTIPLIER } from "../../constants/fontScaling";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Pressable,
  Alert,
  LayoutChangeEvent,
  Modal,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../hooks/useTheme";
import { useTypography } from "../../hooks/useTypography";
import { getTextSizeMetrics } from "../../hooks/useSettings";
import { useAnalytics } from "../../utils/analytics";
import { fonts, layout, typography } from "../../constants/theme";
// EqualizerBars removed — status indicator moved to browse list
import { getSpeakerAudioUrl } from "../../hooks/useSpeakers";
import { useSpeakerDownload, resolveAudioUri } from "../../hooks/useSpeakerDownload";
import type { Speaker } from "../../types/speakers";
import type { AudioPlayer } from "../../hooks/useAudioPlayer";
import { MODAL_ORIENTATIONS } from "../../constants/modal";

// ─── Types ─────────────────────────────────────────────────────────────────

interface SpeakerDetailProps {
  speaker: Speaker;
  autoPlay: boolean;
  onBack: () => void;
  onStop: () => void;
  player: AudioPlayer;
  canDownload: boolean;
}

// ─── Helpers ───────────────────────────────────────────────────────────────

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function normalizeQuoteText(text: string): string {
  return text.trim().replace(/^["“”'']+|["“”'']+$/g, "");
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];
const SPEED_MENU_WIDTH = 148;
const SPEED_ROW_HEIGHT = 44;

// ─── Speed button + menu ─────────────────────────────────────────────────────

/**
 * One "1×" button showing the current speed. Tapping it opens a small menu of
 * the four speeds with the current one checked (like Apple Podcasts); it
 * doesn't step through speeds on each tap.
 */
function SpeedButton({ rate, onSelect }: { rate: number; onSelect: (rate: number) => void }) {
  const { colors } = useTheme();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const buttonRef = useRef<React.ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number; height: number } | null>(null);

  const open = () => {
    buttonRef.current?.measureInWindow((x, y, _w, height) => setAnchor({ x, y, height }));
  };
  const close = () => setAnchor(null);

  // Opening or folding the Duo (or rotating) moves the button; close the menu
  // rather than leave it floating at the old spot.
  useEffect(() => {
    setAnchor(null);
  }, [windowWidth, windowHeight]);

  const menuHeight = SPEED_OPTIONS.length * SPEED_ROW_HEIGHT + 12;
  // The button sits low on the screen, so the menu usually opens above it.
  const menuTop = anchor
    ? anchor.y - menuHeight - 8 >= 40
      ? anchor.y - menuHeight - 8
      : Math.min(anchor.y + anchor.height + 8, windowHeight - menuHeight - 16)
    : 0;

  return (
    <>
      <View ref={buttonRef} collapsable={false} style={styles.speedButtonWrap}>
      <TouchableOpacity
        onPress={open}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`Playback speed, ${rate}×`}
        accessibilityHint="Opens a menu of speeds"
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        style={[styles.speedButton, { backgroundColor: colors.surfaceContainerLowest }]}
      >
        <Text style={[styles.speedButtonText, { color: colors.onSurface }]}>{rate}×</Text>
      </TouchableOpacity>
      </View>

      <Modal supportedOrientations={MODAL_ORIENTATIONS} visible={!!anchor} transparent animationType="fade" onRequestClose={close}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close speed menu" />
        {anchor ? (
          <View
            accessibilityRole="menu"
            style={[
              styles.speedMenu,
              {
                top: menuTop,
                left: Math.max(12, anchor.x),
                backgroundColor: colors.surfaceContainerLowest,
                borderColor: colors.surfaceContainerHighest,
              },
            ]}
          >
            {SPEED_OPTIONS.map((speed) => {
              const selected = speed === rate;
              return (
                <TouchableOpacity
                  key={speed}
                  style={styles.speedMenuRow}
                  activeOpacity={0.6}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${speed}×`}
                  onPress={() => {
                    close();
                    if (!selected) onSelect(speed);
                  }}
                >
                  <View style={styles.speedMenuCheck}>
                    {selected ? <Ionicons name="checkmark" size={18} color={colors.secondary} /> : null}
                  </View>
                  <Text
                    style={[
                      styles.speedMenuText,
                      { color: colors.onSurface },
                      selected && { fontFamily: fonts.bodyFamilyBold },
                    ]}
                  >
                    {speed}×
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : null}
      </Modal>
    </>
  );
}

// ─── Component ─────────────────────────────────────────────────────────────

export const SpeakerDetail: React.FC<SpeakerDetailProps> = ({
  speaker,
  autoPlay,
  onBack,
  onStop,
  player,
  canDownload,
}) => {
  const { colors, isDark } = useTheme();
  const { typography: typ } = useTypography();
  const { trackSpeakerAudioPlayed, trackSpeakerAudioPaused } = useAnalytics();
  const [trackWidth, setTrackWidth] = useState(0);
  const loadedSpeakerIdRef = useRef<string | null>(null);

  // SPEC §10: the description and quote follow the Text Size setting; the
  // title, name line and player controls stay a fixed size.
  const descriptionType = useMemo(() => {
    const scale = typ.content.body.fontSize / getTextSizeMetrics("medium").bodyFontSize;
    return {
      fontFamily: fonts.bodyFamily,
      fontSize: Math.round(16 * scale),
      lineHeight: Math.round(24 * scale),
    };
  }, [typ.content.body.fontSize]);

  // The quote is set at the description's size (16/24 at Medium) and grows
  // with Text Size the same way.
  const quoteType = useMemo(() => {
    const scale = typ.content.body.fontSize / getTextSizeMetrics("medium").bodyFontSize;
    return {
      fontFamily: fonts.loraItalic,
      fontSize: Math.round(16 * scale),
      lineHeight: Math.round(24 * scale),
    };
  }, [typ.content.body.fontSize]);

  // Theme tokens for the quote and player cards. In the default light theme
  // these sit close to the old fixed mint fill and pale teal edge.
  const cardBorder = colors.surfaceContainerHighest;

  const audioUrl = getSpeakerAudioUrl(speaker);
  const download = useSpeakerDownload(speaker.id, audioUrl);

  // Load audio on mount (or when speaker changes), preferring local file
  useEffect(() => {
    if (loadedSpeakerIdRef.current === speaker.id) return;
    loadedSpeakerIdRef.current = speaker.id;
    resolveAudioUri(speaker.id, audioUrl).then((uri) => {
      // Ignore a slow download lookup if the user selected another talk.
      if (loadedSpeakerIdRef.current !== speaker.id) return;
      player.load(uri, autoPlay, speaker.id, {
        title: speaker.title,
        artist: speaker.speaker,
        albumTitle: "Daily Paths",
      });
    });
  }, [speaker.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Download Actions ────────────────────────────────────────────────────

  const handleDownloadPress = useCallback(() => {
    if (download.downloadStatus === "not_downloaded") {
      download.startDownload();
    } else if (download.downloadStatus === "downloaded") {
      Alert.alert(
        "Remove Download",
        "Remove this download from your device?",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: () => download.deleteDownload(),
          },
        ],
      );
    }
  }, [download]);

  // ─── Progress Bar Seek ──────────────────────────────────────────────────

  const handleTrackLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  const handleSeek = (locationX: number) => {
    if (trackWidth > 0 && player.durationMs > 0) {
      const ratio = Math.max(0, Math.min(1, locationX / trackWidth));
      player.seekTo(ratio * player.durationMs);
    }
  };

  const progress = player.durationMs > 0 ? player.positionMs / player.durationMs : 0;

  // ─── Render: Download Indicator (inline, top-right of player card) ───────

  const renderDownloadIndicator = () => {
    // Users without premium entitlement don't see download controls.
    if (!canDownload) return null;

    if (download.downloadStatus === "downloading") {
      return (
        <View style={styles.dlInlineRow}>
          <ActivityIndicator size="small" color={colors.secondary} />
          <Text style={[styles.dlInlineText, { color: colors.textSecondary }]}>
            {download.downloadProgress}%
          </Text>
          <TouchableOpacity
            onPress={download.cancelDownload}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close-circle" size={18} color={colors.danger} />
          </TouchableOpacity>
        </View>
      );
    }

    if (download.downloadStatus === "downloaded") {
      return (
        <TouchableOpacity
          style={styles.dlInlineRow}
          onPress={handleDownloadPress}
          activeOpacity={0.6}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="checkmark-circle" size={14} color={colors.secondary} />
          <Text style={[styles.nowPlayingLabel, { color: colors.secondary }]}>
            Downloaded
          </Text>
        </TouchableOpacity>
      );
    }

    // Not downloaded
    return (
      <TouchableOpacity
        style={styles.dlInlineRow}
        onPress={handleDownloadPress}
        activeOpacity={0.6}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Ionicons name="download-outline" size={14} color={colors.textSecondary} />
        <Text style={[styles.nowPlayingLabel, { color: colors.textSecondary }]}>
          Download
        </Text>
      </TouchableOpacity>
    );
  };

  // ─── Render ─────────────────────────────────────────────────────────────

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Speaker info section: title, name · hometown, description */}
        <View style={styles.infoSection}>
          <Text style={[styles.title, { color: colors.onSurface }]}>{speaker.title}</Text>
          <View style={styles.nameRow}>
            <Text style={[styles.nameLine, { color: colors.onSurface }]}>
              {speaker.speaker}
              {speaker.hometown?.trim() ? (
                <Text style={[styles.hometown, { color: colors.onSurfaceVariant }]}>
                  {` · ${speaker.hometown.trim()}`}
                </Text>
              ) : null}
            </Text>
            {speaker.explicit ? (
              <View style={[styles.explicitBadge, { backgroundColor: colors.danger + "15" }]}>
                <Text style={[styles.explicitText, { color: colors.danger }]}>EXPLICIT</Text>
              </View>
            ) : null}
          </View>

          {speaker.subtitle ? (
            <Text maxFontSizeMultiplier={CONTENT_MAX_FONT_MULTIPLIER} style={[descriptionType, { color: colors.onSurface }]}>{speaker.subtitle}</Text>
          ) : null}
        </View>

        {/* Quote: the Reading quote style (SPEC §11) — teal open-quote mark,
            Lora italic at the description's size, no card. */}
        {speaker.quote && (
          <View style={styles.quote}>
            <Text style={[styles.quoteGlyph, { color: colors.secondary }]}>{"\u201C"}</Text>
            <Text maxFontSizeMultiplier={CONTENT_MAX_FONT_MULTIPLIER} style={[quoteType, { color: colors.onSurface }]}>
              {normalizeQuoteText(speaker.quote)}
            </Text>
          </View>
        )}

        {/* Player card — shadow on outer shell only (same pattern as Daily Tools on home) */}
        <View style={styles.speakerElevatedShadowShell}>
          <View
            style={[
              styles.playerCardInner,
              { backgroundColor: colors.surfaceContainerHigh, borderColor: cardBorder },
            ]}
          >
          {/* Stop + Download indicator */}
          <View style={styles.nowPlayingRow}>
            <TouchableOpacity
              onPress={onStop}
              style={styles.stopButton}
              activeOpacity={0.6}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="stop" size={14} color={colors.textSecondary} />
              <Text
                style={[
                  styles.nowPlayingLabel,
                  {
                    color: colors.textSecondary,
                  },
                ]}
              >
                Stop
              </Text>
            </TouchableOpacity>
            {renderDownloadIndicator()}
          </View>

          {/* Loading / Error states */}
          {player.isBuffering && !player.isLoaded && (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={colors.secondary} />
              <Text
                style={[
                  styles.loadingText,
                  {
                    color: colors.textSecondary,
                    fontSize: typ.bodySmall.fontSize,
                    lineHeight: typ.bodySmall.lineHeight,
                  },
                ]}
              >
                Loading audio...
              </Text>
            </View>
          )}

          {player.loadError && (
            <TouchableOpacity
              style={styles.errorRow}
              onPress={() => player.play()}
              accessibilityRole="button"
              accessibilityLabel="Playback stopped. Tap to resume."
            >
              <Ionicons name="refresh" size={18} color={colors.danger} />
              <Text
                style={[
                  styles.errorText,
                  {
                    color: colors.danger,
                    fontSize: typ.bodySmall.fontSize,
                    lineHeight: typ.bodySmall.lineHeight,
                  },
                ]}
              >
                Playback stopped. Tap to resume where you left off.
              </Text>
            </TouchableOpacity>
          )}

          {/* Progress bar */}
          <Pressable
            onPress={(e) => handleSeek(e.nativeEvent.locationX)}
            style={styles.progressContainer}
          >
            <View
              style={[styles.progressTrack, { backgroundColor: colors.border }]}
              onLayout={handleTrackLayout}
            >
              <View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: colors.secondary,
                    width: `${progress * 100}%`,
                  },
                ]}
              />
              {/* Thumb */}
              <View
                style={[
                  styles.progressThumb,
                  {
                    backgroundColor: colors.secondary,
                    left: `${progress * 100}%`,
                  },
                ]}
              />
            </View>
          </Pressable>

          {/* Time labels */}
          <View style={styles.timeRow}>
            <Text
              style={[
                styles.timeText,
                {
                  color: colors.textSecondary,
                },
              ]}
            >
              {formatTime(player.positionMs)}
            </Text>
            <Text
              style={[
                styles.timeText,
                {
                  color: colors.textSecondary,
                },
              ]}
            >
              {formatTime(player.durationMs)}
            </Text>
          </View>

          {/* Transport controls */}
          <View style={styles.transportRow}>
            {/* Speed: one button that opens a small menu (SPEC §10) */}
            <View style={styles.transportSide}>
              <SpeedButton rate={player.rate} onSelect={player.setRate} />
            </View>
            <View style={styles.transportCenter}>
            {/* Skip back 15s */}
            <TouchableOpacity
              style={styles.skipButton}
              onPress={() => player.seekBy(-15)}
              activeOpacity={0.6}
            >
              <Ionicons name="play-back" size={24} color={colors.text} />
              <Text
                style={[
                  styles.skipLabel,
                  {
                    color: colors.textSecondary,
                  },
                ]}
              >
                15s
              </Text>
            </TouchableOpacity>

            {/* Play/Pause */}
            <TouchableOpacity
              style={[styles.playPauseButton, { backgroundColor: colors.secondary, width: 50, height: 50, borderRadius: 25 }]}
              onPress={() => {
                if (player.isPlaying) {
                  trackSpeakerAudioPaused(speaker.id, speaker.speaker, player.positionMs, player.durationMs);
                  player.pause();
                } else {
                  trackSpeakerAudioPlayed(speaker.id, speaker.speaker, speaker.title);
                  player.play();
                }
              }}
              activeOpacity={0.7}
            >
              <Ionicons
                name={player.isPlaying ? "pause" : "play"}
                size={24}
                color={colors.onSecondary}
                style={!player.isPlaying ? styles.playIconOffset : undefined}
              />
            </TouchableOpacity>

            {/* Skip forward 30s */}
            <TouchableOpacity
              style={styles.skipButton}
              onPress={() => player.seekBy(30)}
              activeOpacity={0.6}
            >
              <Ionicons name="play-forward" size={24} color={colors.text} />
              <Text
                style={[
                  styles.skipLabel,
                  {
                    color: colors.textSecondary,
                  },
                ]}
              >
                30s
              </Text>
            </TouchableOpacity>
            </View>
            {/* Matching empty space so play stays centered */}
            <View style={styles.transportSide} />
          </View>

          </View>
        </View>

      </ScrollView>
    </View>
  );
};

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  // ─── Scroll ────────────────────────────────────────────────────────────────
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: layout.spacing.md,
    paddingHorizontal: layout.spacing.xl,
    paddingBottom: layout.spacing.xxl,
  },

  // ─── Info Section ──────────────────────────────────────────────────────────
  infoSection: {
    marginBottom: layout.spacing.sm,
  },
  title: {
    fontFamily: fonts.cormorantGaramondSemiBold,
    fontSize: 28,
    lineHeight: 33,
  },
  nameRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: 10,
    rowGap: 6,
    marginTop: 6,
    marginBottom: 12,
  },
  nameLine: {
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 14,
    lineHeight: 20,
    flexShrink: 1,
  },
  hometown: {
    fontFamily: fonts.bodyFamily,
  },

  // ─── Quote / player elevation — matches home Daily Tools (toolRow + toolRowInner)
  speakerElevatedShadowShell: {
    borderRadius: 10,
    shadowColor: "#000000",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  // Same as ReadingWide's styles.quote / quoteGlyph.
  quote: {
    paddingLeft: 34,
    marginTop: layout.spacing.sm,
    marginBottom: 18,
  },
  quoteGlyph: {
    position: "absolute",
    left: 0,
    top: -14,
    fontFamily: fonts.cormorantGaramondMedium,
    fontSize: 64,
    lineHeight: 72,
  },
  explicitBadge: {
    paddingHorizontal: layout.spacing.sm,
    paddingVertical: 3,
    borderRadius: layout.spacing.xs,
  },
  explicitText: {
    ...typography.label,
    fontWeight: "800",
    letterSpacing: 0.8,
  },

  playerCardInner: {
    borderRadius: 10,
    borderWidth: 0.5,
    overflow: "hidden",
    paddingTop: 12,
    paddingBottom: 14,
    paddingHorizontal: 16,
  },

  // ─── Stop / Status Row ────────────────────────────────────────────────────
  nowPlayingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: layout.spacing.sm,
    minHeight: layout.spacing.lgPlus,
  },
  stopButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: layout.spacing.sm,
  },
  nowPlayingLabel: {
    ...typography.label,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },

  // ─── Loading / Error ───────────────────────────────────────────────────────
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: layout.spacing.sm + 2,
    marginBottom: layout.spacing.sm + 4,
  },
  loadingText: {
    ...typography.bodySmall,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: layout.spacing.sm,
    marginBottom: layout.spacing.sm + 4,
  },
  errorText: {
    ...typography.bodySmall,
    flex: 1,
  },

  // ─── Progress Bar ──────────────────────────────────────────────────────────
  progressContainer: {
    paddingVertical: layout.spacing.sm,
  },
  progressTrack: {
    height: layout.spacing.xs,
    borderRadius: layout.borderRadiusFull,
    position: "relative",
  },
  progressFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: layout.borderRadiusFull,
  },
  progressThumb: {
    position: "absolute",
    top: -5,
    width: 14,
    height: 14,
    borderRadius: 7,
    marginLeft: -7,
  },

  // ─── Time Row ──────────────────────────────────────────────────────────────
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: layout.spacing.sm,
  },
  timeText: {
    ...typography.label,
  },

  // ─── Transport Controls ────────────────────────────────────────────────────
  transportRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  transportSide: {
    width: 60,
  },
  transportCenter: {
    flexDirection: "row",
    alignItems: "center",
    gap: layout.spacing.xl,
  },
  skipButton: {
    alignItems: "center",
    gap: 2,
  },
  skipLabel: {
    ...typography.label,
  },
  playPauseButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  playIconOffset: {
    marginLeft: 3, // optical center for play triangle
  },

  // ─── Speed button + menu ──────────────────────────────────────────────────
  speedButtonWrap: {
    alignSelf: "flex-start",
  },
  speedButton: {
    minWidth: 52,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: layout.borderRadiusFull,
    alignItems: "center",
    justifyContent: "center",
  },
  speedButtonText: {
    fontFamily: fonts.bodyFamilyBold,
    fontSize: 14,
    lineHeight: 18,
  },
  speedMenu: {
    position: "absolute",
    width: SPEED_MENU_WIDTH,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 0.5,
    shadowColor: "#000000",
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  speedMenuRow: {
    height: SPEED_ROW_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  speedMenuCheck: {
    width: 26,
  },
  speedMenuText: {
    fontFamily: fonts.bodyFamily,
    fontSize: 16,
    lineHeight: 22,
  },
  // ─── Download Indicator (inline, top-right) ──────────────────────────────────
  dlInlineRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: layout.spacing.xs + 2,
  },
  dlInlineText: {
    ...typography.label,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  dlButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: layout.spacing.xs + 2,
    paddingHorizontal: layout.spacing.sm + 4,
    paddingVertical: layout.spacing.xs + 2,
    borderRadius: layout.borderRadiusLarge,
    borderWidth: 1,
  },
  dlButtonText: {
    ...typography.label,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
});
