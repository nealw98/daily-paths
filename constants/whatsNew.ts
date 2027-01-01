/**
 * The What's New screen, shown once to people updating from an older version.
 *
 * For a new release: change the words and set `version` to that release.
 * To release without the screen, leave `version` as it is: people who have
 * already seen it won't see it again.
 */
export const WHATS_NEW = {
  version: "2.10",
  title: "Additional reading for each reflection",
  intro:
    "At the bottom of each reflection, the app now recommends an additional reading related to that topic. It might be an article, guide or Step essay on our website, or another reflection here in the app.",
  // A real link from the list, as it looks under a reading.
  example: { isReading: false, title: "“What Is Detachment with Love? How to Practice It”" },
  button: "Continue",
};
