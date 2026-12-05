import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  ImageBackground,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";

import { fallbackColors as colors, fonts } from "../../constants/theme";
import { ONBOARDING_SAMPLE } from "../../constants/onboardingSample";
import { Book } from "../icons";
import { supabase } from "../../lib/supabase";
import { useAnalytics } from "../../utils/analytics";
import { qaLog } from "../../utils/qaLog";
import { NativePaywall } from "./NativePaywall";
import { CenteredWindow, useCenteredWindow } from "../layout/CenteredWindow";

const SAMPLE_IMAGE = require("../../assets/reflections/reflections-41.webp");

type Page = "reflections" | "toolkit";
type CardRect = { top: number; left: number; width: number; height: number };

// Screen 2's rows (SPEC §14), in the Today "Step 1" row style but not
// tappable. Glyphs match the app's own: the journal tool, the Speakers and
// Prayers tabs.
const INSIDE_ROWS: Array<{
  title: string;
  line: (speakerCount: number | null) => string;
  renderIcon: (color: string) => React.ReactNode;
}> = [
  {
    title: "Read",
    line: () => "A new reflection each day, with a practice and a thought for the day.",
    renderIcon: (color) => <Ionicons name="book-outline" size={32} color={color} />,
  },
  {
    title: "Write",
    line: () => "Journal, gratitude list, Spot Check and Nightly Review.",
    renderIcon: (color) => <Ionicons name="create-outline" size={32} color={color} />,
  },
  {
    title: "Listen",
    line: (count) =>
      count ? `${count} Al-Anon speaker talks to stream or download.` : "Al-Anon speaker talks to stream or download.",
    renderIcon: (color) => <MaterialIcons name="record-voice-over" size={32} color={color} />,
  },
  {
    title: "Pray",
    line: () => "The Serenity Prayer, Just for Today and more, plus your own.",
    renderIcon: (color) => <MaterialCommunityIcons name="hands-pray" size={32} color={color} />,
  },
];

// The real number of talks, for the Listen row. Onboarding sits outside the
// tabs' SpeakersProvider, so it asks for just the count; offline it stays
// null and the row leaves the number out.
function useSpeakerCount(): number | null {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    supabase
      .from("speakers")
      .select("id", { count: "exact", head: true })
      .then(({ count: total, error }) => {
        if (!alive) return;
        if (error) {
          qaLog("onboarding", "Speaker count failed", { error: error.message });
          return;
        }
        if (typeof total === "number" && total > 0) setCount(total);
      })
      .then(undefined, (error: unknown) => {
        qaLog("onboarding", "Speaker count failed", { error: String(error) });
      });
    return () => {
      alive = false;
    };
  }, []);
  return count;
}

interface OnboardingFlowProps {
  initialPaywallOrigin?: Page | null;
  onAccessGranted?: () => void;
  /** Developer replay only. Consumer onboarding does not supply this. */
  onExit?: () => void;
}

export function OnboardingFlow({
  initialPaywallOrigin = null,
  onAccessGranted,
  onExit,
}: OnboardingFlowProps = {}) {
  const [page, setPage] = useState<Page>("reflections");
  const [previewVisible, setPreviewVisible] = useState(false);
  const [cardRect, setCardRect] = useState<CardRect | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [paywallOrigin, setPaywallOrigin] = useState<Page | null>(initialPaywallOrigin);
  const previewProgress = useRef(new Animated.Value(0)).current;
  const cardRef = useRef<React.ComponentRef<typeof View>>(null);
  const rootRef = useRef<React.ComponentRef<typeof View>>(null);
  const lastTrackedPage = useRef<Page | null>(null);
  // iOS: set when access is granted, so onAccessGranted waits for the paywall
  // to finish closing (see onDismissed below).
  const grantPending = useRef(false);
  // The flow's own size: the whole window on phones, the centered window on
  // wide screens. The preview overlay grows to fill it.
  const { width: windowWidth, height: windowHeight } = useCenteredWindow();
  const {
    trackOnboardingStepViewed,
    trackOnboardingSampleOpened,
    trackOnboardingSampleClosed,
    trackOnboardingCheckoutTapped,
  } = useAnalytics();

  useEffect(() => {
    if (lastTrackedPage.current === page) return;
    lastTrackedPage.current = page;
    trackOnboardingStepViewed(page);
  }, [page, trackOnboardingStepViewed]);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion,
    );
    return () => subscription.remove();
  }, []);

  const openPreview = useCallback(() => {
    const card = cardRef.current;
    const root = rootRef.current;
    if (!card || !root || previewVisible) return;
    // The overlay is positioned inside the flow's root, so measure the card
    // relative to it (the root is offset on wide screens and the Duo).
    root.measureInWindow((rootLeft, rootTop) => card.measureInWindow((left, top, width, height) => {
      setCardRect({ left: left - rootLeft, top: top - rootTop, width, height });
      previewProgress.setValue(reduceMotion ? 1 : 0);
      setPreviewVisible(true);
      qaLog("onboarding", "Sample reflection opened");
      trackOnboardingSampleOpened();
      if (!reduceMotion) {
        requestAnimationFrame(() => {
          Animated.timing(previewProgress, {
            toValue: 1,
            duration: 300,
            useNativeDriver: false,
          }).start();
        });
      }
    }));
  }, [previewProgress, previewVisible, reduceMotion, trackOnboardingSampleOpened]);

  const closePreview = useCallback(() => {
    qaLog("onboarding", "Sample reflection closed");
    trackOnboardingSampleClosed();
    if (reduceMotion) {
      setPreviewVisible(false);
      previewProgress.setValue(0);
      return;
    }
    Animated.timing(previewProgress, {
      toValue: 0,
      duration: 280,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) setPreviewVisible(false);
    });
  }, [previewProgress, reduceMotion, trackOnboardingSampleClosed]);

  // The sample's pinned Continue: straight to screen 2, closing the sample on
  // the way (no shrink back into a card that is no longer on screen).
  const continueFromSample = useCallback(() => {
    qaLog("onboarding", "Sample reflection closed");
    qaLog("onboarding", "Advanced to toolkit page", { from: "sample" });
    trackOnboardingSampleClosed();
    previewProgress.stopAnimation();
    setPreviewVisible(false);
    previewProgress.setValue(0);
    setPage("toolkit");
  }, [previewProgress, trackOnboardingSampleClosed]);

  const speakerCount = useSpeakerCount();

  useEffect(() => {
    if (!previewVisible) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      closePreview();
      return true;
    });
    return () => subscription.remove();
  }, [closePreview, previewVisible]);

  useEffect(() => {
    if (previewVisible || page !== "toolkit") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setPage("reflections");
      return true;
    });
    return () => subscription.remove();
  }, [page, previewVisible]);

  const openPaywall = useCallback(
    (origin: Page) => {
      qaLog("onboarding", "Opening native paywall", { origin });
      trackOnboardingCheckoutTapped(origin);
      setPaywallOrigin(origin);
    },
    [trackOnboardingCheckoutTapped],
  );

  const rect = cardRect ?? {
    top: Math.round(windowHeight * 0.28),
    left: 16,
    width: windowWidth - 32,
    height: Math.round(windowHeight * 0.43),
  };

  return (
    <CenteredWindow>
    <View ref={rootRef} style={styles.root}>
      <StatusBar style="light" />
      {page === "reflections" ? (
        <ReflectionsPage
          cardRef={cardRef}
          onExit={onExit}
          onOpenPreview={openPreview}
          onContinue={() => {
            qaLog("onboarding", "Advanced to toolkit page");
            setPage("toolkit");
          }}
          onSkip={() => openPaywall("reflections")}
        />
      ) : (
        <ToolkitPage
          speakerCount={speakerCount}
          onBack={() => setPage("reflections")}
          onUnlock={() => openPaywall("toolkit")}
        />
      )}

      <NativePaywall
        visible={paywallOrigin !== null}
        origin={paywallOrigin}
        onClose={() => {
          setPaywallOrigin(null);
          setPage("reflections");
        }}
        onAccessGranted={() => {
          setPaywallOrigin(null);
          // On iOS, wait until the paywall has finished closing. The dev
          // "Paywall" button shows this flow inside its own full-screen
          // modal, and closing both modals at the same instant left a black
          // screen until the app restarted.
          if (Platform.OS === "ios") grantPending.current = true;
          else onAccessGranted?.();
        }}
        onDismissed={() => {
          if (!grantPending.current) return;
          grantPending.current = false;
          onAccessGranted?.();
        }}
      />

      {previewVisible ? (
        <Animated.View
          style={[
            styles.previewOverlay,
            {
              top: previewProgress.interpolate({
                inputRange: [0, 1],
                outputRange: [rect.top, 0],
              }),
              left: previewProgress.interpolate({
                inputRange: [0, 1],
                outputRange: [rect.left, 0],
              }),
              width: previewProgress.interpolate({
                inputRange: [0, 1],
                outputRange: [rect.width, windowWidth],
              }),
              height: previewProgress.interpolate({
                inputRange: [0, 1],
                outputRange: [rect.height, windowHeight],
              }),
              borderRadius: previewProgress.interpolate({
                inputRange: [0, 1],
                outputRange: [16, 0],
              }),
              opacity: previewProgress.interpolate({
                inputRange: [0, 0.04, 1],
                outputRange: [0, 1, 1],
              }),
            },
          ]}
        >
          <Animated.View
            style={[
              styles.previewContent,
              {
                opacity: previewProgress.interpolate({
                  inputRange: [0, 0.35, 0.7, 1],
                  outputRange: [0, 0, 1, 1],
                }),
              },
            ]}
          >
            <SampleReading onBack={closePreview} onContinue={continueFromSample} />
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
    </CenteredWindow>
  );
}

function OnboardingBand({
  left,
  right,
}: {
  left: React.ReactNode;
  right: React.ReactNode;
}) {
  return (
    <SafeAreaView edges={["top"]} style={styles.bandSafeArea}>
      <View style={styles.bandRow}>
        <View style={styles.bandSide}>{left}</View>
        <Text style={styles.bandWordmark}>Daily Paths</Text>
        <View style={[styles.bandSide, styles.bandSideRight]}>{right}</View>
      </View>
    </SafeAreaView>
  );
}

function ReflectionsPage({
  cardRef,
  onExit,
  onOpenPreview,
  onContinue,
  onSkip,
}: {
  cardRef: React.RefObject<React.ComponentRef<typeof View> | null>;
  onExit?: () => void;
  onOpenPreview: () => void;
  onContinue: () => void;
  onSkip: () => void;
}) {
  return (
    <View style={styles.page}>
      <OnboardingBand
        left={
          onExit ? (
            <TouchableOpacity
              onPress={onExit}
              style={styles.replayExitAction}
              accessibilityRole="button"
              accessibilityLabel="Close onboarding replay"
            >
              <Ionicons name="close" size={20} color="rgba(255,255,255,0.96)" />
              <Text style={styles.bandMeta}>1 of 3</Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.bandMeta}>1 of 3</Text>
          )
        }
        right={
          <TouchableOpacity
            onPress={onSkip}
            style={styles.bandAction}
            accessibilityRole="button"
            accessibilityLabel="Skip onboarding and open checkout"
          >
            <Text style={styles.bandActionText}>Skip</Text>
          </TouchableOpacity>
        }
      />
      <ScrollView
        style={styles.pageScroll}
        contentContainerStyle={styles.reflectionsContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>Daily Al-Anon reflections</Text>
        <Text style={styles.pageOneHeadline}>A reading for every day of the year</Text>
        <Text style={styles.pageOneBenefit}>
          Original reflections grounded in the Steps, Traditions and Concepts, written for family and friends of alcoholics.
        </Text>

        <View ref={cardRef} collapsable={false} style={styles.sampleCardShadow}>
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={onOpenPreview}
            style={styles.sampleCard}
            accessibilityRole="button"
            accessibilityLabel={`Sample, July 20 reflection: ${ONBOARDING_SAMPLE.title}. ${ONBOARDING_SAMPLE.hook} Read the full sample.`}
          >
            <ImageBackground
              source={SAMPLE_IMAGE}
              resizeMode="cover"
              style={styles.sampleImage}
              imageStyle={styles.sampleImageCorners}
            >
              <View style={styles.sampleImageSpacer} />
              <LinearGradient
                colors={["transparent", "rgba(0,0,0,0.62)"]}
                style={styles.sampleImageOverlay}
              >
                <View style={styles.sampleLabelRow}>
                  <Book size={18} color="rgba(255,255,255,0.80)" />
                  <Text style={styles.sampleLabel}>Sample · July 20 reflection</Text>
                </View>
                <Text style={styles.sampleTitle}>{ONBOARDING_SAMPLE.title}</Text>
              </LinearGradient>
            </ImageBackground>
            <View style={styles.sampleCardBottom}>
              <Text style={styles.sampleThought}>“{ONBOARDING_SAMPLE.hook}”</Text>
              <Text style={styles.sampleCtaText}>Read the full sample ›</Text>
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>
      <View style={styles.pinnedActionArea}>
        <PrimaryButton label="Continue" onPress={onContinue} />
      </View>
    </View>
  );
}

function ToolkitPage({
  speakerCount,
  onBack,
  onUnlock,
}: {
  speakerCount: number | null;
  onBack: () => void;
  onUnlock: () => void;
}) {
  return (
    <View style={styles.page}>
      <OnboardingBand
        left={
          <TouchableOpacity
            onPress={onBack}
            style={styles.backAction}
            accessibilityRole="button"
            accessibilityLabel="Back to daily reflections"
          >
            <Ionicons name="chevron-back" size={17} color="rgba(255,255,255,0.76)" />
            <Text style={styles.backActionText}>Back</Text>
          </TouchableOpacity>
        }
        right={<Text style={styles.bandMeta}>2 of 3</Text>}
      />
      <ScrollView
        style={styles.pageScroll}
        contentContainerStyle={styles.toolkitContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.toolkitHeadline}>Your program, all in one place</Text>
        <Text style={styles.toolkitLine}>
          Start the day with the reading, then come back whenever you need a moment.
        </Text>
        <View style={styles.insideRows}>
          {INSIDE_ROWS.map((row) => {
            const line = row.line(speakerCount);
            return (
              <View
                key={row.title}
                style={styles.insideRow}
                accessible
                accessibilityLabel={`${row.title}. ${line}`}
              >
                <View style={styles.insideIconBlock}>{row.renderIcon(colors.onSecondary)}</View>
                <View style={styles.insideText}>
                  <Text style={styles.insideTitle}>{row.title}</Text>
                  <Text style={styles.insideLine}>{line}</Text>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
      <View style={styles.pinnedActionArea}>
        <PrimaryButton label="Continue" onPress={onUnlock} />
      </View>
    </View>
  );
}

function PrimaryButton({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.86}
      onPress={onPress}
      disabled={disabled}
      style={[styles.primaryButtonOuter, disabled && styles.disabled]}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
    >
      <LinearGradient
        colors={[colors.heroGradientStart, colors.heroGradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.primaryButton}
      >
        <Text style={styles.primaryButtonText}>{label}</Text>
      </LinearGradient>
    </TouchableOpacity>
  );
}

function SampleReading({ onBack, onContinue }: { onBack: () => void; onContinue: () => void }) {
  return (
    <View style={styles.readingPage}>
      <SafeAreaView edges={["top"]} style={styles.readingHeaderSafeArea}>
        <View style={styles.readingHeader}>
          <TouchableOpacity
            onPress={onBack}
            style={styles.readingBack}
            accessibilityRole="button"
            accessibilityLabel="Back to introduction"
          >
            <Ionicons name="chevron-back" size={18} color="rgba(255,255,255,0.76)" />
            <Text style={styles.readingBackText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.readingWordmark}>Daily Paths</Text>
          <View style={styles.readingHeaderSpacer} />
        </View>
      </SafeAreaView>
      <ScrollView
        style={styles.readingScroll}
        contentContainerStyle={styles.readingContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sampleEyebrow}>Sample reflection · July 20</Text>
        <Text style={styles.readingTitle}>{ONBOARDING_SAMPLE.title}</Text>
        {/* The quote in the Reading's style (SPEC §11 "Reading quote: one
            style everywhere"): no card, teal mark, Lora italic at body size. */}
        <View style={styles.quoteCard}>
          <Text style={styles.quoteGlyph}>“</Text>
          <Text style={styles.quoteText}>{ONBOARDING_SAMPLE.quote}</Text>
          <Text style={styles.quoteSource}>{ONBOARDING_SAMPLE.quoteSource}</Text>
        </View>
        {ONBOARDING_SAMPLE.body.map((paragraph, index) => (
          <Text key={paragraph} style={[styles.readingBody, index === 0 && styles.hookParagraph]}>
            {paragraph}
          </Text>
        ))}
        <View style={styles.practiceCard}>
          <View style={styles.practiceAccent} />
          <View style={styles.practiceRow}>
            <View style={styles.practiceBadge}>
              <Ionicons name="checkmark-circle-outline" size={25} color={colors.deepTeal} />
            </View>
            <View style={styles.practiceCopy}>
              <Text style={styles.practiceLabel}>Practice</Text>
              <Text style={styles.practiceText}>{ONBOARDING_SAMPLE.practice}</Text>
            </View>
          </View>
        </View>
        <View style={styles.thoughtCard}>
          <Text style={styles.thoughtLabel}>Thought for the Day</Text>
          <Text style={styles.thoughtText}>{ONBOARDING_SAMPLE.thought}</Text>
        </View>
      </ScrollView>
      <View style={styles.pinnedActionArea}>
        <Text style={styles.sampleHint}>Scroll for the practice and thought for the day</Text>
        <PrimaryButton label="Continue" onPress={onContinue} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  page: { flex: 1, backgroundColor: colors.surface },
  pageScroll: { flex: 1, backgroundColor: colors.surface },
  bandSafeArea: { backgroundColor: colors.secondary },
  bandRow: {
    minHeight: 62,
    paddingHorizontal: 18,
    paddingBottom: 14,
    flexDirection: "row",
    alignItems: "flex-end",
  },
  bandSide: { flex: 1, minHeight: 44, justifyContent: "flex-end", alignItems: "flex-start" },
  bandSideRight: { alignItems: "flex-end" },
  bandWordmark: {
    fontFamily: fonts.cormorantGaramondSemiBoldItalic,
    fontSize: 22,
    lineHeight: 27,
    color: "rgba(255,255,255,0.96)",
    marginBottom: 3,
  },
  bandMeta: {
    fontFamily: fonts.bodyFamilyMedium,
    fontSize: 13,
    lineHeight: 20,
    color: "rgba(255,255,255,0.74)",
    marginBottom: 4,
  },
  replayExitAction: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 7,
    paddingBottom: 4,
  },
  bandAction: { minHeight: 44, justifyContent: "flex-end", paddingHorizontal: 3, paddingBottom: 3 },
  bandActionText: {
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 15,
    lineHeight: 22,
    color: "rgba(255,255,255,0.96)",
  },
  backAction: { minHeight: 44, flexDirection: "row", alignItems: "flex-end", paddingBottom: 4 },
  backActionText: {
    fontFamily: fonts.bodyFamilyMedium,
    fontSize: 14,
    lineHeight: 20,
    color: "rgba(255,255,255,0.76)",
  },
  reflectionsContent: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 24, paddingBottom: 22 },
  eyebrow: {
    marginHorizontal: 4,
    marginBottom: 6,
    fontFamily: fonts.bodyFamilyBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.secondary,
  },
  pageOneHeadline: {
    marginHorizontal: 4,
    marginBottom: 9,
    fontFamily: fonts.cormorantGaramondSemiBold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.5,
    color: colors.onSurface,
  },
  pageOneBenefit: {
    marginHorizontal: 4,
    marginBottom: 20,
    fontFamily: fonts.bodyFamily,
    fontSize: 15,
    lineHeight: 23,
    color: colors.onSurfaceVariant,
  },
  sampleCardShadow: {
    borderRadius: 16,
    shadowColor: "#000000",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  sampleCard: { borderRadius: 16, overflow: "hidden", backgroundColor: colors.surfaceContainerLowest },
  sampleImage: { minHeight: 210, justifyContent: "flex-end" },
  sampleImageCorners: { borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  sampleImageSpacer: { flex: 1 },
  sampleImageOverlay: { paddingHorizontal: 20, paddingTop: 46, paddingBottom: 16 },
  sampleLabelRow: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 5 },
  sampleLabel: {
    fontFamily: fonts.labelFamily,
    fontSize: 13,
    lineHeight: 20,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: "rgba(255,255,255,0.74)",
  },
  sampleTitle: {
    fontFamily: fonts.headerFamily,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.2,
    color: "#FFFFFF",
  },
  sampleCardBottom: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 14 },
  sampleThought: {
    fontFamily: fonts.loraRegular,
    fontSize: 18,
    lineHeight: 26,
    color: colors.onSurface,
    textAlign: "center",
  },
  sampleCtaText: {
    marginTop: 10,
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 14,
    lineHeight: 20,
    color: colors.secondary,
    textAlign: "center",
  },
  pinnedActionArea: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 22,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(45,76,71,0.10)",
  },
  primaryButtonOuter: { borderRadius: 12, overflow: "hidden" },
  primaryButton: { minHeight: 58, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  primaryButtonText: {
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 17,
    lineHeight: 24,
    color: "#FFFFFF",
    textAlign: "center",
  },
  disabled: { opacity: 0.65 },
  toolkitContent: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 22 },
  toolkitHeadline: {
    marginBottom: 8,
    fontFamily: fonts.cormorantGaramondSemiBold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.35,
    color: colors.onSurface,
  },
  toolkitLine: {
    marginBottom: 20,
    fontFamily: fonts.bodyFamily,
    fontSize: 15,
    lineHeight: 23,
    color: colors.onSurfaceVariant,
  },
  // Today's "Step 1" row (SPEC §10) without the chevron: these only show
  // what's inside, they don't open anything.
  insideRows: { gap: 12 },
  insideRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    minHeight: 88,
    paddingRight: 14,
    borderWidth: 1,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: colors.surfaceContainerHighest,
  },
  insideIconBlock: {
    width: 88,
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.secondary,
  },
  insideText: { flex: 1, gap: 2, paddingVertical: 12 },
  insideTitle: {
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.onSurface,
  },
  insideLine: {
    fontFamily: fonts.bodyFamily,
    fontSize: 14,
    lineHeight: 20,
    color: colors.onSurfaceVariant,
  },
  sampleEyebrow: {
    marginBottom: 8,
    fontFamily: fonts.bodyFamilyBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.secondary,
  },
  sampleHint: {
    marginBottom: 10,
    fontFamily: fonts.bodyFamily,
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
    textAlign: "center",
  },
  previewOverlay: {
    position: "absolute",
    zIndex: 50,
    overflow: "hidden",
    backgroundColor: colors.surface,
    shadowColor: "#000000",
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 5 },
    elevation: 20,
  },
  previewContent: { flex: 1 },
  readingPage: { flex: 1, backgroundColor: colors.surface },
  readingHeaderSafeArea: { backgroundColor: colors.secondary },
  readingHeader: {
    minHeight: 62,
    paddingHorizontal: 18,
    paddingBottom: 14,
    flexDirection: "row",
    alignItems: "flex-end",
  },
  readingBack: { flex: 1, minHeight: 44, flexDirection: "row", alignItems: "flex-end", paddingBottom: 4 },
  readingBackText: {
    fontFamily: fonts.bodyFamilyMedium,
    fontSize: 14,
    lineHeight: 20,
    color: "rgba(255,255,255,0.76)",
  },
  readingWordmark: {
    fontFamily: fonts.cormorantGaramondSemiBoldItalic,
    fontSize: 22,
    lineHeight: 27,
    color: "rgba(255,255,255,0.96)",
    marginBottom: 3,
  },
  readingHeaderSpacer: { flex: 1 },
  readingScroll: { flex: 1, backgroundColor: colors.surface },
  readingContent: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 44 },
  readingTitle: {
    marginBottom: 18,
    fontFamily: fonts.loraRegular,
    fontSize: 36,
    lineHeight: 44,
    letterSpacing: -0.9,
    color: colors.onSurface,
  },
  // Matches the Reading's quote (ReadingWide / ReadingScreen) at this
  // page's body size of 19.
  quoteCard: { paddingLeft: 34, marginBottom: 18 },
  quoteGlyph: {
    position: "absolute",
    left: 0,
    top: -14,
    fontFamily: fonts.cormorantGaramondMedium,
    fontSize: 64,
    lineHeight: 72,
    color: colors.secondary,
  },
  quoteText: {
    fontFamily: fonts.loraItalic,
    fontSize: 19,
    lineHeight: 29,
    color: colors.onSurface,
  },
  quoteSource: {
    marginTop: 6,
    fontFamily: fonts.bodyFamily,
    fontSize: 15,
    lineHeight: 21,
    color: colors.onSurfaceVariant,
  },
  readingBody: {
    marginBottom: 18,
    fontFamily: fonts.loraRegular,
    fontSize: 19,
    lineHeight: 32,
    color: colors.onSurface,
  },
  hookParagraph: { color: colors.onSurface },
  practiceCard: {
    marginTop: 7,
    marginBottom: 20,
    padding: 20,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: colors.surfaceContainerLowest,
    shadowColor: colors.heroGradientStart,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  practiceAccent: { position: "absolute", left: 0, top: 0, bottom: 0, width: 4, backgroundColor: colors.deepTeal },
  practiceRow: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  practiceBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E0F2F1",
  },
  practiceCopy: { flex: 1 },
  practiceLabel: {
    marginBottom: 10,
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 13,
    lineHeight: 20,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.deepTeal,
  },
  practiceText: {
    fontFamily: fonts.bodyFamilyMedium,
    fontSize: 15,
    lineHeight: 26,
    color: colors.onSurfaceVariant,
  },
  thoughtCard: {
    marginTop: 4,
    paddingHorizontal: 26,
    paddingVertical: 22,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: colors.secondary,
    shadowColor: "#000000",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  thoughtLabel: {
    marginBottom: 11,
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 13,
    lineHeight: 20,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: colors.highlight,
  },
  thoughtText: {
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 21,
    lineHeight: 28,
    color: "#FFFFFF",
    textAlign: "center",
  },
});
