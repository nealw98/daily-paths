import React, { useEffect, useMemo, useRef } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import { fonts, layout, wideType } from "../../constants/theme";
import { useTheme } from "../../hooks/useTheme";
import { useTypography } from "../../hooks/useTypography";
import type { Prayer } from "../../constants/prayers";
import { PaneExpandButton } from "../layout/PaneExpandButton";

/**
 * Prayers in the wide Today's right pane (SPEC §11): the prayers list; tap
 * one and it opens in full in the same pane, with "‹ Prayers" back to the
 * list. Expand opens the Prayers tab (list and prayer side by side) on the
 * same prayer. Writing and editing prayers stay in the Prayers tab.
 * PrayersScreen owns the data and passes it in.
 */
type Item = Prayer & { personal: boolean };

const paragraphs = (text: string) => text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

export function PrayersPane({
  builtInPrayers,
  personalPrayers,
  openId,
  onOpen,
  onViewed,
  onShare,
}: {
  builtInPrayers: Prayer[];
  personalPrayers: Prayer[];
  openId: string | null;
  onOpen: (id: string | null) => void;
  onViewed: (prayer: Prayer) => void;
  onShare: (prayer: Prayer) => void;
}) {
  const { colors } = useTheme();
  const { typography } = useTypography();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const listScroll = useRef(0);
  const listRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const items: Item[] = useMemo(
    () => [
      ...personalPrayers.map((p) => ({ ...p, personal: true })),
      ...builtInPrayers.map((p) => ({ ...p, personal: false })),
    ],
    [personalPrayers, builtInPrayers],
  );
  const open = openId ? items.find((p) => p.id === openId) ?? null : null;

  useEffect(() => {
    if (open) onViewed(open);
  }, [open?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Back to the list where it was left.
  useEffect(() => {
    if (!open) requestAnimationFrame(() => listRef.current?.scrollTo({ y: listScroll.current, animated: false }));
  }, [open]);

  const expand = () =>
    router.navigate({ pathname: "/(tabs)/prayers", params: open ? { prayerId: open.id } : {} });

  const card = [
    styles.card,
    { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.surfaceContainerHighest },
  ];
  const size = typography.body.fontSize;

  return (
    <View style={[styles.root, { backgroundColor: colors.surface, paddingTop: insets.top + 6 }]}>
      <View style={styles.topBar}>
        {open ? (
          <Pressable onPress={() => onOpen(null)} accessibilityRole="button" hitSlop={8} style={styles.link}>
            <Text style={[wideType.link, { color: colors.secondary }]}>‹ Prayers</Text>
          </Pressable>
        ) : (
          <Text style={[wideType.screenTitle, { color: colors.onSurface }]}>Prayers</Text>
        )}
        <PaneExpandButton onPress={expand} />
      </View>

      {open ? (
        <ScrollView
          key={open.id}
          style={styles.flex}
          contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 20) }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={[card, styles.prayerCard]}>
            <View style={styles.header}>
              <View style={styles.flex}>
                {open.personal ? (
                  <Text style={[wideType.smallCaps, styles.caps, { color: colors.secondary }]}>Your prayer</Text>
                ) : null}
                <Text style={[wideType.paneTitle, styles.title, { color: colors.onSurface }]}>{open.title}</Text>
              </View>
              <Pressable
                onPress={() => onShare(open)}
                accessibilityRole="button"
                accessibilityLabel="Share"
                style={[
                  styles.iconButton,
                  { borderColor: colors.surfaceContainerHighest, backgroundColor: colors.surfaceContainerLowest },
                ]}
              >
                <MaterialIcons name={Platform.OS === "ios" ? "ios-share" : "share"} size={17} color={colors.primary} />
              </Pressable>
            </View>
            <View style={styles.stanzas}>
              {paragraphs(open.text).map((p, i) => (
                <Text
                  key={i}
                  style={{
                    fontFamily: fonts.loraRegular,
                    fontSize: size,
                    lineHeight: Math.round(size * 1.7),
                    color: colors.onSurface,
                  }}
                >
                  {p}
                </Text>
              ))}
            </View>
            {open.source ? (
              <Text style={[wideType.secondary, { color: colors.onSurfaceVariant }]}>{open.source}</Text>
            ) : null}
          </View>
        </ScrollView>
      ) : (
        <ScrollView
          ref={listRef}
          style={styles.flex}
          contentContainerStyle={[styles.content, styles.list, { paddingBottom: Math.max(insets.bottom, 20) }]}
          onScroll={(e) => {
            listScroll.current = e.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={64}
          showsVerticalScrollIndicator={false}
        >
          {items.map((item, i) => {
            const firstBuiltin = !item.personal && (i === 0 || items[i - 1].personal);
            return (
              <React.Fragment key={item.id}>
                {/* Headings only when there are prayers of your own to tell apart (as in the Prayers tab). */}
                {personalPrayers.length > 0 && (i === 0 || firstBuiltin) ? (
                  <Text style={[wideType.smallCaps, styles.caps, styles.heading, { color: colors.onSurfaceVariant }]}>
                    {item.personal ? "Your prayers" : "Daily prayers"}
                  </Text>
                ) : null}
                <Pressable
                  onPress={() => onOpen(item.id)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.row,
                    { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.surfaceContainerHighest },
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.flex}>
                    <Text style={[wideType.row, { color: colors.onSurface }]}>{item.title}</Text>
                    <Text style={[wideType.secondary, { color: colors.onSurfaceVariant }]} numberOfLines={2}>
                      {item.text.replace(/\s+/g, " ").trim()}
                    </Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={22} color={colors.secondary} />
                </Pressable>
              </React.Fragment>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, paddingHorizontal: 24 },
  caps: { textTransform: "uppercase" },
  pressed: { opacity: 0.8 },
  topBar: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  link: { minHeight: 36, justifyContent: "center" },
  content: { maxWidth: 680 },
  list: { gap: 8 },
  heading: { marginTop: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: layout.borderRadius,
  },
  card: {
    borderWidth: 1,
    borderRadius: layout.borderRadiusLarge,
    shadowColor: "#214743",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  prayerCard: { paddingTop: 26, paddingHorizontal: 30, paddingBottom: 26, gap: 18 },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  title: { marginTop: 4 },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stanzas: { gap: 14 },
});
