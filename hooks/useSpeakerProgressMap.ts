import { useEffect, useState } from "react";
import { getAllSpeakerProgress, type SpeakerProgress } from "../utils/speakerProgress";
import { subscribeToUserDataChanges } from "../lib/syncEvents";

/**
 * Saved listening progress for every talk, kept current: re-read whenever the
 * app saves user data (the player saves progress as it plays and on pause).
 */
export function useSpeakerProgressMap(): Record<string, SpeakerProgress> {
  const [map, setMap] = useState<Record<string, SpeakerProgress>>({});
  useEffect(() => {
    let alive = true;
    const load = () => {
      getAllSpeakerProgress()
        .then((next) => {
          if (alive) setMap(next);
        })
        .catch(() => {});
    };
    load();
    const unsubscribe = subscribeToUserDataChanges(load);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);
  return map;
}
