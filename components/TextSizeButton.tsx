import React, { useState } from "react";
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";
import { fonts } from "../constants/theme";
import { useTheme } from "../hooks/useTheme";
import { TextSizeModal } from "./TextSizeModal";

/**
 * The "aA" button on reading screens (SPEC §12): the phone Reading, the wide
 * Reading and the Prayers page. It opens the Text Size / theme sheet, which
 * changes the one app-wide setting, so the text behind it resizes live.
 *
 * - `page` (default): an outlined circle on the page background.
 * - `teal`: white on the phone's teal header.
 * `style` replaces the shape (PrayersWide uses its square icon buttons).
 */
export function TextSizeButton({
  variant = "page",
  style,
}: {
  variant?: "page" | "teal";
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const teal = variant === "teal";

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Text size"
        hitSlop={6}
        style={({ pressed }) => [
          styles.circle,
          teal
            ? { borderColor: "rgba(255,255,255,0.45)" }
            : { borderColor: colors.outlineVariant, backgroundColor: colors.surfaceContainerLowest },
          style,
          pressed && styles.pressed,
        ]}
      >
        <Text
          allowFontScaling={false}
          style={[styles.label, { color: teal ? "rgba(255,255,255,0.9)" : colors.primaryContainer }]}
        >
          aA
        </Text>
      </Pressable>
      <TextSizeModal visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontFamily: fonts.bodyFamilyMedium, fontSize: 15, letterSpacing: 0 },
  pressed: { opacity: 0.6 },
});
