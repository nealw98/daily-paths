/**
 * The What's New screen, shown once to people updating from an older version.
 *
 * For a new release: change the words and set `version` to that release.
 * To release without the screen, leave `version` as it is: people who have
 * already seen it won't see it again.
 */
export const WHATS_NEW = {
  version: "2.10",
  title: "Go deeper with each reading",
  intro:
    "Finish a reading and there's now somewhere to go next. Look for the Go deeper card at the bottom: an article, a guide, a Step essay or another daily reading, chosen to go with the one you just read.",
  // A real link from the list, as it looks under a reading.
  example: { kind: "guide" as const, title: "Detachment with Love" },
  button: "Continue",
};
