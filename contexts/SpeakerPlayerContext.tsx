import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAudioPlayer, type AudioPlayer } from "../hooks/useAudioPlayer";
import { useAnalytics } from "../utils/analytics";
import type { Speaker } from "../types/speakers";
import { getSpeakerAudioUrl } from "../hooks/useSpeakers";
import { resolveAudioUri } from "../hooks/useSpeakerDownload";

/**
 * The one speaker audio player, shared by the Speakers tab and the wide
 * Today's speaker pane (SPEC §11), so a talk started in either place keeps
 * playing in the other and two players never compete. `nowPlaying` is the
 * talk loaded in it, for the "now playing" marks in the speaker list.
 */
type SpeakerPlayerValue = {
  player: AudioPlayer;
  nowPlaying: Speaker | null;
  setNowPlaying: (speaker: Speaker | null) => void;
  /**
   * The Speakers list's play / pause button (SPEC §10): pauses or resumes the
   * talk already loaded, or starts this one where it was left off, without
   * opening the player.
   */
  toggleSpeaker: (speaker: Speaker) => void;
};

const SpeakerPlayerContext = createContext<SpeakerPlayerValue | null>(null);

export function SpeakerPlayerProvider({ children }: { children: React.ReactNode }) {
  const player = useAudioPlayer();
  const [nowPlaying, setNowPlaying] = useState<Speaker | null>(null);
  const { trackSpeakerAudioCompleted, trackSpeakerAudioPlayed, trackSpeakerAudioPaused } = useAnalytics();

  useEffect(() => {
    if (player.didJustFinish && nowPlaying) {
      trackSpeakerAudioCompleted(nowPlaying.id, nowPlaying.speaker, player.durationMs);
    }
  }, [player.didJustFinish]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleSpeaker = useCallback(
    (speaker: Speaker) => {
      if (nowPlaying?.id === speaker.id && player.isLoaded) {
        if (player.isPlaying) {
          trackSpeakerAudioPaused(speaker.id, speaker.speaker, player.positionMs, player.durationMs);
          player.pause();
        } else {
          trackSpeakerAudioPlayed(speaker.id, speaker.speaker, speaker.title);
          player.play();
        }
        return;
      }
      trackSpeakerAudioPlayed(speaker.id, speaker.speaker, speaker.title);
      setNowPlaying(speaker);
      resolveAudioUri(speaker.id, getSpeakerAudioUrl(speaker)).then((uri) =>
        player.load(uri, true, speaker.id, {
          title: speaker.title,
          artist: speaker.speaker,
          albumTitle: "Daily Paths",
        }),
      );
    },
    [nowPlaying?.id, player, trackSpeakerAudioPaused, trackSpeakerAudioPlayed],
  );

  const value = useMemo(
    () => ({ player, nowPlaying, setNowPlaying, toggleSpeaker }),
    [player, nowPlaying, toggleSpeaker],
  );
  return <SpeakerPlayerContext.Provider value={value}>{children}</SpeakerPlayerContext.Provider>;
}

export function useSpeakerPlayer(): SpeakerPlayerValue {
  const value = useContext(SpeakerPlayerContext);
  if (!value) throw new Error("useSpeakerPlayer must be used inside SpeakerPlayerProvider");
  return value;
}
