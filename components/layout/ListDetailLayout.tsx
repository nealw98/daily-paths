// List-detail container for the wide Today (SPEC §11), copied from Sober
// Dailies: a fixed-width list pane, a hairline divider and a flexible detail
// pane. Purely presentational: the caller decides when to use it
// (useWideLayout) and owns the selection, because that is where fold and
// rotate continuity lives.
import React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "../../hooks/useTheme";

export const LIST_PANE_WIDTH = 380;

export function ListDetailLayout({
  list,
  detail,
  listWidth = LIST_PANE_WIDTH,
  style,
}: {
  list: React.ReactNode;
  /** The open item's content. */
  detail: React.ReactNode;
  listWidth?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, style]}>
      <View style={[styles.list, { width: listWidth, borderRightColor: colors.outlineVariant }]}>{list}</View>
      <View style={styles.detail}>{detail}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: "row" },
  list: { borderRightWidth: StyleSheet.hairlineWidth },
  detail: { flex: 1, minWidth: 0 },
});
