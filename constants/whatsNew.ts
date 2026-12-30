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
    "The card at the bottom of each reading now opens something more on the same theme, picked to go with it.",
  // Real links from the list, as they look under a reading.
  examples: [
    {
      caption: "Some open an article, guide or Step essay on our website.",
      title: "Detachment with Love",
      subtitle: "Read next at dailypaths.org",
      inApp: false,
    },
    {
      caption: "Others open another daily reading, right here in the app.",
      title: "November 25: The Spiritual Yo-Yo",
      subtitle: "Read next",
      inApp: true,
    },
  ],
  button: "Continue",
};
