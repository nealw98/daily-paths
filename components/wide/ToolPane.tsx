import React, { useCallback, useMemo, useRef } from "react";
import { JournalLockGate } from "../JournalLockGate";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import { layout, wideType } from "../../constants/theme";
import { pct, TOOL_COLUMN_FRACTION } from "../../constants/wideLayout";
import { useTheme } from "../../hooks/useTheme";
import { useJournalStorage, type JournalEntry } from "../../hooks/useJournalStorage";
import { getCategoryById, type EntryType } from "../../constants/journalCategories";
import { entryPreview } from "../../utils/journalEntryPayload";
import { useRememberedState, type PaneMemory } from "../../utils/paneMemory";
import { usePane, useExpandedRoute } from "../layout/PaneContext";
import { PaneExpandButton } from "../layout/PaneExpandButton";
import { BackLink } from "./BackLink";
import { EntryPane, confirmDiscard, forgetKeptDraft, type PaneMode } from "./EntryPane";

/**
 * A journaling tool (Journal, Gratitude, Spot Check, Nightly Review) in the
 * wide layout (SPEC §11). Today's entry for the type, dated, with
 * "Past entries ›" under it; that opens the type's past entries in the same
 * place, with "‹ Today's entry" back. A past entry opens read-only (Share,
 * Edit, Delete, "Write today's entry").
 *
 * In the wide Today's right pane it has Expand; as the full-screen
 * /hub/[type] route it has Back, or Collapse when Expand opened it.
 */
type View_ = "entry" | "past";

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });

/** The journaling tools on wide layouts, behind the journal lock (SPEC §13). */
export function ToolPane(props: { entryType: EntryType; memory?: PaneMemory }) {
  return (
    <JournalLockGate>
      <ToolPaneInner {...props} />
    </JournalLockGate>
  );
}

function ToolPaneInner({ entryType, memory }: { entryType: EntryType; memory?: PaneMemory }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pane = usePane();
  const expandedRoute = useExpandedRoute();
  const { entries, createEntry, updateEntry, deleteEntry } = useJournalStorage();
  const label = getCategoryById(entryType)?.label ?? "Journal";

  const [view, setView] = useRememberedState<View_>(memory, `tool.${entryType}.view`, "entry");
  const [mode, setModeState] = useRememberedState<PaneMode>(memory, `tool.${entryType}.mode`, {
    type: "new",
    entryType,
  });
  const setMode = (next: PaneMode) => {
    forgetKeptDraft(memory);
    setModeState(next);
  };

  const dirty = useRef(false);
  const setPaneDirty = pane?.setDirty;
  const onDirtyChange = useCallback(
    (d: boolean) => {
      dirty.current = d;
      setPaneDirty?.(d);
    },
    [setPaneDirty],
  );

  const past = useMemo(
    () =>
      entries
        .filter((e) => e.entry_type === entryType)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [entries, entryType],
  );

  const leaveScreen = () =>
    confirmDiscard(dirty.current, () => {
      forgetKeptDraft(memory);
      router.canGoBack() ? router.back() : router.navigate("/home");
    });
  // Cancel on today's entry: the pane goes back to the Reading; the screen goes back.
  const cancelNew = () => {
    if (!pane) return leaveScreen();
    confirmDiscard(dirty.current, () => {
      forgetKeptDraft(memory);
      onDirtyChange(false);
      pane.close?.();
    });
  };
  const expand = pane?.expand
    ? () => confirmDiscard(dirty.current, () => pane.expand?.())
    : undefined;

  const openPast = () => confirmDiscard(dirty.current, () => {
    if (mode.type !== "view") setMode({ type: "new", entryType });
    setView("past");
  });
  const openEntry = (entry: JournalEntry) => {
    setMode({ type: "view", entry });
    setView("entry");
  };
  const backToToday = () => {
    setMode({ type: "new", entryType });
    setView("entry");
  };

  const link = (text: string, onPress: () => void, style?: object) => (
    <Pressable onPress={onPress} accessibilityRole="link" hitSlop={8} style={[styles.link, style]}>
      <Text style={[wideType.link, { color: colors.secondary }]}>{text}</Text>
    </Pressable>
  );

  const topLeft =
    view === "past"
      ? link("‹ Today's entry", backToToday)
      : pane?.back
        ? link("‹ Back", () => confirmDiscard(dirty.current, () => {
            forgetKeptDraft(memory);
            onDirtyChange(false);
            pane.back?.();
          }))
      : !pane && !expandedRoute
        ? <BackLink onPress={leaveScreen} />
        : <View />;

  const selectedId = mode.type === "new" ? null : mode.entry.id;

  return (
    <View style={[styles.root, !pane && styles.screen, { backgroundColor: colors.surface, paddingTop: insets.top + 6 }]}>
      <View style={[styles.column, !pane && styles.screenColumn]}>
        <View style={styles.topBar}>
          {topLeft}
          <PaneExpandButton onPress={expand} onCollapse={leaveScreen} />
        </View>

        {view === "past" ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={[styles.pastContent, { paddingBottom: Math.max(insets.bottom, 20) }]}
            showsVerticalScrollIndicator={false}
          >
            <Text style={[wideType.smallCaps, styles.caps, { color: colors.secondary }]}>Past entries</Text>
            <Text style={[wideType.paneTitle, { color: colors.onSurface }]}>{label}</Text>
            {past.length === 0 ? (
              <Text style={[wideType.secondary, styles.empty, { color: colors.onSurfaceVariant }]}>
                Your entries will appear here.
              </Text>
            ) : (
              past.map((entry) => {
                const selected = entry.id === selectedId;
                return (
                  <Pressable
                    key={entry.id}
                    onPress={() => openEntry(entry)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={({ pressed }) => [
                      styles.pastRow,
                      {
                        backgroundColor: colors.surfaceContainerLowest,
                        borderColor: selected ? colors.secondary : colors.surfaceContainerHighest,
                        borderWidth: selected ? 1.5 : 1,
                      },
                      pressed && styles.dim,
                    ]}
                  >
                    <View style={styles.flex}>
                      <Text style={[wideType.smallCaps, { color: colors.secondary, letterSpacing: 0 }]}>
                        {shortDate(entry.created_at)}
                      </Text>
                      <Text style={[wideType.secondary, { color: colors.onSurface }]} numberOfLines={2}>
                        {entryPreview(entry)}
                      </Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={20} color={colors.secondary} />
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        ) : (
          <EntryPane
            mode={mode}
            onModeChange={setMode}
            onCreate={createEntry}
            onUpdate={updateEntry}
            onCancelNew={cancelNew}
            onWriteToday={() => setMode({ type: "new", entryType })}
            onDelete={async (entry) => {
              await deleteEntry(entry.id);
              setMode({ type: "new", entryType });
            }}
            onDirtyChange={onDirtyChange}
            memory={memory}
            footer={link("Past entries ›", openPast, styles.pastLink)}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, paddingHorizontal: 24 },
  // Full screen: one readable column in the middle.
  screen: { alignItems: "center" },
  column: { flex: 1, width: "100%" },
  screenColumn: { maxWidth: pct(TOOL_COLUMN_FRACTION) },
  caps: { textTransform: "uppercase" },
  dim: { opacity: 0.5 },
  topBar: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  link: { minHeight: 36, justifyContent: "center", alignSelf: "flex-start" },
  pastLink: { marginTop: 2 },
  pastContent: { gap: 10 },
  empty: { marginTop: 6 },
  pastRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: layout.borderRadius,
  },
});
