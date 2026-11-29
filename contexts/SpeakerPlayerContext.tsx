import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useAudioPlayer, type AudioPlayer } from "../hooks/useAudioPlayer";
import { useAnalytics } from "../utils/analytics";
import type { Speaker } from "../types/speakers";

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
};

const SpeakerPlayerContext = createContext<SpeakerPlayerValue | null>(null);

export function SpeakerPlayerProvider({ children }: { children: React.ReactNode }) {
  const player = useAudioPlayer();
  const [nowPlaying, setNowPlaying] = useState<Speaker | null>(null);
  const { trackSpeakerAudioCompleted } = useAnalytics();

  useEffect(() => {
    if (player.didJustFinish && nowPlaying) {
      trackSpeakerAudioCompleted(nowPlaying.id, nowPlaying.speaker, player.durationMs);
    }
  }, [player.didJustFinish]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo(() => ({ player, nowPlaying, setNowPlaying }), [player, nowPlaying]);
  return <SpeakerPlayerContext.Provider value={value}>{children}</SpeakerPlayerContext.Provider>;
}

export function useSpeakerPlayer(): SpeakerPlayerValue {
  const value = useContext(SpeakerPlayerContext);
  if (!value) throw new Error("useSpeakerPlayer must be used inside SpeakerPlayerProvider");
  return value;
}
