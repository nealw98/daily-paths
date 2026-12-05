// The tab rail, for every display that is not a plain phone. Drawn by the
// root SideInsetGuard (never by a screen), in one of two forms:
//   · strip — on the iPhone Duo (cover and inner display) it fills the 84pt
//     safe strip, status cluster included. It follows the strip's side when
//     the cover turns.
//   · edge — on big canvases with no strip (iPad, the Duo's inner display
//     held portrait) it is a real 76pt column on the RIGHT edge.
// Both are a solid teal band (the "option G" redesign): white icons and
// labels at 78%, the selected tab a translucent white pill with full white.
// The band replaces the teal header, which screens drop while the tabs are
// on the side (components/shared/TealHeader.tsx).
// Phones keep the docked bottom tab bar (app/(tabs)/_layout.tsx).
// Measurements are the ones Hands Off and Sober Dailies shipped.
// It lives outside <Tabs>, so it navigates with the router and reads the
// selected tab from the pathname.
import React from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useGlobalSearchParams, usePathname } from "expo-router";
import { fonts } from "../../constants/theme";
import { useTheme } from "../../hooks/useTheme";
import { MEDIUM_MIN_WIDTH } from "../../hooks/useLayoutMode";
import { TAB_ITEMS, isTabActive } from "./tabItems";
import { emitTabPress } from "./tabNavBridge";

export const RAIL_WIDTH = 76;

// Where the strip rail starts, clear of the Duo's status cluster at the top
// of the strip (SPEC §11). iOS doesn't report the cluster's size, so this
// reserves its tallest form: camera, the now-playing pill while audio plays,
// time, Wi-Fi and battery. 150pt let the pill cover Today on the device. The
// cover's cluster is taller still (the camera sits above the clock). The five
// tabs take 275pt, so they still fit the 669pt inner display with room over.
const STRIP_TOP = 230;
const STRIP_TOP_COVER = 250;
// The cover turned sideways: the strip is only ~466pt long and the camera
// sits at one end of it — the top when the strip is on the left, the bottom
// when it is on the right. The rail keeps clear of that end (130 + 275 tabs
// + 12 fits in 466).
const COVER_CAMERA_END = 130;
const COVER_FAR_END = 12;

// The rail's band (SPEC §11): the theme's own `colors.secondary` in light
// themes. Dark themes' secondary is a bright tint, so there the band is that
// color taken down to 38% brightness: white icons and labels need a dark band,
// and on the Duo iOS picks the status bar text color from the brightness
// behind it, so a bright band turned the time and battery dark.
export function railBand(secondary: string, isDark: boolean): string {
  if (!isDark) return secondary;
  const n = parseInt(secondary.slice(1, 7), 16);
  const ch = (shift: number) =>
    Math.round(((n >> shift) & 0xff) * 0.38).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

export default function NavigationRail({
  placement = "edge",
  side = "right",
}: {
  placement?: "edge" | "strip";
  side?: "left" | "right";
}) {
  const { colors, isDark } = useTheme();
  const band = railBand(colors.secondary, isDark);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const pathname = usePathname();
  const { from } = useGlobalSearchParams<{ from?: string }>();
  const strip = placement === "strip";
  // The cover is the only Duo display whose short side is under 600pt.
  const cover = strip && Math.min(width, height) < MEDIUM_MIN_WIDTH;
  const coverSideways = cover && width > height;
  const cameraTop = side === "left";
  const paddingTop = coverSideways
    ? cameraTop
      ? COVER_CAMERA_END
      : COVER_FAR_END
    : strip
      ? cover
        ? STRIP_TOP_COVER
        : STRIP_TOP
      : insets.top + 16;
  const paddingBottom = coverSideways
    ? cameraTop
      ? COVER_FAR_END
      : COVER_CAMERA_END
    : Math.max(insets.bottom, 16);

  // Like the bottom tab bar: tell the tab's screens it was pressed (a journal
  // entry can stop to ask about unsaved text, then leave itself), then
  // `navigate`, which jumps to the existing tab instead of pushing a duplicate.
  const go = (path: string) => {
    if (emitTabPress(path.replace(/^\//, ""))) router.navigate(path as never);
  };

  return (
    <View
      style={[
        styles.rail,
        { paddingTop, paddingBottom, backgroundColor: band },
        strip && styles.stripRail,
      ]}
    >
      {TAB_ITEMS.map((item) => {
        const active = isTabActive(item, pathname, typeof from === "string" ? from : undefined);
        const ink = active ? ON_BAND : ON_BAND_MUTED;
        return (
          <Pressable
            key={item.path}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: active }}
            onPress={() => go(item.path)}
            hitSlop={{ left: 4, right: 4 }}
            style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}
          >
            <View
              style={[
                styles.iconPill,
                active && styles.iconPillActive,
              ]}
            >
              {item.renderIcon(ink, 22)}
            </View>
            {/* One line always: at the 1.3 cap "Notebook" no longer fits the
                strip, so it shrinks to fit instead of wrapping. */}
            <Text
              maxFontSizeMultiplier={1.3}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={[styles.label, { color: ink }]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// White on the teal band, in every theme.
const ON_BAND = "#FFFFFF";
const ON_BAND_MUTED = "rgba(255,255,255,0.78)";

const styles = StyleSheet.create({
  rail: {
    width: RAIL_WIDTH,
    gap: 10,
    alignItems: "center",
  },
  // In the strip it fills the whole strip, status cluster included.
  stripRail: {
    flex: 1,
  },
  item: {
    width: 64,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  // The selected-state pill wraps just the icon so the label never has to
  // fight the fill for contrast.
  iconPill: {
    width: 52,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  iconPillActive: { backgroundColor: "rgba(255,255,255,0.22)" },
  label: {
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 11,
    lineHeight: 14,
  },
});
