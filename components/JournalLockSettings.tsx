import React from "react";
import { Platform, StyleSheet, Switch, Text, TouchableOpacity, View, type StyleProp, type ViewStyle } from "react-native";
import { fonts } from "../constants/theme";
import { useTheme } from "../hooks/useTheme";
import { useJournalLock } from "../contexts/JournalLockContext";
import type { JournalLockAfter } from "../hooks/useSettings";

const LOCK_AFTER_OPTIONS: { id: JournalLockAfter; label: string }[] = [
  { id: "immediately", label: "Immediately" },
  { id: "1m", label: "1 minute" },
  { id: "5m", label: "5 minutes" },
];

/**
 * Settings' "Lock my notebook" card (SPEC §13). Turning it on or off asks the
 * phone to authenticate first; while it's on, "Ask again after" sets how long
 * the app may sit in the background before the journal locks again.
 */
export function JournalLockSettings({ cardStyle }: { cardStyle?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const lock = useJournalLock();
  const [busy, setBusy] = React.useState(false);

  const toggle = async (on: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      await lock.setEnabled(on);
    } finally {
      setBusy(false);
    }
  };

  const unavailable = !lock.capability.available && !lock.enabled;
  const noPasscodeNote =
    Platform.OS === "android" ? "Set a screen lock on your phone to use this." : "Set a passcode on your phone to use this.";

  return (
    <View style={[cardStyle, { backgroundColor: colors.surfaceContainerLowest }]}>
      <View style={styles.row}>
        <View style={styles.copy}>
          <Text style={[styles.title, { color: colors.deepTeal }]}>Lock my notebook</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Require {lock.capability.methodLabel} to open your notebook
          </Text>
        </View>
        <Switch
          value={lock.enabled}
          onValueChange={toggle}
          disabled={busy || unavailable}
          accessibilityLabel="Lock my notebook"
          trackColor={{ false: colors.surfaceContainerHighest, true: colors.primaryContainer }}
          thumbColor="#FFFFFF"
        />
      </View>

      {unavailable ? (
        <Text style={[styles.note, { color: colors.textSecondary }]}>{noPasscodeNote}</Text>
      ) : null}
      {lock.autoOffReason && !lock.enabled ? (
        <Text style={[styles.note, { color: colors.textSecondary }]}>{lock.autoOffReason}</Text>
      ) : null}

      {lock.enabled ? (
        <>
          <Text style={[styles.label, { color: colors.deepTeal }]}>Ask again after</Text>
          <View style={styles.options}>
            {LOCK_AFTER_OPTIONS.map((option) => {
              const selected = lock.lockAfter === option.id;
              return (
                <TouchableOpacity
                  key={option.id}
                  onPress={() => lock.setLockAfter(option.id)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[
                    styles.option,
                    { borderColor: colors.border },
                    selected && { backgroundColor: colors.deepTeal, borderColor: colors.deepTeal },
                  ]}
                >
                  <Text style={[styles.optionText, { color: selected ? colors.textOnAccent : colors.deepTeal }]}>
                    {option.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  copy: { flex: 1 },
  title: { fontFamily: fonts.bodyFamilySemiBold, fontSize: 16, lineHeight: 22 },
  subtitle: { fontFamily: fonts.bodyFamily, fontSize: 13, lineHeight: 18, marginTop: 2 },
  note: { fontFamily: fonts.bodyFamily, fontSize: 13, lineHeight: 18, marginTop: 10 },
  label: { fontFamily: fonts.bodyFamilySemiBold, fontSize: 14, lineHeight: 20, marginTop: 16, marginBottom: 10 },
  options: { flexDirection: "row", gap: 10 },
  option: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  optionText: { fontFamily: fonts.bodyFamilySemiBold, fontSize: 13 },
});
