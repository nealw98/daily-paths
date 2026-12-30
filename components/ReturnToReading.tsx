import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { fonts } from "../constants/theme";
import { useReadingDate } from "../contexts/ReadingDateContext";
import { useTheme } from "../hooks/useTheme";
import { useTypography } from "../hooks/useTypography";

/**
 * "Back to July 6": shown on a reading opened from another reading's link, and
 * nowhere else. Choosing any day another way clears it.
 */
export function ReturnToReading() {
  const { returnDate, returnToReading } = useReadingDate();
  const { colors } = useTheme();
  const { typography } = useTypography();
  if (!returnDate) return null;

  const label = `Back to ${returnDate.toLocaleDateString("en-US", { month: "long", day: "numeric" })}`;
  return (
    <Pressable
      onPress={returnToReading}
      accessibilityRole="button"
      accessibilityLabel={`${label}'s reading`}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      <Ionicons name="arrow-back" size={18} color={colors.secondary} />
      <Text
        style={{
          fontFamily: fonts.bodyFamily,
          fontSize: typography.bodySmall.fontSize,
          lineHeight: typography.bodySmall.lineHeight,
          color: colors.secondary,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    minHeight: 44,
  },
});
