import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "expo-router";
import { fonts, wideType } from "../constants/theme";
import { useTheme } from "../hooks/useTheme";
import { useJournalLock } from "../contexts/JournalLockContext";

/**
 * The one gate around everything private (SPEC §13): the Notebook, the
 * journaling tools (phone editor, Today's pane, expanded, /hub/[type]) and
 * Backup & Restore. While the journal is locked it shows the lock screen in
 * place of its children, filling only the space they would (a pane on the
 * Duo / iPad, the screen on a phone).
 *
 * Children mount only after the first unlock. Once mounted they stay mounted
 * under the lock screen when the journal locks again, hidden from sight and
 * from VoiceOver, so an entry being written keeps its draft.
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

function JournalLockScreen({ onClose }: { onClose?: () => void }) {
  const { colors, isDark } = useTheme();
  // The screen's one action, in the onboarding Continue shape. Light themes
  // use the Continue fill with its text color; dark themes keep the pale
  // container fill but letter it in the page color, so it reads as active
  // and clears 4.5:1 in every theme (white on it was 1.7–2.2:1).
  const unlockFill = isDark ? colors.primaryContainer : colors.heroGradientStart;
  const unlockText = isDark ? colors.surface : colors.textOnAccent;
  const { unlock, capability, authenticating, appActive } = useJournalLock();
  const focused = useIsFocused();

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

  return (
    <View style={[StyleSheet.absoluteFill, styles.screen, { backgroundColor: colors.surface }]}>
      <View style={[styles.badge, { backgroundColor: colors.surfaceContainerHigh }]}>
        <Ionicons name="lock-closed-outline" size={26} color={colors.secondary} />
      </View>
      <Text style={[wideType.paneTitle, styles.title, { color: colors.onSurface }]}>Your notebook is private</Text>
      <Text style={[wideType.secondary, styles.line, { color: colors.onSurfaceVariant }]}>
        Unlock with {capability.methodLabel} to continue
      </Text>
      <Pressable
        onPress={() => unlock()}
        disabled={authenticating}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: unlockFill },
          (pressed || authenticating) && styles.pressed,
        ]}
      >
        <Text style={[styles.buttonText, { color: unlockText }]}>Unlock</Text>
      </Pressable>
      {onClose ? (
        <Pressable onPress={onClose} accessibilityRole="button" hitSlop={10} style={styles.notNow}>
          <Text style={[wideType.link, { color: colors.secondary }]}>Not now</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  screen: { alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  badge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  title: { fontFamily: fonts.cormorantGaramondSemiBold, textAlign: "center" },
  line: { textAlign: "center", marginTop: 8 },
  button: {
    marginTop: 24,
    minWidth: 200,
    minHeight: 52,
    paddingHorizontal: 28,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { fontFamily: fonts.bodyFamilySemiBold, fontSize: 17, lineHeight: 24 },
  pressed: { opacity: 0.6 },
  notNow: { marginTop: 16, padding: 6 },
});
