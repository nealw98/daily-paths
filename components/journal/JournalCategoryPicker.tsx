import React, { useEffect, useRef, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Modal, Animated, Easing } from "react-native";
import { useTheme } from "../../hooks/useTheme";
import { useTypography } from "../../hooks/useTypography";
import { fonts, typography as staticTypography } from "../../constants/theme";
import {
  JOURNAL_CATEGORIES,
  type EntryType,
} from "../../constants/journalCategories";
import { Ionicons } from "@expo/vector-icons";
import { SanctuaryCard } from "../ui/Sanctuary";
import { MODAL_ORIENTATIONS } from "../../constants/modal";

const CATEGORY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  journal: "document-text-outline",
  gratitude: "leaf-outline",
  spot_check: "pulse-outline",
  nightly_review: "moon-outline",
};

interface JournalCategoryPickerProps {
  visible: boolean;
  onSelect: (entryType: EntryType) => void;
  onClose: () => void;
  /**
   * Slide up inside the parent view instead of over the whole window: the
   * wide Today's Notebook pane (SPEC §11), so the sheet stays in the right
   * pane. The parent must be the full area the sheet should cover.
   */
  inline?: boolean;
}

export const JournalCategoryPicker: React.FC<JournalCategoryPickerProps> = ({
  visible,
  onSelect,
  onClose,
  inline = false,
}) => {
  const { colors } = useTheme();
  // Inline: stay mounted through the slide-down, then unmount.
  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const [sheetHeight, setSheetHeight] = useState(600);
  useEffect(() => {
    if (!inline) return;
    if (visible) setMounted(true);
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? 280 : 220,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
  }, [visible, inline, progress]);
  const { typography } = useTypography();

  // Sizing for every text element in this sheet — scales with the global
  // text-size setting instead of being locked to 24/16/12 (the prior
  // static values, preserved as the baseline at the "medium" tier).
  const titleFontSize = Math.round(typography.bodyLargeFontSize * (24 / 19));
  const titleLineHeight = Math.round(titleFontSize * (30 / 24));
  const cardNameFontSize = Math.round(typography.bodyLargeFontSize * (16 / 19));
  const cardNameLineHeight = Math.round(cardNameFontSize * (21 / 16));

  const sheet = (
        <View
          style={[styles.sheet, { backgroundColor: colors.surface }]}
          onStartShouldSetResponder={() => true}
        >
          {/* Handle bar */}
          <View style={styles.handleBar}>
            <View
              style={[styles.handle, { backgroundColor: colors.outlineVariant }]}
            />
          </View>

          <Text
            style={[
              styles.title,
              {
                fontSize: titleFontSize,
                lineHeight: titleLineHeight,
                color: colors.primary,
              },
            ]}
          >
            What would you like to add?
          </Text>

          {/* Vertical list */}
          <View style={styles.list}>
            {JOURNAL_CATEGORIES.map((category) => (
              <TouchableOpacity
                key={category.id}
                onPress={() => onSelect(category.id)}
                activeOpacity={0.6}
              >
                <SanctuaryCard
                  tone="lowest"
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.surfaceContainerLowest,
                    },
                    {
                      shadowColor: "#191C1C",
                      shadowOpacity: 0.08,
                      shadowRadius: 12,
                      shadowOffset: { width: 0, height: 3 },
                    },
                  ]}
                  contentStyle={styles.cardContent}
                >
                  <View style={styles.iconWrapper}>
                    <Ionicons name={CATEGORY_ICONS[category.id] || "document-text-outline"} size={24} color={category.color} />
                  </View>
                  <View style={styles.cardText}>
                    <Text
                      style={[
                        styles.cardName,
                        {
                          fontSize: cardNameFontSize,
                          lineHeight: cardNameLineHeight,
                          color: colors.onSurface,
                        },
                      ]}
                    >
                      {category.label}
                    </Text>
                    <Text
                      style={[
                        styles.cardDesc,
                        {
                          fontSize: typography.captionFontSize,
                          lineHeight: typography.captionLineHeight,
                          color: colors.onSurfaceVariant,
                        },
                      ]}
                    >
                      {category.description}
                    </Text>
                  </View>
                </SanctuaryCard>
              </TouchableOpacity>
            ))}
          </View>
        </View>
  );

  if (inline) {
    if (!mounted) return null;
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents={visible ? "auto" : "none"}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.backdrop, opacity: progress }]}>
          <TouchableOpacity style={styles.flex} activeOpacity={1} onPress={onClose} accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View
          onLayout={(e) => setSheetHeight(e.nativeEvent.layout.height)}
          style={[
            styles.inlineSheet,
            {
              transform: [
                { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [sheetHeight, 0] }) },
              ],
            },
          ]}
        >
          {sheet}
        </Animated.View>
      </View>
    );
  }

  return (
    <Modal supportedOrientations={MODAL_ORIENTATIONS}
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={[styles.backdrop, { backgroundColor: colors.backdrop }]}
        activeOpacity={1}
        onPress={onClose}
      >
        {sheet}
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  inlineSheet: { position: "absolute", left: 0, right: 0, bottom: 0 },
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingBottom: 34,
  },
  handleBar: {
    alignItems: "center",
    paddingVertical: 10,
    marginBottom: 8,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  title: {
    // fontSize/lineHeight set dynamically at call site (titleFontSize).
    fontFamily: fonts.cormorantGaramondSemiBold,
    textAlign: "center",
    marginBottom: 18,
  },
  list: {
    gap: 10,
  },
  card: {
    borderRadius: 14,
  },
  cardContent: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  iconWrapper: {
    marginRight: 14,
  },
  cardText: {
    flex: 1,
  },
  cardName: {
    // fontSize/lineHeight set dynamically at call site (cardNameFontSize).
    fontFamily: fonts.bodyFamilyMedium,
    letterSpacing: 0,
    marginBottom: 2,
  },
  cardDesc: {
    // fontSize/lineHeight set dynamically at call site via typography.caption.
    fontFamily: staticTypography.caption.fontFamily,
    letterSpacing: staticTypography.caption.letterSpacing,
  },
});
