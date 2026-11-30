// Expand: from a wide Today pane to the full screen (Sober Dailies pattern).
// A round button matching the Reading's heart and share buttons. On the
// full-screen route an Expand opened, it turns into Collapse in the same
// spot and is that screen's way back. Renders nothing with nothing to do.
import React from "react";
import { Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import { useTheme } from "../../hooks/useTheme";
import { usePane, useExpandedRoute } from "./PaneContext";

export function PaneExpandButton({ onPress, onCollapse }: { onPress?: () => void; onCollapse?: () => void }) {
  const { colors } = useTheme();
  const router = useRouter();
  const pane = usePane();
  const expandedRoute = useExpandedRoute();
  // Collapse: on a route Expand opened, or the Reading expanded over Today's list.
  const collapse = expandedRoute || !!pane?.expanded;
  const back = () => (router.canGoBack() ? router.back() : router.navigate("/home"));
  const action = expandedRoute ? (onCollapse ?? back) : (onPress ?? pane?.expand);
  if (!action) return null;
  return (
    <Pressable
      onPress={action}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={collapse ? "Collapse" : "Expand to full screen"}
      style={({ pressed }) => [
        styles.button,
        { borderColor: colors.outlineVariant, backgroundColor: colors.surfaceContainerLowest },
        pressed && styles.pressed,
      ]}
    >
      <MaterialIcons name={collapse ? "close-fullscreen" : "open-in-full"} size={16} color={colors.primaryContainer} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.7 },
});
