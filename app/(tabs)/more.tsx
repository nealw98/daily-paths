import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Platform,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Keyboard,
  Alert,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import Constants from "expo-constants";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "../../hooks/useTheme";
import { useTypography } from "../../hooks/useTypography";
import { useSettings, type TextSize } from "../../hooks/useSettings";
import { useAppFeedback } from "../../hooks/useAppFeedback";
import { useAnalytics } from "../../utils/analytics";
import { shareApp, openAppStoreForRating } from "../../utils/rateShareTracking";
import { qaLog } from "../../utils/qaLog";
import { fonts, typography, shadows, wideType } from "../../constants/theme";
import { SITE_LINKS } from "../../constants/siteLinks";
import { pct, SETTINGS_COLUMN_FRACTION } from "../../constants/wideLayout";
import { useWideLayout } from "../../hooks/useLayoutMode";
import { TealHeader } from "../../components/shared/TealHeader";
import { PageTitle } from "../../components/ui/PageTitle";
import { useTabsInRail } from "../../components/layout/SideInsetGuard";
import { useSubscription } from "../../hooks/useSubscription";
import { RateAppModal } from "../../components/RateAppModal";
import { JournalLockSettings } from "../../components/JournalLockSettings";
import { MODAL_ORIENTATIONS } from "../../constants/modal";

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

export default function MoreTab() {
  const { colors } = useTheme();
  const { typography: dynamicTypography } = useTypography();
  const insets = useSafeAreaInsets();
  // Wide layout (iPad, open Duo): one centered column with the same
  // sections, under a plain title (rail tabs have no header bar).
  const wide = useWideLayout();
  // Tabs on the side: no teal header, so the screen shows its own title.
  const tabsInRail = useTabsInRail();
  const { settings, setThemeId, setColorScheme, setTextSize } =
    useSettings();

  const sectionTitleType = useMemo(() => {
    // 30pt at medium tier; scales with the user's text-size setting.
    const fontSize = Math.round(dynamicTypography.bodyLargeFontSize * (30 / 19));
    return {
      fontFamily: fonts.cormorantGaramondSemiBold,
      fontSize,
      lineHeight: Math.round(fontSize * 1.1),
      letterSpacing: -0.3,
    };
  }, [dynamicTypography.bodyLargeFontSize]);

  // Dynamic sizes for card-level labels, subscription rows, daily-notification
  // rows, and the A/A slider endpoints. Scaled from bodyLargeFontSize so
  // the baseline at the "medium" tier matches the prior static values.
  const cardLabelFontSize = Math.round(dynamicTypography.bodyLargeFontSize * (16 / 19));
  const cardLabelLineHeight = Math.round(cardLabelFontSize * (22 / 16));
  const rowTitleFontSize = Math.round(dynamicTypography.bodyLargeFontSize * (16 / 19));
  const rowDescriptionFontSize = Math.round(dynamicTypography.bodyLargeFontSize * (14 / 19));
  const rowDescriptionLineHeight = Math.round(rowDescriptionFontSize * (18 / 14));
  const timePickerBtnFontSize = Math.round(dynamicTypography.bodyLargeFontSize * (14 / 19));
  // "Smaller" / "Larger" at the ends of the Text Size dots, the same as
  // the aA sheet (TextSizeModal).
  const sliderLabelFontSize = dynamicTypography.bodySmallFontSize;
  const textSizeSteps: TextSize[] = ["extraSmall", "small", "medium", "large", "extraLarge"];
  const atSmallest = settings.textSize === textSizeSteps[0];
  const atLargest = settings.textSize === textSizeSteps[textSizeSteps.length - 1];
  const supportActionFontSize = Math.round(dynamicTypography.bodyLargeFontSize * (16 / 19));
  const supportActionLineHeight = Math.round(supportActionFontSize * (20 / 16));
  const { submitting: submittingFeedback, submitFeedback } = useAppFeedback();
  const { status, hasLifetimeAccess } = useSubscription();
  const { updateThemeMode } = useAnalytics();
  const router = useRouter();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showRateModal, setShowRateModal] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackContact, setFeedbackContact] = useState("");
  const [isSharing, setIsSharing] = useState(false);

  useFocusEffect(
    React.useCallback(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, []),
  );

  // Collapse premium themes when entitlement lapses and reset protected theme choices.
  useEffect(() => {
    const hasPaidEntitlement = hasLifetimeAccess || status.isSubscribed;
    if (!hasPaidEntitlement && EXTENDED_THEME_OPTIONS.some((t) => t.id === settings.themeId)) {
      setThemeId("ocean-light");
      updateThemeMode("light");
    }
  }, [hasLifetimeAccess, status.isSubscribed, settings.themeId]);

  const expoConfig: any = Constants.expoConfig ?? {};
  const appVersion =
    expoConfig.version ?? Constants.nativeAppVersion ?? "dev";
  const iosBuildNumber =
    expoConfig.ios?.buildNumber ?? Constants.nativeBuildVersion ?? "dev";

  const hasPaidEntitlement = hasLifetimeAccess || status.isSubscribed;

  const handleThemeChange = (optionId: string) => {
    if (optionId === "system") {
      setColorScheme("system");
      updateThemeMode("system");
    } else {
      setThemeId(optionId);
      updateThemeMode(DARK_THEME_IDS.has(optionId) ? "dark" : "light");
    }
  };

  const handleRateApp = async () => {
    qaLog("rate", "Rate App button pressed - opening App Store directly");
    await openAppStoreForRating();
  };

  const handleShareApp = async () => {
    setIsSharing(true);
    try {
      await shareApp();
    } catch (error) {
      Alert.alert(
        "Unable to Share",
        "There was a problem sharing the app. Please try again later.",
        [{ text: "OK" }]
      );
    } finally {
      setIsSharing(false);
    }
  };

  const handleSubmitFeedback = async () => {
    if (!feedbackText.trim()) return;

    const email = feedbackContact.trim();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!emailValid) {
      Alert.alert(
        "Email required",
        "Please enter a valid email address so we can follow up if needed.",
        [{ text: "OK" }]
      );
      return;
    }

    const success = await submitFeedback(
      feedbackText.trim(),
      email
    );

    if (success) {
      Alert.alert(
        "Thank you!",
        "Your feedback has been submitted. We appreciate you helping us improve Daily Paths.",
        [{ text: "OK" }]
      );
      setShowFeedbackModal(false);
      setFeedbackText("");
      setFeedbackContact("");
    } else {
      Alert.alert(
        "Unable to Submit",
        "There was a problem submitting your feedback. Please try again later.",
        [{ text: "OK" }]
      );
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.surface }]}
      edges={[]}
    >
      {wide ? null : <TealHeader />}
      {tabsInRail && !wide ? <PageTitle title="Settings" size="lg" /> : null}

      <ScrollView
        ref={scrollRef}
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          wide && [styles.wideColumn, { paddingTop: insets.top + 14 }],
        ]}
        showsVerticalScrollIndicator={false}
      >
        {wide ? (
          <Text style={[wideType.screenTitle, { color: colors.onSurface }]}>Settings</Text>
        ) : null}
        {/* ── Appearance ────────────────────────────────── */}
        <Text allowFontScaling={false} style={[styles.sectionLabel, styles.firstSectionLabel, sectionTitleType, { color: colors.onSurface }]}>Appearance</Text>
        <View style={[styles.card, { backgroundColor: colors.surfaceContainerLowest }]}>
          {/* Text Size */}
          <Text
            style={[
              styles.cardLabel,
              {
                fontSize: cardLabelFontSize,
                lineHeight: cardLabelLineHeight,
                color: colors.deepTeal,
              },
            ]}
          >
            Text Size
          </Text>
          <View style={styles.sliderRow}>
            <TouchableOpacity
              onPress={() => {
                const sizes: TextSize[] = ["extraSmall", "small", "medium", "large", "extraLarge"];
                const idx = sizes.indexOf(settings.textSize);
                if (idx > 0) setTextSize(sizes[idx - 1]);
              }}
              disabled={atSmallest}
              hitSlop={{ left: 8, right: 8 }}
              style={styles.sliderEdgeTouch}
            >
              <Text
                style={[
                  styles.sliderEdgeLabel,
                  { color: colors.deepTeal, fontSize: sliderLabelFontSize },
                  atSmallest && styles.sliderEdgeLabelDisabled,
                ]}
              >
                Smaller
              </Text>
            </TouchableOpacity>
            <View style={styles.sliderTrack}>
              {(["extraSmall", "small", "medium", "large", "extraLarge"] as TextSize[]).map((size) => {
                const isSelected = settings.textSize === size;
                return (
                  <TouchableOpacity
                    key={size}
                    style={styles.sliderStopTouch}
                    onPress={() => setTextSize(size)}
                    activeOpacity={0.7}
                  >
                    <View
                      style={[
                        styles.sliderStop,
                        {
                          borderColor: isSelected ? colors.deepTeal : colors.border,
                          backgroundColor: isSelected ? colors.deepTeal : "transparent",
                        },
                      ]}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
            <TouchableOpacity
              onPress={() => {
                const sizes: TextSize[] = ["extraSmall", "small", "medium", "large", "extraLarge"];
                const idx = sizes.indexOf(settings.textSize);
                if (idx < sizes.length - 1) setTextSize(sizes[idx + 1]);
              }}
              disabled={atLargest}
              hitSlop={{ left: 8, right: 8 }}
              style={styles.sliderEdgeTouch}
            >
              <Text
                style={[
                  styles.sliderEdgeLabel,
                  { color: colors.deepTeal, fontSize: sliderLabelFontSize },
                  atLargest && styles.sliderEdgeLabelDisabled,
                ]}
              >
                Larger
              </Text>
            </TouchableOpacity>
          </View>

          {/* Themes */}
          <Text
            style={[
              styles.cardLabel,
              {
                fontSize: cardLabelFontSize,
                lineHeight: cardLabelLineHeight,
                color: colors.deepTeal,
                marginTop: 16,
              },
            ]}
          >
            Themes
          </Text>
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
                    isSelected && { backgroundColor: colors.deepTeal, borderColor: colors.deepTeal },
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
                      { color: colors.deepTeal },
                      isSelected && { color: colors.textOnAccent },
                    ]}
                    numberOfLines={2}
                  >
                    {option.displayName}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

        </View>

        {/* ── Privacy: the journal lock (SPEC §13) ─────── */}
        <Text allowFontScaling={false} style={[styles.sectionLabel, sectionTitleType, { color: colors.onSurface }]}>Privacy</Text>
        <JournalLockSettings cardStyle={styles.card} />

        {/* ── 3. Support & Share ─────────────────────────── */}
        <Text allowFontScaling={false} style={[styles.sectionLabel, sectionTitleType, { color: colors.onSurface }]}>Your Data</Text>
        <View style={[styles.card, { backgroundColor: colors.surfaceContainerLowest }]}>
          <View style={styles.supportActions}>
            <TouchableOpacity
              style={[styles.supportAction, { borderColor: colors.ghostBorder, backgroundColor: colors.surfaceContainerLowest }]}
              onPress={() => router.push("/backup")}
              activeOpacity={0.8}
            >
              <View style={styles.supportActionLeft}>
                <Ionicons name="cloud-upload-outline" size={18} color={colors.deepTeal} />
                <Text style={[styles.supportActionText, { fontSize: supportActionFontSize, lineHeight: supportActionLineHeight, color: colors.deepTeal }]}>Backup & Restore</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.seafoam} />
            </TouchableOpacity>
          </View>
        </View>

        <Text allowFontScaling={false} style={[styles.sectionLabel, sectionTitleType, { color: colors.onSurface }]}>Support & Share</Text>
        <View style={[styles.card, { backgroundColor: colors.surfaceContainerLowest }]}>
          <View style={styles.supportActions}>
            <TouchableOpacity
              style={[styles.supportAction, { borderColor: colors.ghostBorder, backgroundColor: colors.surfaceContainerLowest }]}
              onPress={() => setShowFeedbackModal(true)}
              activeOpacity={0.8}
            >
              <View style={styles.supportActionLeft}>
                <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.deepTeal} />
                <Text style={[styles.supportActionText, { fontSize: supportActionFontSize, lineHeight: supportActionLineHeight, color: colors.deepTeal }]}>Send Feedback</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.seafoam} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.supportAction, { borderColor: colors.ghostBorder, backgroundColor: colors.surfaceContainerLowest }]}
              onPress={handleRateApp}
              activeOpacity={0.8}
            >
              <View style={styles.supportActionLeft}>
                <Ionicons name="star-outline" size={18} color={colors.deepTeal} />
                <Text style={[styles.supportActionText, { fontSize: supportActionFontSize, lineHeight: supportActionLineHeight, color: colors.deepTeal }]}>Rate App</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.seafoam} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.supportAction, { borderColor: colors.ghostBorder, backgroundColor: colors.surfaceContainerLowest }]}
              onPress={handleShareApp}
              disabled={isSharing}
              activeOpacity={0.8}
            >
              <View style={styles.supportActionLeft}>
                <Ionicons name="arrow-redo-outline" size={18} color={colors.deepTeal} />
                <Text style={[styles.supportActionText, { fontSize: supportActionFontSize, lineHeight: supportActionLineHeight, color: colors.deepTeal }]}>
                  {isSharing ? "Sharing..." : "Share App"}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.seafoam} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Spacer pushes legal links to bottom */}
        <View style={{ flex: 1 }} />

        {/* ── Footer ─────────────────────────────────────── */}
        <View style={[styles.footerSection, { paddingBottom: 4 + insets.bottom }]}>
          <Text style={[styles.legalLink, { color: colors.textSecondary, textAlign: 'center', marginBottom: 20 }]} allowFontScaling={false}>
            Not affiliated with Al-Anon, AA, or any 12-step fellowship.
          </Text>

          <View style={styles.legalRow}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => Linking.openURL(SITE_LINKS.privacy)}
            >
              <Text style={[styles.legalLink, { color: colors.deepTeal }]} allowFontScaling={false}>
                Privacy Policy
              </Text>
            </TouchableOpacity>
            <Text style={[styles.legalDot, { color: colors.textSecondary }]}>·</Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => Linking.openURL(SITE_LINKS.support)}
            >
              <Text style={[styles.legalLink, { color: colors.deepTeal }]} allowFontScaling={false}>
                Support
              </Text>
            </TouchableOpacity>
            <Text style={[styles.legalDot, { color: colors.textSecondary }]}>·</Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => Linking.openURL("https://www.apple.com/legal/internet-services/itunes/dev/stdeula/")}
            >
              <Text style={[styles.legalLink, { color: colors.deepTeal }]} allowFontScaling={false}>
                Terms of Service
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            activeOpacity={0.7}
            onLongPress={() => router.push("/qa-logs")}
          >
            <Text style={[styles.versionText, { color: colors.ocean }]} allowFontScaling={false}>
              Version {appVersion} (build {iosBuildNumber})
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* ── Modals ──────────────────────────────────────── */}
      <Modal supportedOrientations={MODAL_ORIENTATIONS}
        visible={showFeedbackModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowFeedbackModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          <TouchableOpacity
            style={[styles.modalBackdrop, { backgroundColor: colors.backdrop }]}
            activeOpacity={1}
            onPress={() => setShowFeedbackModal(false)}
          >
            <View
              style={[styles.feedbackModal, { backgroundColor: colors.pearl }]}
              onStartShouldSetResponder={() => true}
              onResponderRelease={() => Keyboard.dismiss()}
            >
              <Text style={[styles.feedbackTitle, { color: colors.deepTeal }]}>We'd love your feedback</Text>
              <TextInput
                style={[styles.feedbackInput, styles.feedbackInputMultiline, { borderColor: colors.mist, color: colors.ink }]}
                placeholder="Share your thoughts or suggestions..."
                placeholderTextColor={colors.textSecondary + "50"}
                multiline
                numberOfLines={5}
                value={feedbackText}
                onChangeText={setFeedbackText}
              />
              <TextInput
                style={[styles.feedbackInput, { borderColor: colors.mist, color: colors.ink }]}
                placeholder="Your email (required)"
                placeholderTextColor={colors.textSecondary + "50"}
                value={feedbackContact}
                onChangeText={setFeedbackContact}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <View style={styles.feedbackActions}>
                <TouchableOpacity
                  style={[styles.feedbackSecondary, { backgroundColor: colors.mist }]}
                  onPress={() => setShowFeedbackModal(false)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.feedbackSecondaryText, { color: colors.ink }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.feedbackPrimary,
                    { backgroundColor: colors.deepTeal },
                    (!feedbackText.trim() || !feedbackContact.trim()) && { opacity: 0.5 },
                  ]}
                  disabled={!feedbackText.trim() || !feedbackContact.trim() || submittingFeedback}
                  onPress={handleSubmitFeedback}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.feedbackPrimaryText, { color: colors.textOnAccent }]}>
                    {submittingFeedback ? "Sending..." : "Submit"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Modal>

      <RateAppModal
        visible={showRateModal}
        onClose={() => setShowRateModal(false)}
        trigger="settings_button"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  wideColumn: {
    width: "100%",
    maxWidth: pct(SETTINGS_COLUMN_FRACTION),
    alignSelf: "center",
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 4,
  },

  /* ── Section Labels ────────────────────────────── */
  sectionLabel: {
    marginBottom: 14,
    marginTop: 40,
    marginLeft: 4,
  },
  firstSectionLabel: {
    marginTop: 20,
  },

  /* ── Cards ─────────────────────────────────────── */
  card: {
    ...shadows.homeSurface,
    padding: 16,
    marginBottom: 18,
  },
  cardLabel: {
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: typography.titleMedium.fontSize,
    lineHeight: typography.titleMedium.lineHeight,
    marginBottom: 12,
  },
  cardDivider: {
    height: 1,
    marginVertical: 12,
  },

  /* ── Theme ─────────────────────────────────────── */
  themeOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignContent: "flex-start",
    gap: 12,
    marginBottom: 4,
  },
  themeSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 2,
    marginBottom: 10,
  },
  themeOption: {
    flexBasis: "29%",
    flexGrow: 1,
    flexShrink: 0,
    maxWidth: "32%",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: "transparent",
    borderWidth: 1.5,
    gap: 6,
    minHeight: 66,
  },
  themeOptionText: {
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 13,
    textAlign: "center",
  },

  /* ── Text Size Slider ──────────────────────────── */
  sliderRow: {
    flexDirection: "row",
    alignItems: "center",
    // The row is as tall as its 44pt tap targets; the negative margins keep
    // the dots where they sat when the row was only as tall as its labels.
    marginTop: -6,
    marginBottom: -10,
  },
  sliderEdgeTouch: {
    minHeight: 44,
    justifyContent: "center",
  },
  sliderEdgeLabel: {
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

  /* ── Rows ──────────────────────────────────────── */
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  rowTextWrap: {
    flex: 1,
    paddingRight: 12,
  },
  rowTitle: {
    fontFamily: fonts.bodyFamilyRegular,
    fontSize: 16,
  },
  rowDescription: {
    fontFamily: fonts.bodyFamily,
    fontSize: 14,
    marginTop: 2,
    lineHeight: 18,
  },
  timeValue: {
    fontFamily: fonts.bodyFamilyRegular,
    fontSize: 16,
    fontWeight: "600",
  },

  /* ── Time Picker ───────────────────────────────── */
  timePickerContainer: {
    marginTop: 8,
  },
  timePickerActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 8,
    gap: 12,
  },
  timePickerBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  timePickerBtnText: {
    fontFamily: fonts.bodyFamilyRegular,
    fontSize: 14,
  },

  /* ── Support Actions ───────────────────────────── */
  supportActions: {
    gap: 10,
  },
  supportAction: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
  },
  supportActionLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  supportActionText: {
    // fontSize/lineHeight applied inline (supportActionFontSize / supportActionLineHeight).
    fontFamily: fonts.bodyFamilySemiBold,
  },

  /* ── About Footer ──────────────────────────────── */
  footerSection: {
    alignItems: "center",
    paddingHorizontal: 8,
    paddingTop: 16,
  },
  aboutText: {
    fontFamily: fonts.bodyFamilyRegular,
    fontSize: typography.bodyMedium.fontSize,
    lineHeight: typography.bodyMedium.lineHeight,
    textAlign: "left",
  },
  legalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  legalLink: {
    fontFamily: fonts.bodyFamilyRegular,
    fontSize: 14,
  },
  legalDot: {
    fontSize: 14,
  },
  versionText: {
    fontFamily: fonts.bodyFamilyRegular,
    fontSize: 12,
    textAlign: "center",
    paddingVertical: 12,
  },

  /* ── Feedback Modal ────────────────────────────── */
  modalBackdrop: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  feedbackModal: {
    padding: 24,
    borderRadius: 20,
    minHeight: "50%",
  },
  feedbackTitle: {
    fontFamily: fonts.headerFamilyItalic,
    fontSize: 22,
    marginBottom: 16,
  },
  feedbackInput: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    fontFamily: fonts.bodyFamilyRegular,
    fontSize: 16,
    marginTop: 12,
  },
  feedbackInputMultiline: {
    minHeight: 120,
    textAlignVertical: "top",
  },
  feedbackActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 16,
  },
  feedbackSecondary: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  feedbackSecondaryText: {
    fontFamily: fonts.bodyFamilyRegular,
  },
  feedbackPrimary: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  feedbackPrimaryText: {
    fontFamily: fonts.bodyFamilyRegular,
    fontWeight: "600",
  },
});
