import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  KeyboardController,
  KeyboardStickyView,
  useKeyboardState,
} from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../hooks/useTheme";
import { stripSide, useTabsInRail } from "./layout/SideInsetGuard";
import { RAIL_WIDTH } from "./navigation/NavigationRail";

/**
 * A small pill with a keyboard-down icon that rides just above the
 * keyboard's right edge and hides it, for every text field in the app (journal entries, prayers,
 * search, feedback…). Mounted once in app/_layout.tsx. Only the pill: no
 * keyboard-width bar, and an icon rather than "Done", which could read as
 * "save my entry". It keeps clear of the tab rail (the Duo's strip, an
 * iPad's edge rail), sitting at the right edge of the content.
 */
export function KeyboardDoneBar() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tabsInRail = useTabsInRail();
  const visible = useKeyboardState((state) => state.isVisible);
  if (!visible) return null;
  // The Duo's rail lives in its right safe strip; an iPad's edge rail takes
  // RAIL_WIDTH at the right of the window.
  const edgeRail = tabsInRail && stripSide(insets) == null ? RAIL_WIDTH : 0;
  const right = insets.right + edgeRail + 12;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View style={styles.bottom} pointerEvents="box-none">
        <KeyboardStickyView offset={{ opened: -8 }} pointerEvents="box-none">
          <View style={[styles.row, { paddingRight: right }]} pointerEvents="box-none">
            <Pressable
              onPress={() => KeyboardController.dismiss()}
              accessibilityRole="button"
              accessibilityLabel="Hide keyboard"
              hitSlop={8}
              style={({ pressed }) => [
                styles.pill,
                {
                  backgroundColor: colors.surfaceContainerLowest,
                  borderColor: colors.outlineVariant,
                  shadowColor: colors.onSurface,
                },
                pressed && styles.pressed,
              ]}
            >
              <MaterialCommunityIcons name="keyboard-close-outline" size={24} color={colors.secondary} />
            </Pressable>
          </View>
        </KeyboardStickyView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bottom: { flex: 1, justifyContent: "flex-end" },
  row: { flexDirection: "row", justifyContent: "flex-end" },
  pill: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    alignItems: "center",
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: "center",
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  pressed: { opacity: 0.6 },
});
