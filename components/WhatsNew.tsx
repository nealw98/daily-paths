import React, { useEffect, useRef, useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import { useTheme } from "../hooks/useTheme";
import { useTypography } from "../hooks/useTypography";
import { fonts, layout } from "../constants/theme";
import { MODAL_ORIENTATIONS } from "../constants/modal";
import { WHATS_NEW } from "../constants/whatsNew";
import { markWhatsNewSeen, shouldShowWhatsNew } from "../utils/whatsNew";
import { useAnalytics } from "../utils/analytics";
import { SanctuaryButton } from "./ui/Sanctuary";

/** What a release adds (constants/whatsNew.ts), over the whole screen. */
export function WhatsNewScreen({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Modal
      supportedOrientations={MODAL_ORIENTATIONS}
      visible={visible}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <WhatsNewContent onClose={onClose} />
    </Modal>
  );
}

export function WhatsNewContent({ onClose }: { onClose: () => void }) {
  const { colors } = useTheme();
  const { typography } = useTypography();
  // Modals sit outside SideInsetGuard, so every edge is padded here.
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.surface,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <Text style={[styles.eyebrow, { color: colors.secondary }]}>
            What's new in {WHATS_NEW.version}
          </Text>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.onSurface }]}>
            {WHATS_NEW.title}
          </Text>
          <Text style={[typography.body, { color: colors.onSurfaceVariant }]}>{WHATS_NEW.intro}</Text>

          {WHATS_NEW.examples.map((example) => (
            <View key={example.title} style={styles.example} accessible>
              <Text style={[typography.bodySmall, { color: colors.onSurface }]}>{example.caption}</Text>
              {/* The card under a reading (ReadingScreen), as a picture: it doesn't open anything. */}
              <View style={[styles.card, { backgroundColor: colors.surfaceContainerHigh }]}>
                <View style={[styles.cardIcon, { backgroundColor: colors.surfaceContainerLowest }]}>
                  <MaterialIcons name={example.inApp ? "menu-book" : "language"} size={20} color={colors.secondary} />
                </View>
                <View style={styles.cardCopy}>
                  <Text style={[typography.bodySmall, styles.cardTitle, { color: colors.primaryContainer }]}>
                    {example.title}
                  </Text>
                  <Text style={[typography.label, { color: colors.onSurfaceVariant }]}>{example.subtitle}</Text>
                </View>
                <MaterialIcons name={example.inApp ? "chevron-right" : "north-east"} size={14} color={colors.secondary} />
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={[styles.column, styles.action]}>
        <SanctuaryButton label={WHATS_NEW.button} onPress={onClose} textStyle={{ color: colors.surface }} />
      </View>
    </View>
  );
}

/** Shows the screen once after an update. `ready`: the app is open and no other notice is up. */
export function WhatsNewGate({ ready }: { ready: boolean }) {
  const [due, setDue] = useState(false);
  const { trackModalShown } = useAnalytics();
  const tracked = useRef(false);
  const visible = due && ready;

  useEffect(() => {
    let active = true;
    void shouldShowWhatsNew.then((show) => {
      if (active) setDue(show);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!visible || tracked.current) return;
    tracked.current = true;
    trackModalShown("whats_new");
  }, [visible, trackModalShown]);

  return (
    <WhatsNewScreen
      visible={visible}
      onClose={() => {
        setDue(false);
        void markWhatsNewSeen();
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: "center", paddingVertical: 32 },
  column: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 24 },
  eyebrow: {
    marginBottom: 8,
    fontFamily: fonts.bodyFamilyBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  title: {
    marginBottom: 12,
    fontFamily: fonts.cormorantGaramondSemiBold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
  },
  example: { marginTop: 28, gap: 10 },
  card: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: layout.borderRadius, paddingVertical: 12, paddingHorizontal: 14 },
  cardIcon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  cardCopy: { flex: 1 },
  cardTitle: { fontFamily: fonts.bodyFamilySemiBold },
  action: { paddingTop: 12, paddingBottom: 20 },
});
