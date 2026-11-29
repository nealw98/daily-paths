import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { wideType } from "../../constants/theme";
import { useTheme } from "../../hooks/useTheme";
import { useSpeakers } from "../../hooks/useSpeakers";
import { useDownloadedSpeakerIds } from "../../hooks/useSpeakerDownload";
import { useSpeakerPlayer } from "../../contexts/SpeakerPlayerContext";
import type { Speaker } from "../../types/speakers";
import { SpeakerDetail } from "../speakers/SpeakerDetail";
import { SpeakersBrowse } from "../speakers/SpeakersBrowse";
import { PaneExpandButton } from "../layout/PaneExpandButton";

/**
 * Speakers in the wide Today's right pane (SPEC §11). Two views in the same
 * pane: a talk in the phone player, with "‹ All speakers" leading to the
 * speaker list; and the list, where tapping a talk opens it in the player.
 * The featured speaker card opens the player; "Explore all speakers" opens
 * the list. It plays on the app's one shared player
 * (contexts/SpeakerPlayerContext), so a talk keeps playing on other tabs.
 * Stop goes back to the list. Expand opens the Speakers tab.
 */
export function SpeakerPane({
  speaker,
  onExpand,
}: {
  /** The talk to open in the player; null opens the list. */
  speaker: Speaker | null;
  onExpand: (speaker: Speaker | null) => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { player, nowPlaying, setNowPlaying } = useSpeakerPlayer();
  const { speakers, loading, error, refresh } = useSpeakers();
  const { downloadedIds, refresh: refreshDownloads } = useDownloadedSpeakerIds();
  const [shown, setShown] = useState<Speaker | null>(speaker);
  const [autoPlay, setAutoPlay] = useState(false);

  // Opening a talk loads it (without playing, unless its play icon was
  // tapped), as the phone does.
  useEffect(() => {
    if (shown) setNowPlaying(shown);
  }, [shown?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // A talk started elsewhere (the Speakers tab) shows here too.
  useEffect(() => {
    if (shown && nowPlaying && nowPlaying.id !== shown.id) setShown(nowPlaying);
  }, [nowPlaying?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toList = () => {
    refreshDownloads();
    setShown(null);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.surface, paddingTop: insets.top + 6 }]}>
      <View style={styles.topBar}>
        {shown ? (
          <Pressable onPress={toList} accessibilityRole="button" hitSlop={8} style={styles.link}>
            <Text style={[wideType.link, { color: colors.secondary }]}>‹ All speakers</Text>
          </Pressable>
        ) : (
          <Text style={[wideType.screenTitle, { color: colors.onSurface }]}>Speakers</Text>
        )}
        <PaneExpandButton onPress={() => onExpand(shown)} />
      </View>
      <View style={styles.flex}>
        {shown ? (
          <SpeakerDetail
            key={shown.id}
            speaker={shown}
            autoPlay={autoPlay}
            onBack={toList}
            onStop={() => {
              player.unload();
              setNowPlaying(null);
              toList();
            }}
            player={player}
            canDownload
          />
        ) : (
          <SpeakersBrowse
            speakers={speakers}
            loading={loading}
            error={error}
            onRefresh={refresh}
            downloadedIds={downloadedIds}
            nowPlayingSpeakerId={player.isLoaded ? nowPlaying?.id ?? null : null}
            isPlaying={player.isPlaying}
            onSelectSpeaker={(s, play) => {
              setAutoPlay(play);
              setShown(s);
            }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1 },
  topBar: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
  },
  link: { minHeight: 36, justifyContent: "center" },
});
