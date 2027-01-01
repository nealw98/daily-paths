import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { fonts, layout } from "../constants/theme";
import { useTheme } from "../hooks/useTheme";
import { useTypography } from "../hooks/useTypography";

export interface ReadMoreCardProps {
  /** Opens another daily reading in the app, not a page on dailypaths.org. */
  inApp: boolean;
  title: string;
  /** Leave out to show the card as a picture that opens nothing (What's New). */
  onPress?: () => void;
}

/** The one page or reading chosen to follow a reading. */
export function ReadMoreCard({ inApp, title, onPress }: ReadMoreCardProps) {
  const { colors } = useTheme();
  const { typography } = useTypography();
  const heading = inApp ? "Related reading" : "Read more on dailypaths.org";

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessible
      accessibilityRole={!onPress ? undefined : inApp ? "button" : "link"}
      accessibilityLabel={`${heading}. ${title}`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surfaceContainerHigh },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text style={[styles.heading, { color: colors.onSurface }]}>{heading}</Text>
      <Text
        style={[
          styles.title,
          {
            fontSize: typography.body.fontSize,
            lineHeight: typography.body.lineHeight,
            color: colors.onSurface,
          },
        ]}
      >
        {title}
      </Text>
      <View style={[styles.button, { backgroundColor: colors.secondary }]}>
        <Text
          style={[
            styles.buttonLabel,
            {
              fontSize: typography.bodySmall.fontSize,
              lineHeight: typography.bodySmall.lineHeight,
              color: colors.surface,
            },
          ]}
        >
          {inApp ? "Read" : "Visit"}
        </Text>
        <MaterialIcons name={inApp ? "chevron-right" : "north-east"} size={16} color={colors.surface} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, borderRadius: layout.borderRadius },
  heading: { fontFamily: fonts.cormorantGaramondSemiBold, fontSize: 24, lineHeight: 30 },
  title: { marginTop: 8, fontFamily: fonts.bodyFamilySemiBold },
  button: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    minHeight: 44,
    marginTop: 14,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 999,
  },
  buttonLabel: { fontFamily: fonts.bodyFamilySemiBold },
});
