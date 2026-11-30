import React from "react";
import type { TextProps } from "react-native";
import { UI_MAX_FONT_MULTIPLIER } from "../constants/fontScaling";

/**
 * React Native's <Text> with a default `maxFontSizeMultiplier`, so system text
 * size is capped on UI text app-wide (SPEC §12). React 19 dropped defaultProps
 * on function components, so metro.config.js points react-native's own `Text`
 * export here instead; every `import { Text } from "react-native"` (ours and
 * libraries') gets this. A `maxFontSizeMultiplier` passed by the caller wins:
 * content text passes CONTENT_MAX_FONT_MULTIPLIER to lift the cap.
 */
// The real component. This import comes from our file, not react-native's
// index, so metro.config.js doesn't redirect it back here.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const RNText: React.ComponentType<TextProps & { ref?: React.Ref<unknown> }> =
  require("react-native/Libraries/Text/Text").default;

// eslint-disable-next-line @typescript-eslint/no-require-imports
const TextAncestorContext: React.Context<boolean> =
  require("react-native/Libraries/Text/TextAncestorContext").default;

const CappedText = React.forwardRef<unknown, TextProps>(function CappedText(props, ref) {
  // Only top-level Text gets the default. A nested span (an italic phrase in
  // the reading) inherits its parent's limit, so it never ends up capped
  // inside uncapped content text.
  const nested = React.useContext(TextAncestorContext);
  if (nested) return <RNText {...props} ref={ref} />;
  return <RNText maxFontSizeMultiplier={UI_MAX_FONT_MULTIPLIER} {...props} ref={ref} />;
});
CappedText.displayName = "Text";

export default CappedText;
