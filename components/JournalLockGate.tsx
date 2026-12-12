import React from "react";
import { Platform, Pressable, StatusBar, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BlurTargetView, BlurView } from "expo-blur";
import { useIsFocused } from "expo-router";
import { fonts, wideType } from "../constants/theme";
import { useTheme } from "../hooks/useTheme";
import { useJournalLock } from "../contexts/JournalLockContext";
import { useTabsInRail } from "./layout/SideInsetGuard";

/**
 * The one gate around everything private (SPEC §13): the Notebook, the
 * journaling tools (phone editor, Today's pane, expanded, /hub/[type]) and
 * Backup & Restore. While the journal is locked it shows the lock screen in
 * place of its children, filling only the space they would (a pane on the
 * Duo / iPad, the screen on a phone).
 *
 * Children mount only after the first unlock. Once mounted they stay mounted
 * under the lock screen when the journal locks again, hidden from sight and
 * from VoiceOver, so an entry being written keeps its draft. The lock screen's
 * bottom layer is opaque, so they never show through, even where Android
 * can't blur.
 */
export function JournalLockGate({
  children,
  onClose,
}: {
  children: React.ReactNode;
  /** A way out without unlocking ("Not now"), for screens with no tab rail or bar. */
  onClose?: () => void;
}) {
  const { locked } = useJournalLock();
  const [opened, setOpened] = React.useState(!locked);
  React.useEffect(() => {
    if (!locked) setOpened(true);
  }, [locked]);

  return (
    <View style={styles.fill}>
      {opened ? (
        <View
          style={styles.fill}
          accessibilityElementsHidden={locked}
          importantForAccessibility={locked ? "no-hide-descendants" : "auto"}
          pointerEvents={locked ? "none" : "auto"}
        >
          {children}
        </View>
      ) : null}
      {locked ? <JournalLockScreen onClose={onClose} /> : null}
    </View>
  );
}

/**
 * Android blurs only from 12 (API 31); below that expo-blur draws a plain tint,
 * so the placeholder is faded instead to read as a backdrop.
 */
const CAN_BLUR = Platform.OS !== "android" || Number(Platform.Version) >= 31;

/**
 * SPEC §13 (Dec 6): a blurred stand-in for the private page with a small card
 * centered over it. The page behind the blur is a placeholder of gray bars,
 * never real entries.
 */
function JournalLockScreen({ onClose }: { onClose?: () => void }) {
  const { colors, isDark } = useTheme();
  const { unlock, capability, authenticating, appActive } = useJournalLock();
  const focused = useIsFocused();
  const blurTarget = React.useRef<React.ComponentRef<typeof View>>(null);
  const tabsInRail = useTabsInRail();

  // Android phones keep white status-bar icons for the teal header, which
  // this page covers. In light themes they'd vanish on the blurred page, so
  // they turn dark while the lock is in view. (iOS picks its own contrast;
  // with the tab rail the root Stack already sets the style.)
  React.useEffect(() => {
    if (Platform.OS !== "android" || tabsInRail || isDark || !focused) return;
    StatusBar.setBarStyle("dark-content");
    return () => StatusBar.setBarStyle("light-content");
  }, [tabsInRail, isDark, focused]);

  // Ask straight away when this lock screen is the one in view; a cancel
  // leaves it here for the Unlock button. Asks again on the next visit.
  const asked = React.useRef(false);
  React.useEffect(() => {
    if (!focused) {
      asked.current = false;
      return;
    }
    if (!appActive || asked.current) return;
    asked.current = true;
    unlock();
  }, [focused, appActive, unlock]);

  // Light themes: a dark card (the darkest color the theme has) with white
  // text and a light-gray button. Dark themes: a raised surface with a hairline
  // border so it stands off the blurred page, and the Unlock fill tuned for
  // 4.5:1 there (pale container lettered in the page color).
  const card = isDark
    ? {
        background: colors.surfaceContainerHigh,
        border: colors.outlineVariant,
        title: colors.onSurface,
        line: colors.onSurfaceVariant,
        tile: colors.surfaceContainerHighest,
        icon: colors.secondary,
        button: colors.primaryContainer,
        buttonText: colors.surface,
        link: colors.secondary,
      }
    : {
        background: colors.onSurface,
        border: colors.onSurface,
        title: colors.surfaceContainerLowest,
        line: colors.surfaceContainerHigh,
        tile: colors.surfaceContainerLowest + "1F",
        icon: colors.surfaceContainerLowest,
        button: colors.surfaceContainerHigh,
        buttonText: colors.onSurface,
        link: colors.surfaceContainerHigh,
      };

  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Opaque base: the placeholder page, hidden from screen readers. */}
      <BlurTargetView
        ref={blurTarget}
        style={StyleSheet.absoluteFill}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {/* The page color sits on a child: Android's blur samples the target's
            children, not the target's own background. */}
        <LockPlaceholder faded={!CAN_BLUR} />
      </BlurTargetView>
      <BlurView
        blurTarget={blurTarget}
        blurMethod="dimezisBlurViewSdk31Plus"
        intensity={30}
        tint={isDark ? "dark" : "light"}
        style={StyleSheet.absoluteFill}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />

      <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="box-none">
        <View
          style={[
            styles.card,
            { backgroundColor: card.background, borderColor: card.border, },
          ]}
        >
          <View style={[styles.tile, { backgroundColor: card.tile }]}>
            <Ionicons name="lock-closed-outline" size={24} color={card.icon} />
          </View>
          <Text accessibilityRole="header" style={[styles.title, { color: card.title }]}>
            Your notebook is private
          </Text>
          <Text style={[wideType.secondary, styles.line, { color: card.line }]}>
            Unlock with {capability.methodLabel} to continue
          </Text>
          <Pressable
            onPress={() => unlock()}
            disabled={authenticating}
            accessibilityRole="button"
            accessibilityState={{ disabled: authenticating, busy: authenticating }}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: card.button },
              (pressed || authenticating) && styles.pressed,
            ]}
          >
            <Text style={[styles.buttonText, { color: card.buttonText }]}>Unlock</Text>
          </Pressable>
          {onClose ? (
            <Pressable onPress={onClose} accessibilityRole="button" hitSlop={10} style={styles.notNow}>
              <Text style={[wideType.link, { color: card.link }]}>Not now</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/**
 * The private page's shape in gray bars: a title, the "Today" header and a
 * few entry rows. No text, so nothing private can show or be read out.
 */
function LockPlaceholder({ faded }: { faded: boolean }) {
  const { colors } = useTheme();
  const bar = colors.outlineVariant;
  const rows = [0.82, 0.64, 0.74, 0.56];
  return (
    <View style={[styles.placeholder, { backgroundColor: colors.surface }]}>
      <View style={[styles.fill, faded && styles.faded]}>
      <View style={[styles.barTitle, { backgroundColor: bar }]} />
      <View style={[styles.barSubtitle, { backgroundColor: bar }]} />
      <View style={[styles.barHeader, { backgroundColor: bar }]} />
      {rows.map((w, i) => (
        <View
          key={i}
          style={[
            styles.row,
            { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.outlineVariant },
          ]}
        >
          <View style={[styles.barRowTitle, { backgroundColor: bar, width: `${Math.round(w * 60)}%` }]} />
          <View style={[styles.barRowLine, { backgroundColor: bar, width: `${Math.round(w * 100)}%` }]} />
          <View style={[styles.barRowLine, { backgroundColor: bar, width: `${Math.round(w * 80)}%` }]} />
        </View>
      ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center", padding: 16 },
  card: {
    width: 300,
    maxWidth: "100%",
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000000",
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  tile: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  title: { fontFamily: fonts.cormorantGaramondSemiBold, fontSize: 26, lineHeight: 32, textAlign: "center" },
  line: { textAlign: "center", marginTop: 6 },
  button: {
    alignSelf: "stretch",
    marginTop: 20,
    minHeight: 50,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { fontFamily: fonts.bodyFamilySemiBold, fontSize: 17, lineHeight: 24 },
  pressed: { opacity: 0.6 },
  faded: { opacity: 0.35 },
  notNow: { marginTop: 14, padding: 6 },

  placeholder: { flex: 1, paddingHorizontal: 24, paddingTop: 28, overflow: "hidden" },
  barTitle: { width: 150, height: 26, borderRadius: 8 },
  barSubtitle: { width: 210, height: 12, borderRadius: 6, marginTop: 12 },
  barHeader: { width: 70, height: 12, borderRadius: 6, marginTop: 32, marginBottom: 14 },
  row: { borderRadius: 16, borderWidth: 1, padding: 18, marginBottom: 14, gap: 10 },
  barRowTitle: { height: 14, borderRadius: 7 },
  barRowLine: { height: 10, borderRadius: 5 },
});
