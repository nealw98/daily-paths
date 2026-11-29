// Dynamic layer over app.json (which stays the source of truth).
const { withEntitlementsPlist } = require("expo/config-plugins");

const AGE_RANGE = "com.apple.developer.declared-age-range";

// Removes every entitlement after all other plugins have added theirs
// (iCloud from react-native-cloud-storage, push from expo-notifications).
const withNoEntitlements = (config) =>
  withEntitlementsPlist(config, (cfg) => {
    cfg.modResults = {};
    return cfg;
  });

module.exports = ({ config }) => {
  // ── Self-signed test copy (DUO_SELF_SIGNED=1) ─────────────────────────
  // For installing on a phone straight from Xcode with a free Apple ID
  // ("Personal Team") while the developer account is locked for its
  // individual-to-organization migration (Nov 2026). Free signing allows no
  // iCloud, push or age-range entitlements, so all are removed: iCloud
  // backup reports "not available" and the age check "unavailable". It
  // installs as a separate app ("DP Test") beside the real one and expires
  // after 7 days. Never used by EAS builds.
  if (process.env.DUO_SELF_SIGNED === "1") {
    return withNoEntitlements({
      ...config,
      name: "DP Test",
      ios: {
        ...config.ios,
        bundleIdentifier: "com.nealwagner.dailypaths.selftest",
        entitlements: {},
      },
    });
  }

  // ── Preview (sideload) builds ─────────────────────────────────────────
  // Leave out the Declared Age Range entitlement: adding that capability
  // needs Apple's developer portal, which is switched off during the
  // migration, so a preview build with it can't be signed. The age check
  // then reports "unavailable" (utils/ageAssurance.ts). EAS sets
  // EAS_BUILD_PROFILE both locally and on the build server. Production and
  // development keep it. Remove once the migration finishes.
  if (process.env.EAS_BUILD_PROFILE === "preview") {
    const entitlements = { ...(config.ios?.entitlements ?? {}) };
    delete entitlements[AGE_RANGE];
    return { ...config, ios: { ...config.ios, entitlements } };
  }

  return config;
};
