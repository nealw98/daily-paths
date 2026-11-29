// Dynamic layer over app.json (which stays the source of truth).
//
// Preview (sideload) builds leave out the Declared Age Range entitlement.
// Adding that capability needs Apple's developer portal, which is switched
// off while the account migrates from individual to organization (Nov 2026),
// so a preview build with it can't be signed. Without it the age check just
// reports "unavailable" (utils/ageAssurance.ts) and the rest of the app is
// unchanged. Production and development builds keep the entitlement.
//
// EAS sets EAS_BUILD_PROFILE both locally (when resolving credentials) and
// on the build server. Remove this once the migration finishes and the
// capability is enabled.
module.exports = ({ config }) => {
  if (process.env.EAS_BUILD_PROFILE !== "preview") return config;

  const entitlements = { ...(config.ios?.entitlements ?? {}) };
  delete entitlements["com.apple.developer.declared-age-range"];
  return { ...config, ios: { ...config.ios, entitlements } };
};
