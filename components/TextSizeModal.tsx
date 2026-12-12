import React from "react";
import { View, Text, StyleSheet, Modal, TouchableOpacity, Pressable, ScrollView, Animated } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { fonts } from "../constants/theme";
import { useTheme } from "../hooks/useTheme";
import { useTypography } from "../hooks/useTypography";
import { useSettings, TextSize } from "../hooks/useSettings";
import { useAnalytics } from "../utils/analytics";
import { MODAL_ORIENTATIONS } from "../constants/modal";

/** Default theme options (visible to all users) */
const DEFAULT_THEME_OPTIONS: { id: string; displayName: string; icon?: string }[] = [
  { id: "ocean-light", displayName: "Light", icon: "sunny" },
  { id: "ocean-dark", displayName: "Dark", icon: "moon" },
  { id: "system", displayName: "System", icon: "phone-portrait-outline" },
];

/** Extended color themes (hidden behind long-press) */
const EXTENDED_THEME_OPTIONS: { id: string; displayName: string }[] = [
  { id: "deep-sea", displayName: "Deep\nSea" },
  { id: "burgundy-rose", displayName: "Rose\nGarden" },
  { id: "twilight-fire", displayName: "Desert\nTwilight" },
  { id: "soft-mauve", displayName: "Plum" },
  { id: "champagne", displayName: "Coffee\nBreak" },
  { id: "peach-blossom", displayName: "Peach\nBlossom" },
  { id: "morning-light", displayName: "Morning\nLight" },
];

/** IDs of dark themes for analytics */
const DARK_THEME_IDS = new Set(["ocean-dark", "deep-sea", "champagne"]);

const textSizeStops: TextSize[] = [
  "extraSmall",
  "small",
  "medium",
  "large",
  "extraLarge",
];

interface TextSizeModalProps {
  visible: boolean;
  onClose: () => void;
}

export const TextSizeModal: React.FC<TextSizeModalProps> = ({
  visible,
  onClose,
}) => {
  const { colors } = useTheme();
  const { typography } = useTypography();
  const { settings, setTextSize, setThemeId, setColorScheme } = useSettings();
  const { updateThemeMode } = useAnalytics();

  // Dynamic sizes — scale from bodyLargeFontSize so baseline at "medium"
  // matches the prior static values (28/24 title/section, 16 body/button,
  // 15 slider, 14 theme).
  const titleFontSize = Math.round(typography.bodyLargeFontSize * (28 / 19));
  const sectionLabelFontSize = Math.round(typography.bodyLargeFontSize * (24 / 19));
  const bodyFontSize = Math.round(typography.bodyLargeFontSize * (16 / 19));
  const bodyLineHeight = Math.round(bodyFontSize * (22 / 16));
  const sliderLabelFontSize = typography.bodySmallFontSize;
  const themeOptionFontSize = Math.round(typography.bodyLargeFontSize * (14 / 19));
  const slideAnim = React.useRef(new Animated.Value(0)).current;
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [showExtended, setShowExtended] = React.useState(false);

  // When extended shows, scroll to top so "Theme" stays visible for tap-to-hide
  React.useEffect(() => {
    if (showExtended) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [showExtended]);

  const handleThemeChange = (optionId: string) => {
    if (optionId === "system") {
      setColorScheme("system");
      updateThemeMode("system");
    } else {
      setThemeId(optionId);
      updateThemeMode(DARK_THEME_IDS.has(optionId) ? "dark" : "light");
    }
  };

  React.useEffect(() => {
    if (visible) {
      Animated.spring(slideAnim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 50,
        friction: 8,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [visible]);

  // Reset extended menu when modal closes
  React.useEffect(() => {
    if (!visible) {
      setShowExtended(false);
    }
  }, [visible]);

  const translateY = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [600, 0],
  });

  const handleTextSizePress = async (size: TextSize) => {
    if (settings.textSize === size) return;
    await setTextSize(size);
  };

  const handleDecrementTextSize = async () => {
    const currentIndex = textSizeStops.indexOf(settings.textSize);
    if (currentIndex > 0) {
      await setTextSize(textSizeStops[currentIndex - 1]);
    }
  };

  const handleIncrementTextSize = async () => {
    const currentIndex = textSizeStops.indexOf(settings.textSize);
    if (currentIndex < textSizeStops.length - 1) {
      await setTextSize(textSizeStops[currentIndex + 1]);
    }
  };

  const shouldShowExtended = showExtended;

  return (
    <Modal supportedOrientations={MODAL_ORIENTATIONS}
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={[styles.backdrop, { backgroundColor: colors.backdrop }]}
        activeOpacity={1}
        onPress={onClose}
      >
        <Animated.View
          style={[
            styles.modalContainer,
            { transform: [{ translateY }], backgroundColor: colors.pearl },
          ]}
          onStartShouldSetResponder={() => true}
        >
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <Text style={[styles.title, { fontSize: titleFontSize, color: colors.deepTeal }]}>Appearance</Text>
            <TouchableOpacity onPress={onClose} style={styles.doneButton}>
              <Text style={[styles.doneButtonText, { fontSize: bodyFontSize, color: colors.deepTeal }]}>Done</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            {/* Text Size first, then theme: the same order as Settings (SPEC §12). */}
            <Text style={[styles.sectionLabel, { fontSize: sectionLabelFontSize, color: colors.deepTeal }]}>Text Size</Text>
            <Text style={[styles.subtitle, { fontSize: bodyFontSize, lineHeight: bodyLineHeight, color: colors.ocean }]}>
              Adjust how large reading, prayer and journal text appears.
            </Text>

            <View style={styles.sliderRow}>
              <TouchableOpacity
                style={styles.sliderEdgeTouch}
                onPress={handleDecrementTextSize}
                disabled={settings.textSize === textSizeStops[0]}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.sliderEdgeLabel,
                    { fontSize: sliderLabelFontSize, color: colors.deepTeal },
                    settings.textSize === textSizeStops[0] && styles.sliderEdgeLabelDisabled,
                  ]}
                >
                  Smaller
                </Text>
              </TouchableOpacity>
              <View style={styles.sliderTrack}>
                {textSizeStops.map((size, index) => {
                  const selectedIndex = textSizeStops.indexOf(settings.textSize);
                  const isActive = index <= selectedIndex;
                  const isSelected = size === settings.textSize;
                  return (
                    <TouchableOpacity
                      key={size}
                      style={styles.sliderStopTouch}
                      activeOpacity={0.8}
                      onPress={() => handleTextSizePress(size)}
                    >
                      <View
                        style={[
                          styles.sliderStop,
                          { borderColor: colors.border, backgroundColor: colors.pearl },
                          isActive && { borderColor: colors.seafoam, backgroundColor: colors.seafoam },
                          isSelected && { borderColor: colors.deepTeal, backgroundColor: colors.deepTeal },
                        ]}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TouchableOpacity
                style={styles.sliderEdgeTouch}
                onPress={handleIncrementTextSize}
                disabled={settings.textSize === textSizeStops[textSizeStops.length - 1]}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.sliderEdgeLabel,
                    { fontSize: sliderLabelFontSize, color: colors.deepTeal },
                    settings.textSize === textSizeStops[textSizeStops.length - 1] &&
                      styles.sliderEdgeLabelDisabled,
                  ]}
                >
                  Larger
                </Text>
              </TouchableOpacity>
            </View>
            {/* Theme section — long-press to reveal extended themes, press to hide.
                The 40pt gap above is the Pressable's margin, not the label's:
                inside the Pressable it made the heading's tap area (plus its
                hitSlop) reach up over the text size row and swallow taps on
                the dots and "Larger". */}
            <Pressable
              hitSlop={12}
              onPress={() => setShowExtended(false)}
              onLongPress={() => setShowExtended(true)}
              delayLongPress={500}
              style={({ pressed }) => [styles.sectionLabelSpacing, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Text style={[styles.sectionLabel, { fontSize: sectionLabelFontSize, color: colors.deepTeal }]}>Theme</Text>
            </Pressable>

            {/* Default theme options (always visible) */}
            <View style={styles.themeOptions}>
              {DEFAULT_THEME_OPTIONS.map((option) => {
                const isSelected =
                  option.id === "system"
                    ? settings.colorScheme === "system"
                    : settings.themeId === option.id && settings.colorScheme !== "system";
                return (
                  <TouchableOpacity
                    key={option.id}
                    style={[
                      styles.themeOption,
                      { borderColor: colors.border },
                      isSelected && [styles.themeOptionSelected, { backgroundColor: colors.deepTeal, borderColor: colors.deepTeal }],
                    ]}
                    onPress={() => handleThemeChange(option.id)}
                    activeOpacity={0.8}
                  >
                    {option.icon && (
                      <Ionicons
                        name={option.icon as any}
                        size={20}
                        color={isSelected ? colors.textOnAccent : colors.deepTeal}
                      />
                    )}
                    <Text
                      style={[
                        styles.themeOptionText,
                        { fontSize: themeOptionFontSize, color: colors.deepTeal },
                        isSelected && [styles.themeOptionTextSelected, { color: colors.textOnAccent }],
                      ]}
                      numberOfLines={2}
                    >
                      {option.displayName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Extended color themes (hidden until long-press on "Theme"); tap Theme or Colors to hide */}
            {shouldShowExtended && (
              <>
                <Pressable
                  hitSlop={12}
                  onPress={() => setShowExtended(false)}
                  style={({ pressed }) => [{ marginTop: -36, opacity: pressed ? 0.7 : 1 }]}
                >
                  <Text style={[styles.sectionLabel, { fontSize: sectionLabelFontSize, color: colors.deepTeal }]}>Colors</Text>
                </Pressable>
                <View style={styles.themeOptions}>
                  {EXTENDED_THEME_OPTIONS.map((option) => {
                    const isSelected =
                      settings.themeId === option.id && settings.colorScheme !== "system";
                    return (
                      <TouchableOpacity
                        key={option.id}
                        style={[
                          styles.themeOption,
                          { borderColor: colors.border },
                          isSelected && [styles.themeOptionSelected, { backgroundColor: colors.deepTeal, borderColor: colors.deepTeal }],
                        ]}
                        onPress={() => handleThemeChange(option.id)}
                        activeOpacity={0.8}
                      >
                        <Text
                          style={[
                            styles.themeOptionText,
                            { fontSize: themeOptionFontSize, color: colors.deepTeal },
                            isSelected && [styles.themeOptionTextSelected, { color: colors.textOnAccent }],
                          ]}
                          numberOfLines={2}
                        >
                          {option.displayName}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

          </ScrollView>
        </Animated.View>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalContainer: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "70%",
    paddingBottom: 40,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  title: {
    // fontSize applied inline (titleFontSize).
    fontFamily: fonts.headerFamilyItalic,
  },
  doneButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "transparent",
  },
  doneButtonText: {
    // fontSize applied inline (bodyFontSize).
    fontFamily: fonts.bodyFamilyRegular,
  },
  content: {
    padding: 20,
    paddingBottom: 60,
  },
  subtitle: {
    // fontSize/lineHeight applied inline (bodyFontSize / bodyLineHeight).
    fontFamily: fonts.bodyFamilyRegular,
    marginBottom: 24,
  },
  sliderRow: {
    flexDirection: "row",
    alignItems: "center",
    // The row is as tall as its 44pt tap targets; the negative margins keep
    // the dots where they sat when the row was only as tall as its labels.
    marginTop: -4,
    marginBottom: -12,
  },
  sliderEdgeTouch: {
    minHeight: 44,
    justifyContent: "center",
  },
  sliderEdgeLabel: {
    // fontSize applied inline (sliderLabelFontSize).
    fontFamily: fonts.bodyFamilyRegular,
    fontWeight: "600",
  },
  sliderEdgeLabelDisabled: {
    opacity: 0.3,
  },
  sliderTrack: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 4,
  },
  sliderStopTouch: {
    flex: 1,
    // A 44pt-tall tap target around the 10pt dot.
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  sliderStop: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
  },
  sliderStopActive: {
  },
  sliderStopSelected: {
    transform: [{ scale: 1.1 }],
  },
  sectionLabel: {
    // fontSize applied inline (sectionLabelFontSize).
    fontFamily: fonts.headerFamilyItalic,
    marginBottom: 12,
  },
  sectionLabelSpacing: {
    marginTop: 40,
  },
  themeOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 48,
  },
  themeOption: {
    minWidth: 90,
    flex: 1,
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "transparent",
    borderWidth: 2,
    gap: 4,
    minHeight: 70,
  },
  themeOptionSelected: {
  },
  themeOptionText: {
    // fontSize applied inline (themeOptionFontSize).
    fontFamily: fonts.bodyFamilyRegular,
    fontWeight: "600",
    textAlign: "center",
  },
  themeOptionTextSelected: {
    // color from colors.textOnAccent applied inline
  },
});
