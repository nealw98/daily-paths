import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import { WebView } from "react-native-webview";
import { isSiteUrl } from "../constants/siteLinks";
import { wideType } from "../constants/theme";
import { useReadingDate } from "../contexts/ReadingDateContext";
import { useTheme } from "../hooks/useTheme";
import { leaveForSite } from "../utils/siteReturn";
import { SanctuaryButton } from "./ui/Sanctuary";

interface SitePageProps {
  url: string;
  onClose: () => void;
  /** Whether a page of the site has been left behind to go back to. */
  onCanGoBack: (canGoBack: boolean) => void;
}

/** dailypaths.org inside the app, with a way back to the reading and a way out to the full site. */
export function SitePage({ url, onClose, onCanGoBack }: SitePageProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { selectedDate, selectedDateKey } = useReadingDate();
  const webView = useRef<WebView<object>>(null);
  const pageUrl = useRef(url);
  const [canGoBack, setCanGoBack] = useState(false);
  // A new key starts a fresh web view, on the page that was showing.
  const [start, setStart] = useState({ url, key: 0 });
  const restart = () => setStart(({ key }) => ({ url: pageUrl.current, key: key + 1 }));

  // Android's Back button goes back through the site's pages, then to the reading.
  useEffect(() => {
    if (!canGoBack) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      webView.current?.goBack();
      return true;
    });
    return () => sub.remove();
  }, [canGoBack]);

  const openFullSite = () => {
    leaveForSite(selectedDateKey);
    void Linking.openURL(pageUrl.current);
  };

  const day = selectedDate.toLocaleDateString("en-US", { month: "long", day: "numeric" });

  return (
    <View style={[styles.screen, { backgroundColor: colors.surface, paddingTop: insets.top }]}>
      <View style={[styles.bar, { borderBottomColor: colors.outlineVariant }]}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={`Back to ${day}'s reading`}
          hitSlop={8}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Text style={[wideType.row, { color: colors.secondary }]} maxFontSizeMultiplier={1.3}>
            ‹ Back to {day}
          </Text>
        </Pressable>
        <Pressable
          onPress={openFullSite}
          accessibilityRole="link"
          accessibilityLabel="Open full site in your browser"
          hitSlop={8}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Text style={[wideType.link, { color: colors.secondary }]} maxFontSizeMultiplier={1.3}>
            Open full site
          </Text>
          <MaterialIcons name="north-east" size={14} color={colors.secondary} />
        </Pressable>
      </View>

      <WebView<object>
        ref={webView}
        key={start.key}
        source={{ uri: start.url }}
        style={[styles.page, { backgroundColor: colors.surface }]}
        originWhitelist={["*"]}
        setSupportMultipleWindows={false}
        allowsBackForwardNavigationGestures
        onNavigationStateChange={(nav) => {
          if (isSiteUrl(nav.url)) pageUrl.current = nav.url;
          setCanGoBack(nav.canGoBack);
          onCanGoBack(nav.canGoBack);
        }}
        // The site stays here; other sites, email and store links open outside.
        onShouldStartLoadWithRequest={(request) => {
          if (request.isTopFrame === false || request.url.startsWith("about:") || isSiteUrl(request.url)) return true;
          void Linking.openURL(request.url).catch(() => {});
          return false;
        }}
        // The phone can drop a page to free memory; load it again rather than show a blank one.
        onContentProcessDidTerminate={restart}
        onRenderProcessGone={restart}
        startInLoadingState
        renderLoading={() => (
          <View style={[styles.cover, { backgroundColor: colors.surface }]}>
            <ActivityIndicator size="large" color={colors.secondary} />
          </View>
        )}
        renderError={() => (
          <View style={[styles.cover, { backgroundColor: colors.surface }]}>
            <Text style={[wideType.cardTitle, { color: colors.onSurface }]}>This page didn't load</Text>
            <Text style={[wideType.secondary, styles.errorText, { color: colors.onSurfaceVariant }]}>
              Check your internet connection and try again.
            </Text>
            <SanctuaryButton
              label="Try again"
              onPress={restart}
              textStyle={{ color: colors.surface }}
            />
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: 12,
    paddingHorizontal: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  action: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 48 },
  pressed: { opacity: 0.6 },
  page: { flex: 1 },
  cover: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", padding: 24 },
  errorText: { marginTop: 6, marginBottom: 20, textAlign: "center" },
});
