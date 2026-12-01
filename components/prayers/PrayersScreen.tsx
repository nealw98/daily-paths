import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Share,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { Ionicons, MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useTheme } from "../../hooks/useTheme";
import { useTypography } from "../../hooks/useTypography";
import { useAnalytics } from "../../utils/analytics";
import { usePersonalPrayers, type PersonalPrayer } from "../../hooks/usePersonalPrayers";
import { useJournalStorage } from "../../hooks/useJournalStorage";
import type { EntryType } from "../../constants/journalCategories";
import { fonts, typography as staticTypography } from "../../constants/theme";
import { PRAYERS, type Prayer } from "../../constants/prayers";
import { TealHeader } from "../shared/TealHeader";
import { PageTitle } from "../ui/PageTitle";
import { JournalCategoryPicker } from "../journal/JournalCategoryPicker";
import { JournalEntryEditor } from "../journal/JournalEntryEditor";
import { FieldShell, SanctuaryButton, SanctuaryCard } from "../ui/Sanctuary";
import { notifyUserDataChanged } from "../../lib/syncEvents";
import { useWideLayout } from "../../hooks/useLayoutMode";
import { useAppDate } from "../../contexts/AppDateContext";
import { getPrayerForDate } from "../../utils/prayerOfTheDay";
import { PrayersWide, type PrayerKind } from "../wide/PrayersWide";
import { usePaneMemory } from "../../utils/paneMemory";
import { usePane } from "../layout/PaneContext";
import { PaneExpandButton } from "../layout/PaneExpandButton";
import { CONTENT_MAX_FONT_MULTIPLIER } from "../../constants/fontScaling";
import { TextSizeButton } from "../TextSizeButton";
import { useJournalLock } from "../../contexts/JournalLockContext";
import { useTabsInRail } from "../layout/SideInsetGuard";

const BUILTIN_PRAYER_OVERRIDES_KEY = "@daily_paths_builtin_prayer_overrides_v1";
const HIDDEN_BUILTIN_PRAYERS_KEY = "@daily_paths_hidden_builtin_prayers_v1";

type BuiltInPrayerOverride = {
  title: string;
  text: string;
};

export const PrayersScreen: React.FC = () => {
  const { colors } = useTheme();
  const { typography } = useTypography();
  const journalLock = useJournalLock();
  const tabsInRail = useTabsInRail();
  const { trackPrayerViewed } = useAnalytics();
  const { prayers: personalPrayers, addPrayer, updatePrayer, deletePrayer } = usePersonalPrayers();
  const { createEntry } = useJournalStorage();
  const [expandedPrayer, setExpandedPrayer] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  // A prayer being written stays in state while locked, and shows again on unlock.
  const addFormOpen = showAddForm && !journalLock.locked;
  const [showJournalPicker, setShowJournalPicker] = useState(false);
  const [journalEntryType, setJournalEntryType] = useState<EntryType | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newText, setNewText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingKind, setEditingKind] = useState<"personal" | "builtin" | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editText, setEditText] = useState("");
  const [builtinOverrides, setBuiltinOverrides] = useState<Record<string, BuiltInPrayerOverride>>({});
  const [hiddenBuiltinPrayerIds, setHiddenBuiltinPrayerIds] = useState<string[]>([]);
  const scrollRef = useRef<any>(null);
  const wide = useWideLayout();
  // Keeps the wide layout's selection and form across a rotate or fold.
  const paneMemory = usePaneMemory();
  const { today } = useAppDate();
  const prayerOfTheDay = useMemo(() => getPrayerForDate(today), [today]);
  // Set when the wide Today shows Prayers in its right pane (SPEC §11):
  // then it is the phone Prayers page (accordion list), not the two panes.
  const pane = usePane();
  const insets = useSafeAreaInsets();

  // Opened from Today's prayer card with ?prayerId=… : open that prayer.
  const { prayerId } = useLocalSearchParams<{ prayerId?: string }>();
  useEffect(() => {
    if (prayerId) setExpandedPrayer(prayerId);
  }, [prayerId]);

  // Prayer text (reading or writing it) follows the Text Size setting
  // (SPEC §12); titles, previews and the action labels below stay fixed.
  const content = typography.content;

  // Sizing for Edit/Delete/Cancel/Save labels.
  const actionTextStyle = useMemo(
    () => ({
      fontSize: typography.bodySmallFontSize,
      lineHeight: typography.bodySmallLineHeight,
    }),
    [typography.bodySmallFontSize, typography.bodySmallLineHeight]
  );

  useEffect(() => {
    (async () => {
      try {
        const [rawOverrides, rawHidden] = await Promise.all([
          AsyncStorage.getItem(BUILTIN_PRAYER_OVERRIDES_KEY),
          AsyncStorage.getItem(HIDDEN_BUILTIN_PRAYERS_KEY),
        ]);

        if (rawOverrides) {
          setBuiltinOverrides(JSON.parse(rawOverrides));
        }
        if (rawHidden) {
          setHiddenBuiltinPrayerIds(JSON.parse(rawHidden));
        }
      } catch (error) {
        console.warn("Failed to load built-in prayer preferences", error);
      }
    })();
  }, []);

  const builtInPrayers = useMemo(
    () =>
      PRAYERS.filter((prayer) => !hiddenBuiltinPrayerIds.includes(prayer.id)).map((prayer) => ({
        ...prayer,
        ...(builtinOverrides[prayer.id] ?? {}),
      })),
    [builtinOverrides, hiddenBuiltinPrayerIds]
  );

  /** Render prayer text with bold phrases (e.g. "Just for today", "Just for tonight") */
  const renderPrayerText = (text: string, boldPhrases: string[]) => {
    if (boldPhrases.length === 0) return text;

    const pattern = new RegExp(`(${boldPhrases.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
    const parts = text.split(pattern);

    return parts.map((part, i) => {
      const isBold = boldPhrases.some(p => p.toLowerCase() === part.toLowerCase());
      if (isBold) {
        return (
          <Text key={i} style={{ fontFamily: fonts.bodyFamilyBold, fontWeight: "700" }}>
            {part}
          </Text>
        );
      }
      return part;
    });
  };

  const getPrayerPreview = (text: string) =>
    text
      .replace(/\s+/g, " ")
      .trim();

  const renderPrayer = (prayer: Prayer) => {
    const isExpanded = expandedPrayer === prayer.id;
    const isEditing = editingKind === "builtin" && editingId === prayer.id;

    const boldPhrases: string[] = [];

    return (
      <SanctuaryCard
        key={prayer.id}
        tone="lowest"
        style={styles.prayerSection}
        contentStyle={styles.prayerSectionContent}
        elevated
      >
        <TouchableOpacity
          style={styles.prayerHeader}
          onPress={() => {
            const expanding = !isExpanded;
            setExpandedPrayer(expanding ? prayer.id : null);
            if (expanding) {
              trackPrayerViewed(prayer.id, prayer.title);
            }
          }}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.prayerTitle,
              typography.h3,
              {
                fontFamily: fonts.bodyFamilySemiBold,
                fontSize: typography.bodySmallFontSize + 2,
                lineHeight: Math.round((typography.bodySmallFontSize + 2) * (22 / 17)),
                color: colors.onSurface,
              },
            ]}
          >
            {prayer.title}
          </Text>
          <Ionicons
            name={isExpanded ? "chevron-down" : "chevron-forward"}
            size={20}
            color={colors.onSurfaceVariant}
          />
        </TouchableOpacity>

        {!isExpanded && (
          <Text
            style={[
              styles.prayerPreview,
              { color: colors.onSurfaceVariant, fontSize: typography.bodySmall.fontSize + 1, lineHeight: typography.bodySmall.lineHeight + 1 },
            ]}
            numberOfLines={2}
          >
            {renderPrayerText(getPrayerPreview(prayer.text), boldPhrases)}
          </Text>
        )}

        {isExpanded && !isEditing && (
          <View style={styles.prayerBody}>
            {prayer.text.split("\n\n").map((stanza, i) => (
              <Text
                key={i}
                maxFontSizeMultiplier={CONTENT_MAX_FONT_MULTIPLIER}
                style={[
                  styles.prayerText,
                  i > 0 && { marginTop: Math.round(content.bodySmall.fontSize * 0.85) },
                  { color: colors.onSurfaceVariant, fontSize: content.bodySmall.fontSize + 1, lineHeight: content.bodySmall.lineHeight + 1 },
                ]}
              >
                {renderPrayerText(stanza, boldPhrases)}
              </Text>
            ))}
          </View>
        )}

        {isEditing && (
          <View style={styles.formContainer}>
            <FieldShell style={styles.inputShell}>
              <TextInput
                style={[styles.titleInput, { color: colors.text, fontSize: typography.bodyLargeFontSize }]}
                value={editTitle}
                onChangeText={setEditTitle}
                placeholder="Prayer title"
                placeholderTextColor={colors.textSecondary + "99"}
              />
            </FieldShell>
            <FieldShell style={styles.inputShell}>
              <TextInput
                style={[styles.bodyInput, { color: colors.text, fontSize: content.bodySmallFontSize, lineHeight: Math.round(content.bodySmallFontSize * 1.625) }]}
                value={editText}
                onChangeText={setEditText}
                placeholder="Prayer text"
                placeholderTextColor={colors.textSecondary + "99"}
                multiline
                textAlignVertical="top"
              />
            </FieldShell>
            <View style={styles.formActions}>
              <TouchableOpacity
                onPress={() => handleDeleteBuiltin(prayer)}
                activeOpacity={0.8}
                style={[styles.personalActionButton, { borderColor: colors.ghostBorder, backgroundColor: colors.surface }]}
              >
                <Text style={[styles.personalActionText, actionTextStyle, { color: colors.danger }]}>Delete</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCancelEdit}
                activeOpacity={0.8}
                style={[styles.personalActionButton, { borderColor: colors.ghostBorder, backgroundColor: colors.surface }]}
              >
                <Text style={[styles.personalActionText, actionTextStyle, { color: colors.primaryContainer }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveEdit}
                disabled={!editTitle.trim() || !editText.trim()}
                activeOpacity={0.8}
                style={[styles.personalActionButton, { borderColor: colors.ghostBorder, backgroundColor: colors.surface }]}
              >
                <Text style={[styles.personalActionText, actionTextStyle, { color: !editTitle.trim() || !editText.trim() ? colors.outlineVariant : colors.primaryContainer }]}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {isExpanded && !isEditing && (
          <View style={styles.personalActions}>
            <TouchableOpacity
              onPress={() => handleSharePrayer(prayer)}
              activeOpacity={0.8}
              style={[styles.personalActionButton, styles.personalActionButtonRow, { borderColor: colors.ghostBorder, backgroundColor: colors.surface }]}
            >
              <MaterialIcons
                name={Platform.OS === "ios" ? "ios-share" : "share"}
                size={typography.bodySmallFontSize + 2}
                color={colors.primaryContainer}
                style={styles.shareIcon}
              />
              <Text style={[styles.personalActionText, actionTextStyle, { color: colors.primaryContainer }]}>Share</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleStartEdit(prayer, "builtin")}
              activeOpacity={0.8}
              style={[styles.personalActionButton, { borderColor: colors.ghostBorder, backgroundColor: colors.surface }]}
            >
              <Text style={[styles.personalActionText, actionTextStyle, { color: colors.primaryContainer }]}>Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleDeleteBuiltin(prayer)}
              activeOpacity={0.8}
              style={[styles.personalActionButton, { borderColor: colors.ghostBorder, backgroundColor: colors.surface }]}
            >
              <Text style={[styles.personalActionText, actionTextStyle, { color: colors.danger }]}>Delete</Text>
            </TouchableOpacity>
          </View>
        )}
      </SanctuaryCard>
    );
  };

  const handleStartEdit = (
    prayer: Pick<Prayer, "id" | "title" | "text">,
    kind: "personal" | "builtin"
  ) => {
    setEditingKind(kind);
    setEditingId(prayer.id);
    setEditTitle(prayer.title);
    setEditText(prayer.text);
    setExpandedPrayer(prayer.id);
  };

  const handleSaveEdit = async () => {
    if (!editingId || !editTitle.trim() || !editText.trim()) return;
    if (editingKind === "builtin") {
      const nextOverrides = {
        ...builtinOverrides,
        [editingId]: {
          title: editTitle.trim(),
          text: editText.trim(),
        },
      };
      setBuiltinOverrides(nextOverrides);
      await AsyncStorage.setItem(BUILTIN_PRAYER_OVERRIDES_KEY, JSON.stringify(nextOverrides));
      notifyUserDataChanged();
    } else {
      await updatePrayer(editingId, editTitle, editText);
    }
    setEditingKind(null);
    setEditingId(null);
    setEditTitle("");
    setEditText("");
  };

  const handleCancelEdit = () => {
    setEditingKind(null);
    setEditingId(null);
    setEditTitle("");
    setEditText("");
  };

  const handleDelete = (prayer: PersonalPrayer) => {
    Alert.alert("Delete Prayer?", `Remove "${prayer.title}"? This cannot be undone.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deletePrayer(prayer.id);
          if (expandedPrayer === prayer.id) setExpandedPrayer(null);
          if (editingId === prayer.id) handleCancelEdit();
        },
      },
    ]);
  };

  const handleDeleteBuiltin = (prayer: Prayer) => {
    Alert.alert("Delete Prayer?", `Remove "${prayer.title}"? This cannot be undone.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          const nextHidden = [...new Set([...hiddenBuiltinPrayerIds, prayer.id])];
          setHiddenBuiltinPrayerIds(nextHidden);
          await AsyncStorage.setItem(HIDDEN_BUILTIN_PRAYERS_KEY, JSON.stringify(nextHidden));
          notifyUserDataChanged();
          if (expandedPrayer === prayer.id) setExpandedPrayer(null);
          if (editingId === prayer.id) handleCancelEdit();
        },
      },
    ]);
  };

  const handleSharePrayer = async (
    prayer: Pick<Prayer, "title" | "text">
  ) => {
    const message = [
      prayer.title,
      "",
      prayer.text,
      "",
      "-----",
      "Shared from Daily Paths",
    ].join("\n");
    try {
      await Share.share({ message });
    } catch (err) {
      console.error("Error sharing prayer:", err);
    }
  };

  const handleSaveNew = async () => {
    if (!newTitle.trim() || !newText.trim()) return;
    await addPrayer(newTitle, newText);
    setNewTitle("");
    setNewText("");
    setShowAddForm(false);
  };

  const renderPersonalPrayer = (prayer: PersonalPrayer) => {
    const isExpanded = expandedPrayer === prayer.id;
    const isEditing = editingKind === "personal" && editingId === prayer.id;

    return (
      <SanctuaryCard
        key={prayer.id}
        tone="lowest"
        style={styles.prayerSection}
        contentStyle={styles.prayerSectionContent}
        elevated
      >
        <TouchableOpacity
          style={styles.prayerHeader}
          onPress={() => {
            if (isEditing) handleCancelEdit();
            setExpandedPrayer(isExpanded ? null : prayer.id);
          }}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.prayerTitle,
              typography.h3,
              {
                fontFamily: fonts.bodyFamilySemiBold,
                fontSize: typography.bodySmallFontSize + 2,
                lineHeight: Math.round((typography.bodySmallFontSize + 2) * (22 / 17)),
                color: colors.onSurface,
              },
            ]}
          >
            {prayer.title}
          </Text>
          <Ionicons
            name={isExpanded ? "chevron-down" : "chevron-forward"}
            size={20}
            color={colors.onSurfaceVariant}
          />
        </TouchableOpacity>

        {!isExpanded && (
          <Text
            style={[
              styles.prayerPreview,
              { color: colors.onSurfaceVariant, fontSize: typography.bodySmall.fontSize + 1, lineHeight: typography.bodySmall.lineHeight + 1 },
            ]}
            numberOfLines={2}
          >
            {getPrayerPreview(prayer.text)}
          </Text>
        )}

        {isExpanded && !isEditing && (
          <View style={styles.prayerBody}>
            {prayer.text.split("\n\n").map((stanza, i) => (
              <Text
                key={i}
                maxFontSizeMultiplier={CONTENT_MAX_FONT_MULTIPLIER}
                style={[
                  styles.prayerText,
                  i > 0 && { marginTop: Math.round(content.bodySmall.fontSize * 0.85) },
                  { color: colors.onSurfaceVariant, fontSize: content.bodySmall.fontSize + 1, lineHeight: content.bodySmall.lineHeight + 1 },
                ]}
              >
                {stanza}
              </Text>
            ))}
          </View>
        )}

        {isEditing && (
          <View style={styles.formContainer}>
            <FieldShell style={styles.inputShell}>
              <TextInput
                style={[styles.titleInput, { color: colors.text, fontSize: typography.bodyLargeFontSize }]}
                value={editTitle}
                onChangeText={setEditTitle}
                placeholder="Prayer title"
                placeholderTextColor={colors.textSecondary + "99"}
              />
            </FieldShell>
            <FieldShell style={styles.inputShell}>
              <TextInput
                style={[styles.bodyInput, { color: colors.text, fontSize: content.bodySmallFontSize, lineHeight: Math.round(content.bodySmallFontSize * 1.625) }]}
                value={editText}
                onChangeText={setEditText}
                placeholder="Prayer text"
                placeholderTextColor={colors.textSecondary + "99"}
                multiline
                textAlignVertical="top"
              />
            </FieldShell>
            <View style={styles.formActions}>
              <TouchableOpacity
                onPress={() => handleDelete(prayer)}
                activeOpacity={0.8}
                style={[styles.personalActionButton, { borderColor: colors.ghostBorder, backgroundColor: colors.surface }]}
              >
                <Text style={[styles.personalActionText, actionTextStyle, { color: colors.danger }]}>Delete</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCancelEdit}
                activeOpacity={0.8}
                style={[styles.personalActionButton, { borderColor: colors.ghostBorder, backgroundColor: colors.surface }]}
              >
                <Text style={[styles.personalActionText, actionTextStyle, { color: colors.primaryContainer }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveEdit}
                disabled={!editTitle.trim() || !editText.trim()}
                activeOpacity={0.8}
                style={[styles.personalActionButton, { borderColor: colors.ghostBorder, backgroundColor: colors.surface }]}
              >
                <Text style={[styles.personalActionText, actionTextStyle, { color: !editTitle.trim() || !editText.trim() ? colors.outlineVariant : colors.primaryContainer }]}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {isExpanded && !isEditing && (
          <View style={styles.personalActions}>
            <TouchableOpacity
              onPress={() => handleSharePrayer(prayer)}
              activeOpacity={0.8}
              style={[styles.personalActionButton, styles.personalActionButtonRow, { borderColor: colors.ghostBorder, backgroundColor: colors.surface }]}
            >
              <MaterialIcons
                name={Platform.OS === "ios" ? "ios-share" : "share"}
                size={typography.bodySmallFontSize + 2}
                color={colors.primaryContainer}
                style={styles.shareIcon}
              />
              <Text style={[styles.personalActionText, actionTextStyle, { color: colors.primaryContainer }]}>Share</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleStartEdit(prayer, "personal")}
              activeOpacity={0.8}
              style={[styles.personalActionButton, { borderColor: colors.ghostBorder, backgroundColor: colors.surface }]}
            >
              <Text style={[styles.personalActionText, actionTextStyle, { color: colors.primaryContainer }]}>Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleDelete(prayer)}
              activeOpacity={0.8}
              style={[styles.personalActionButton, { borderColor: colors.ghostBorder, backgroundColor: colors.surface }]}
            >
              <Text style={[styles.personalActionText, actionTextStyle, { color: colors.danger }]}>Delete</Text>
            </TouchableOpacity>
          </View>
        )}
      </SanctuaryCard>
    );
  };

  // Wide: the two-column layout, on the Prayers tab or expanded from Today's
  // pane. Unexpanded in Today's pane: the phone page, with Expand.
  if (wide && (!pane || pane.expanded) && !journalEntryType) {
    // Saves an edit from the wide layout's form (the phone uses the inline
    // editor's state and handleSaveEdit).
    const saveWideEdit = async (kind: PrayerKind, id: string, title: string, text: string) => {
      if (kind === "builtin") {
        const nextOverrides = { ...builtinOverrides, [id]: { title: title.trim(), text: text.trim() } };
        setBuiltinOverrides(nextOverrides);
        await AsyncStorage.setItem(BUILTIN_PRAYER_OVERRIDES_KEY, JSON.stringify(nextOverrides));
        notifyUserDataChanged();
      } else {
        await updatePrayer(id, title, text);
      }
    };
    return (
      <PrayersWide
        builtInPrayers={builtInPrayers}
        personalPrayers={personalPrayers}
        initialPrayerId={prayerId}
        memory={paneMemory}
        prayerOfTheDayId={prayerOfTheDay?.id}
        onViewed={(prayer) => trackPrayerViewed(prayer.id, prayer.title)}
        onShare={handleSharePrayer}
        onAdd={addPrayer}
        onUpdate={saveWideEdit}
        onDelete={(kind, prayer) =>
          kind === "builtin" ? handleDeleteBuiltin(prayer) : handleDelete(prayer as PersonalPrayer)
        }
      />
    );
  }

  if (journalEntryType) {
    return (
      <JournalEntryEditor
        key={journalEntryType}
        entryType={journalEntryType}
        navigateToNotebookAfterSave
        onSave={async (entryType, content, structuredContent) => {
          await createEntry(entryType, content, structuredContent);
          setJournalEntryType(null);
        }}
        onCancel={() => setJournalEntryType(null)}
        onSwitchEntryType={setJournalEntryType}
      />
    );
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.surface }]}
      edges={[]}
    >
      {/* Teal Gradient Header; in Today's pane, just its Expand. */}
      {pane ? (
        <View style={[styles.paneHeader, { paddingTop: insets.top + 6 }]}>
          <TextSizeButton />
          <View style={styles.paneHeaderGap} />
          <PaneExpandButton />
        </View>
      ) : (
        <TealHeader rightAction={<TextSizeButton variant={tabsInRail ? "page" : "teal"} />} />
      )}
      <PageTitle title="Prayers" subtitle="Essential prayers for your daily program" size="lg" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
      <KeyboardAwareScrollView
        ref={scrollRef}
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        bottomOffset={24}
        extraKeyboardSpace={24}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        {/* Add New Prayer */}
        <SanctuaryCard
          tone="lowest"
          style={[styles.prayerSection, addFormOpen && styles.prayerSectionNoMargin]}
          contentStyle={styles.prayerSectionContent}
          elevated
        >
          <TouchableOpacity
            style={styles.prayerHeader}
            onPress={async () => {
              const opening = !showAddForm;
              // Writing your own prayer is private: unlock first (SPEC §13).
              if (opening && journalLock.locked && !(await journalLock.unlock())) return;
              setShowAddForm(opening);
              if (!opening) {
                setNewTitle("");
                setNewText("");
              }
            }}
            activeOpacity={0.7}
          >
            <View style={styles.addPrayerLeft}>
              <Ionicons name="add" size={16} color={colors.onSurfaceVariant} style={{ marginRight: 6 }} />
              <Text
                style={[
                  styles.prayerTitle,
                  {
                    color: colors.onSurfaceVariant,
                    fontSize: typography.bodySmallFontSize,
                    lineHeight: typography.bodySmallLineHeight,
                    fontFamily: fonts.bodyFamilyMedium,
                    fontWeight: undefined,
                    letterSpacing: 0.3,
                  },
                ]}
              >
                Create a new prayer
              </Text>
            </View>
            <Ionicons
              name={showAddForm ? "chevron-up" : "chevron-down"}
              size={16}
              color={colors.onSurfaceVariant}
            />
          </TouchableOpacity>

          {addFormOpen && (
            <View style={styles.formContainer}>
              <FieldShell style={styles.inputShell}>
                <TextInput
                  style={[styles.titleInput, { color: colors.text, fontSize: typography.bodyLargeFontSize }]}
                  value={newTitle}
                  onChangeText={setNewTitle}
                  placeholder="Prayer title"
                  placeholderTextColor={colors.textSecondary + "99"}
                />
              </FieldShell>
              <FieldShell style={styles.inputShell}>
                <TextInput
                  style={[styles.bodyInput, { color: colors.text, fontSize: content.bodySmallFontSize, lineHeight: Math.round(content.bodySmallFontSize * 1.625) }]}
                  value={newText}
                  onChangeText={setNewText}
                  placeholder="Prayer text"
                  placeholderTextColor={colors.textSecondary + "99"}
                  multiline
                  textAlignVertical="top"
                />
              </FieldShell>
            </View>
          )}
        </SanctuaryCard>
        {addFormOpen && (
          <View style={styles.prayerActionsRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => { setNewTitle(""); setNewText(""); setShowAddForm(false); }}
              style={[styles.prayerFooterCancel, { borderColor: colors.onSurfaceVariant }]}
            >
              <Text style={[styles.prayerFooterCancelText, { color: colors.onSurfaceVariant }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleSaveNew}
              disabled={!newTitle.trim() || !newText.trim()}
              style={[
                styles.prayerFooterSave,
                { backgroundColor: colors.primaryContainer },
                (!newTitle.trim() || !newText.trim()) && styles.prayerFooterSaveDisabled,
              ]}
            >
              <Ionicons name="checkmark" size={14} color={colors.onPrimary} />
              <Text style={[styles.prayerFooterSaveText, { color: colors.onPrimary }]}>Save</Text>
            </TouchableOpacity>
          </View>
        )}

        {personalPrayers.length > 0 ? (
          <Text style={[styles.sectionEyebrow, { color: colors.onSurfaceVariant }]}>
            My Prayers
          </Text>
        ) : null}
        {/* Your own prayers are private (SPEC §13): one row stands in for them while locked. */}
        {journalLock.locked ? (
          personalPrayers.length > 0 ? (
            <SanctuaryCard tone="lowest" style={styles.prayerSection} contentStyle={styles.prayerSectionContent} elevated>
              <TouchableOpacity
                style={styles.prayerHeader}
                onPress={() => journalLock.unlock()}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Your prayers. Unlock"
              >
                <View style={styles.addPrayerLeft}>
                  <Ionicons name="lock-closed-outline" size={16} color={colors.onSurfaceVariant} style={{ marginRight: 8 }} />
                  <Text style={[styles.prayerTitle, { color: colors.onSurface, fontFamily: fonts.bodyFamilySemiBold, fontSize: 16 }]}>
                    Your prayers · <Text style={{ color: colors.secondary }}>Unlock</Text>
                  </Text>
                </View>
              </TouchableOpacity>
            </SanctuaryCard>
          ) : null
        ) : (
          personalPrayers.map(renderPersonalPrayer)
        )}

        <Text style={[styles.sectionEyebrow, { color: colors.onSurfaceVariant }]}>
          Daily Prayers
        </Text>
        {builtInPrayers.map(renderPrayer)}
        <View style={{ height: 100 }} />
      </KeyboardAwareScrollView>
      </KeyboardAvoidingView>
      <JournalCategoryPicker
        visible={showJournalPicker}
        onSelect={(entryType) => {
          setShowJournalPicker(false);
          setJournalEntryType(entryType);
        }}
        onClose={() => setShowJournalPicker(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  paneHeader: { flexDirection: "row", justifyContent: "flex-end", paddingHorizontal: 20 },
  paneHeaderGap: { width: 8 },
  container: {
    flex: 1,
  },
  headerAdd: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  prayerSection: {
    marginBottom: 20,
  },
  prayerSectionNoMargin: {
    marginBottom: 0,
  },
  sectionEyebrow: {
    fontFamily: fonts.labelFamily,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginTop: 16,
    marginBottom: 10,
    paddingLeft: 4,
  },
  prayerSectionContent: {
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 18,
  },
  prayerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 6,
    paddingBottom: 4,
  },
  prayerTitle: {
    flex: 1,
    paddingRight: 12,
    includeFontPadding: false,
  },
  prayerPreview: {
    ...staticTypography.bodyLarge,
    fontFamily: fonts.bodyFamilyMedium,
    marginTop: 6,
  },
  prayerBody: {
    paddingTop: 4,
    paddingBottom: 8,
  },
  prayerText: {
    ...staticTypography.bodyLarge,
    fontFamily: fonts.bodyFamilyMedium,
  },
  personalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 14,
  },
  personalActionButton: {
    minHeight: 36,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  personalActionButtonRow: {
    flexDirection: "row",
  },
  personalActionText: {
    fontFamily: fonts.bodyFamilySemiBold,
  },
  shareIcon: {
    marginRight: 6,
    marginTop: Platform.OS === "ios" ? -1 : 0,
  },
  addPrayerLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  formContainer: {
    gap: 12,
  },
  inputShell: {
    paddingVertical: 8,
    backgroundColor: "#dfe8e4",
  },
  titleInput: {
    fontFamily: fonts.bodyFamilyRegular,
  },
  bodyInput: {
    fontFamily: fonts.bodyFamilyRegular,
    minHeight: 120,
  },
  formActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
  },
  prayerActionsRow: {
    paddingHorizontal: 18,
    marginTop: 10,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  prayerFooterCancel: {
    borderRadius: 10,
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingHorizontal: 22,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  prayerFooterCancelText: {
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 14,
    lineHeight: 18,
  },
  prayerFooterSave: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  prayerFooterSaveDisabled: {
    opacity: 0.55,
  },
  prayerFooterSaveText: {
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 14,
    lineHeight: 18,
  },
  formButton: {
    minWidth: 120,
  },
});
