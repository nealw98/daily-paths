import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../hooks/useTheme";
import { useSpeakerPlayer } from "../../contexts/SpeakerPlayerContext";
import type { Speaker } from "../../types/speakers";
import { SpeakerDetail } from "../speakers/SpeakerDetail";
import { PaneExpandButton } from "../layout/PaneExpandButton";

/**
 * The wide Today's speaker pane (SPEC §11): the tapped talk in the phone
 * player, on the app's one shared player (contexts/SpeakerPlayerContext), so
 * it keeps playing on other tabs and the Speakers tab shows it as playing.
 * If another talk is started elsewhere, the pane follows it. Stop closes the
 * pane. Expand opens the talk in the Speakers tab.
 */
export function SpeakerPane({
  speaker,
  onExpand,
  onClose,
}: {
  speaker: Speaker;
  onExpand: (speaker: Speaker) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { player, nowPlaying, setNowPlaying } = useSpeakerPlayer();

  // Opening the pane loads this talk (without playing it), as the phone does.
  useEffect(() => {
    setNowPlaying(speaker);
  }, [speaker.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = nowPlaying ?? speaker;

  return (
    <View style={[styles.root, { backgroundColor: colors.surface, paddingTop: insets.top + 6 }]}>
      <View style={styles.topBar}>
        <PaneExpandButton onPress={() => onExpand(shown)} />
      </View>
      <View style={styles.flex}>
        <SpeakerDetail
          key={shown.id}
          speaker={shown}
          autoPlay={false}
          onBack={onClose}
          onStop={() => {
            player.unload();
            setNowPlaying(null);
            onClose();
          }}
          player={player}
          canDownload
        />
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
    justifyContent: "flex-end",
    paddingHorizontal: 24,
  },
});
