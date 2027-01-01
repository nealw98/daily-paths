import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { fonts, layout } from "../constants/theme";
import { useTheme } from "../hooks/useTheme";
import { useTypography } from "../hooks/useTypography";
import type { LinkKind } from "../utils/readingLinks";

/** How the card names each kind of page, and what its button says. */
const KINDS: Record<LinkKind | "general", { label?: string; action: string }> = {
  article: { label: "Article", action: "Read the article" },
  guide: { label: "Guide", action: "Read the guide" },
  step: { label: "Step essay", action: "Read the essay" },
  reading: { label: "Another daily reading", action: "Open this reading" },
  general: { action: "Visit dailypaths.org" },
};

export interface GoDeeperCardProps {
  kind: LinkKind | "general";
  title: string;
  /** Leave out to show the card as a picture that opens nothing (What's New). */
  onPress?: () => void;
}

/** "Go deeper": the one page or reading chosen to follow a reading. */
export function GoDeeperCard({ kind, title, onPress }: GoDeeperCardProps) {
  const { colors } = useTheme();
  const { typography } = useTypography();
  const { label, action } = KINDS[kind];
  const inApp = kind === "reading";
  const note = inApp ? "Stays in the app" : "Opens our website, dailypaths.org";

  const intro = kind === "general" ? "More from Daily Paths" : "Chosen to go with this reading";

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessible
      accessibilityRole={!onPress ? undefined : inApp ? "button" : "link"}
      accessibilityLabel={`Go deeper. ${intro}. ${label ? `${label}: ` : ""}${title}. ${note}`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surfaceContainerHigh },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text style={[styles.heading, { color: colors.onSurface }]}>Go deeper</Text>
      <Text
        style={[
          styles.intro,
          {
            fontSize: typography.bodySmall.fontSize,
            lineHeight: typography.bodySmall.lineHeight,
            color: colors.onSurfaceVariant,
          },
        ]}
      >
        {intro}
      </Text>
      {label && (
        <Text
          style={[
            styles.kind,
            {
              fontSize: typography.label.fontSize,
              lineHeight: typography.label.lineHeight,
              color: colors.secondary,
            },
          ]}
        >
          {label}
        </Text>
      )}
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
          {action}
        </Text>
        <MaterialIcons name={inApp ? "chevron-right" : "north-east"} size={16} color={colors.surface} />
      </View>
      <Text
        style={{
          fontFamily: fonts.bodyFamily,
          fontSize: typography.label.fontSize,
          lineHeight: typography.label.lineHeight,
          color: colors.onSurfaceVariant,
        }}
      >
        {note}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, borderRadius: layout.borderRadius },
  heading: {
    fontFamily: fonts.cormorantGaramondSemiBold,
    fontSize: 28,
    lineHeight: 34,
  },
  intro: { marginBottom: 14, fontFamily: fonts.bodyFamily },
  kind: { marginBottom: 2, fontFamily: fonts.bodyFamilyBold, letterSpacing: 1.2, textTransform: "uppercase" },
  title: { fontFamily: fonts.bodyFamilySemiBold },
  button: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    minHeight: 44,
    marginTop: 14,
    marginBottom: 8,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
  },
  buttonLabel: { fontFamily: fonts.bodyFamilySemiBold },
});
