// Learn more https://docs.expo.dev/guides/customizing-metro
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Enable require.context so asset directories (e.g. daily reflection images)
// can be auto-discovered instead of listed one-by-one.
config.transformer.unstable_allowRequireContext = true;

// Cap system text scaling on UI text app-wide (SPEC §12): react-native's own
// `Text` export resolves to components/CappedText.tsx, which wraps the real
// Text with a default maxFontSizeMultiplier. Only the require inside
// react-native/index.js is redirected, so CappedText still reaches the real one.
const cappedText = path.resolve(__dirname, "components/CappedText.tsx");
const upstreamResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (
    moduleName === "./Libraries/Text/Text" &&
    /[\\/]node_modules[\\/]react-native[\\/]index\.js$/.test(context.originModulePath)
  ) {
    return { type: "sourceFile", filePath: cappedText };
  }
  return (upstreamResolve ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
