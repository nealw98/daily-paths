import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Purchases, {
  type CustomerInfo,
  type PurchasesError,
  type PurchasesPackage,
} from "react-native-purchases";

import { fallbackColors as colors, fonts } from "../../constants/theme";
import { SITE_LINKS } from "../../constants/siteLinks";
import {
  getRawEntitlements,
  purchasePackage,
  restorePurchases,
} from "../../lib/subscription";
import { useSubscriptionContext } from "../../contexts/SubscriptionContext";
import { useAnalytics } from "../../utils/analytics";
import { qaLog } from "../../utils/qaLog";
import { setLifetimeOverride } from "../../utils/paidAppDetector";
import { isInternalBuild } from "../../utils/buildProfile";
import { CenteredWindow, useCenteredWindow } from "../layout/CenteredWindow";
import { MODAL_ORIENTATIONS } from "../../constants/modal";

const TARGET_OFFERING_ID = "android_unlock";
const FALLBACK_PRICE = "$4.99";

// Google Play's rating, shown under the checklist. A constant: update it
// each release from the Play Console.
const PLAY_RATING = { value: "4.9", count: 34 };

const INCLUDED = [
  "Daily readings and reminders",
  "A private journal with prompts",
  "Downloadable speaker talks",
  "No subscription, no ads",
  "Every future update included",
] as const;

// One review, word for word from Google Play (first name and last initial).
const REVIEW = {
  copy: "Thank you!! My local library has a limited selection regarding recovery and healing. This $5 purchase is HELPING DAILY!",
  reviewer: "Lee A., Google Play review",
};

type BusyAction = "purchase" | "restore" | "dev" | null;

interface NativePaywallProps {
  visible: boolean;
  origin: "reflections" | "toolkit" | null;
  onClose: () => void;
  onAccessGranted: () => void;
  /** iOS only: the modal has finished closing. */
  onDismissed?: () => void;
}

export function NativePaywall({
  visible,
  origin,
  onClose,
  onAccessGranted,
  onDismissed,
}: NativePaywallProps) {
  // On wide screens the paywall sits in the same centered window as
  // onboarding.
  const { wide } = useCenteredWindow();
  const shownForOpen = useRef(false);
  const [selectedPackage, setSelectedPackage] = useState<PurchasesPackage | null>(null);
  const [loadingPackage, setLoadingPackage] = useState(false);
  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [interactive, setInteractive] = useState(false);
  const showPreviewControls = isInternalBuild();
  const { refresh, refreshLifetimeAccess } = useSubscriptionContext();
  const {
    trackPaywallShown,
    trackPaywallDismissed,
    trackPaywallPurchaseCompleted,
    trackPaywallPurchaseCancelled,
    trackRestoreInitiated,
    trackRestoreCompleted,
  } = useAnalytics();

  const loadPackage = useCallback(async () => {
    setLoadingPackage(true);
    setMessage(null);
    try {
      const offerings = await Purchases.getOfferings();
      const offering = offerings.all?.[TARGET_OFFERING_ID] ?? null;
      const lifetimePackage =
        offering?.lifetime ??
        offering?.availablePackages.find((pkg) => pkg.packageType === "LIFETIME") ??
        null;

      qaLog("paywall", "Native paywall offering resolved", {
        origin,
        targetId: TARGET_OFFERING_ID,
        currentOfferingId: offerings.current?.identifier ?? null,
        offeringId: offering?.identifier ?? null,
        packageId: lifetimePackage?.identifier ?? null,
        productId: lifetimePackage?.product.identifier ?? null,
        price: lifetimePackage?.product.priceString ?? null,
      });

      setSelectedPackage(lifetimePackage);
      if (!lifetimePackage) {
        setMessage("Purchase is temporarily unavailable. Please try again.");
      }
    } catch (error) {
      qaLog("paywall", "Native paywall offering failed", { error: String(error) });
      setSelectedPackage(null);
      setMessage("Purchase is temporarily unavailable. Please try again.");
    } finally {
      setLoadingPackage(false);
    }
  }, [origin]);

  useEffect(() => {
    if (!visible) {
      shownForOpen.current = false;
      setInteractive(false);
      return;
    }
    if (shownForOpen.current) return;
    shownForOpen.current = true;
    setBusyAction(null);
    trackPaywallShown();
    void loadPackage();
  }, [loadPackage, trackPaywallShown, visible]);

  const finishAccess = useCallback(async (customerInfo?: CustomerInfo): Promise<boolean> => {
    const entitled = customerInfo
      ? customerInfo.entitlements.active.lifetime !== undefined ||
        customerInfo.entitlements.active.unlimited !== undefined
      : await getRawEntitlements().then((raw) => raw.hasLifetime || raw.hasUnlimited);
    if (!entitled) return false;
    await refresh();
    onAccessGranted();
    return true;
  }, [onAccessGranted, refresh]);

  const restoreAccess = useCallback(async (): Promise<boolean> => {
    const customerInfo = await restorePurchases();
    return finishAccess(customerInfo);
  }, [finishAccess]);

  const handlePurchase = useCallback(async () => {
    if (!selectedPackage || busyAction) return;
    setBusyAction("purchase");
    setMessage(null);
    try {
      const customerInfo = await purchasePackage(selectedPackage);
      if (!customerInfo) {
        trackPaywallPurchaseCancelled();
        return;
      }
      const entitled = await finishAccess(customerInfo);
      if (entitled) {
        trackPaywallPurchaseCompleted();
      } else {
        setMessage("Your purchase completed, but access is still syncing. Try Restore Purchase.");
      }
    } catch (error) {
      const purchasesError = error as Partial<PurchasesError>;
      const errorText = `${purchasesError.message ?? ""} ${purchasesError.underlyingErrorMessage ?? ""} ${String(error)}`.toLowerCase();
      const alreadyOwned =
        purchasesError.code === Purchases.PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR ||
        errorText.includes("already") ||
        errorText.includes("owned") ||
        errorText.includes("itemalreadyowned");
      if (alreadyOwned) {
        try {
          const restored = await restoreAccess();
          if (restored) {
            trackPaywallPurchaseCompleted();
            return;
          }
          qaLog("paywall", "Owned Google Play product restored without an active entitlement", {
            code: purchasesError.code ?? null,
            message: purchasesError.message ?? String(error),
          });
          setMessage(
            "Google Play confirms you own this product, but lifetime access was not returned. Open the Developer Console and copy the troubleshooting log.",
          );
          return;
        } catch (restoreError) {
          qaLog("paywall", "Native already-owned recovery failed", {
            error: String(restoreError),
          });
        }
      }
      qaLog("paywall", "Native purchase failed", {
        code: purchasesError.code ?? null,
        message: purchasesError.message ?? String(error),
        underlyingErrorMessage: purchasesError.underlyingErrorMessage ?? null,
      });
      trackPaywallPurchaseCancelled();
      setMessage("The purchase could not be completed. Please try again.");
    } finally {
      setBusyAction(null);
    }
  }, [
    busyAction,
    finishAccess,
    restoreAccess,
    selectedPackage,
    trackPaywallPurchaseCancelled,
    trackPaywallPurchaseCompleted,
  ]);

  const handleRestore = useCallback(async () => {
    if (busyAction) return;
    setBusyAction("restore");
    setMessage(null);
    trackRestoreInitiated();
    try {
      const restored = await restoreAccess();
      trackRestoreCompleted(restored);
      if (!restored) {
        setMessage("No previous purchase was found for this Google Play account.");
      }
    } catch (error) {
      qaLog("paywall", "Native restore failed", { error: String(error) });
      trackRestoreCompleted(false);
      setMessage("Your purchase could not be restored. Please try again.");
    } finally {
      setBusyAction(null);
    }
  }, [busyAction, restoreAccess, trackRestoreCompleted, trackRestoreInitiated]);

  const handleClose = useCallback(() => {
    if (busyAction) return;
    trackPaywallDismissed();
    onClose();
  }, [busyAction, onClose, trackPaywallDismissed]);

  const handleDevSkip = useCallback(async () => {
    if (!showPreviewControls || busyAction) return;
    setBusyAction("dev");
    setMessage(null);
    try {
      await setLifetimeOverride(true);
      await refreshLifetimeAccess();
      qaLog("paywall", "Developer skipped native paywall");
      onAccessGranted();
    } catch (error) {
      qaLog("paywall", "Developer skip failed", { error: String(error) });
      setMessage("Developer skip failed. Please try again.");
    } finally {
      setBusyAction(null);
    }
  }, [busyAction, onAccessGranted, refreshLifetimeAccess, showPreviewControls]);

  const price = selectedPackage?.product.priceString ?? FALLBACK_PRICE;
  const purchaseDisabled = loadingPackage || !selectedPackage || busyAction !== null;
  const purchaseLabel =
    busyAction === "purchase"
      ? "Completing purchase…"
      : loadingPackage
        ? "Loading purchase…"
        : !selectedPackage
          ? "Purchase unavailable"
          : `Get lifetime access — ${price}`;

  return (
    <Modal supportedOrientations={MODAL_ORIENTATIONS}
      visible={visible}
      // Wide: fade in place over the onboarding window rather than sliding
      // the whole backdrop up.
      animationType={wide ? "fade" : "slide"}
      presentationStyle="fullScreen"
      onRequestClose={handleClose}
      onShow={() => setInteractive(true)}
      onDismiss={() => {
        setInteractive(false);
        onDismissed?.();
      }}
    >
      <CenteredWindow>
      <View style={styles.root} pointerEvents={interactive ? "auto" : "none"}>
        <StatusBar style="light" />
        <SafeAreaView edges={["top"]} style={styles.headerSafeArea}>
          <View style={styles.header}>
            {showPreviewControls ? (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => void handleDevSkip()}
                disabled={busyAction !== null}
                style={styles.headerSide}
                accessibilityRole="button"
                accessibilityLabel="Developer skip"
              >
                <Text style={styles.devSkipText}>Dev Skip</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.headerSide} />
            )}
            <Text style={styles.wordmark}>Daily Paths</Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleClose}
              disabled={busyAction !== null}
              style={[styles.headerSide, styles.headerSideRight]}
              accessibilityRole="button"
              accessibilityLabel="Close paywall"
            >
              <Ionicons name="close" size={22} color="rgba(255,255,255,0.88)" />
            </TouchableOpacity>
          </View>
        </SafeAreaView>

        <ScrollView
          style={styles.contentScroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>Yours for life</Text>
          <Text style={styles.subtitle}>Your Al-Anon companion, with you wherever you go.</Text>
          <Text style={styles.offerNote}>
            <Text style={styles.offerPrice}>{price}</Text>
            {"  "}one-time payment
          </Text>

          <View style={styles.includedCard} accessibilityRole="list">
            {INCLUDED.map((item) => (
              <View key={item} style={styles.includedRow} accessible accessibilityLabel={item}>
                <Ionicons name="checkmark" size={20} color={colors.secondary} />
                <Text style={styles.includedText}>{item}</Text>
              </View>
            ))}
          </View>

          <View
            style={styles.ratingSummary}
            accessible
            accessibilityLabel={`${PLAY_RATING.value} out of 5 stars from ${PLAY_RATING.count} ratings on Google Play`}
          >
            <Text style={styles.ratingStars}>★★★★★</Text>
            <Text style={styles.ratingValue}>{PLAY_RATING.value}</Text>
            <Text style={styles.ratingText}>· {PLAY_RATING.count} ratings on Google Play</Text>
          </View>
          <View accessible>
            <Text style={styles.reviewCopy}>“{REVIEW.copy}”</Text>
            <Text style={styles.reviewer}>— {REVIEW.reviewer}</Text>
          </View>
        </ScrollView>

        <SafeAreaView edges={["bottom"]} style={styles.checkoutSafeArea}>
          <View style={styles.checkout}>
            {message ? (
              <View style={styles.messageRow} accessibilityLiveRegion="polite">
                <Text style={styles.message}>{message}</Text>
                {!selectedPackage && !loadingPackage ? (
                  <TouchableOpacity onPress={() => void loadPackage()} activeOpacity={0.7}>
                    <Text style={styles.retryText}>Try again</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}
            <TouchableOpacity
              activeOpacity={0.86}
              onPress={() => void handlePurchase()}
              disabled={purchaseDisabled}
              style={[styles.purchaseOuter, purchaseDisabled && styles.disabled]}
              accessibilityRole="button"
              accessibilityState={{ disabled: purchaseDisabled, busy: busyAction === "purchase" }}
            >
              <LinearGradient
                colors={[colors.heroGradientStart, colors.heroGradientEnd]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.purchaseButton}
              >
                {busyAction === "purchase" || loadingPackage ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : null}
                <Text style={styles.purchaseText}>{purchaseLabel}</Text>
              </LinearGradient>
            </TouchableOpacity>
            <Text style={styles.checkoutNote}>One-time purchase through Google Play. No subscription.</Text>
            <View style={styles.legalRow}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => void handleRestore()}
                disabled={busyAction !== null}
              >
                <Text style={styles.legalText}>
                  {busyAction === "restore" ? "Restoring…" : "Restore Purchase"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => Linking.openURL("https://play.google.com/intl/en_us/about/play-terms/")}
              >
                <Text style={styles.legalText}>Terms</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => Linking.openURL(SITE_LINKS.privacy)}
              >
                <Text style={styles.legalText}>Privacy</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </View>
      </CenteredWindow>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  headerSafeArea: { backgroundColor: colors.secondary },
  header: {
    minHeight: 62,
    paddingHorizontal: 18,
    paddingBottom: 14,
    flexDirection: "row",
    alignItems: "flex-end",
  },
  headerSide: {
    flex: 1,
    minHeight: 44,
    justifyContent: "flex-end",
    alignItems: "flex-start",
    paddingBottom: 3,
  },
  headerSideRight: { alignItems: "flex-end" },
  wordmark: {
    marginBottom: 3,
    fontFamily: fonts.cormorantGaramondSemiBoldItalic,
    fontSize: 22,
    lineHeight: 27,
    color: "rgba(255,255,255,0.96)",
  },
  devSkipText: {
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 12,
    lineHeight: 18,
    color: "rgba(255,255,255,0.88)",
  },
  contentScroll: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 16 },
  title: {
    fontFamily: fonts.cormorantGaramondSemiBold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.5,
    color: colors.onSurface,
  },
  subtitle: {
    marginTop: 4,
    fontFamily: fonts.bodyFamily,
    fontSize: 15,
    lineHeight: 22,
    color: colors.onSurfaceVariant,
  },
  offerNote: {
    marginTop: 6,
    fontFamily: fonts.bodyFamily,
    fontSize: 15,
    lineHeight: 30,
    color: colors.onSurfaceVariant,
  },
  offerPrice: {
    fontFamily: fonts.bodyFamilyBold,
    fontSize: 24,
    lineHeight: 30,
    color: colors.secondary,
  },
  includedCard: {
    marginTop: 18,
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.surfaceContainerHighest,
    backgroundColor: colors.surfaceContainerLowest,
  },
  includedRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  includedText: {
    flex: 1,
    fontFamily: fonts.bodyFamily,
    fontSize: 16,
    lineHeight: 22,
    color: colors.onSurface,
  },
  ratingSummary: {
    marginTop: 18,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "baseline",
    gap: 5,
  },
  ratingStars: {
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 2,
    color: "#B8761A",
  },
  ratingValue: {
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurface,
  },
  ratingText: {
    fontFamily: fonts.bodyFamily,
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
  },
  reviewCopy: {
    marginTop: 8,
    marginHorizontal: 12,
    fontFamily: fonts.loraItalic,
    fontSize: 16,
    lineHeight: 25,
    color: colors.onSurface,
    textAlign: "center",
  },
  reviewer: {
    marginTop: 6,
    fontFamily: fonts.bodyFamilyMedium,
    fontSize: 12,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
    textAlign: "center",
  },
  checkoutSafeArea: {
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(45,76,71,0.10)",
  },
  checkout: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 22 },
  messageRow: { marginBottom: 9, alignItems: "center" },
  message: {
    fontFamily: fonts.bodyFamily,
    fontSize: 12,
    lineHeight: 18,
    color: colors.danger,
    textAlign: "center",
  },
  retryText: {
    marginTop: 3,
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 12,
    lineHeight: 18,
    color: colors.accent,
    textDecorationLine: "underline",
  },
  purchaseOuter: { borderRadius: 12, overflow: "hidden" },
  purchaseButton: {
    minHeight: 56,
    paddingHorizontal: 18,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
  },
  purchaseText: {
    fontFamily: fonts.bodyFamilySemiBold,
    fontSize: 17,
    lineHeight: 24,
    color: "#FFFFFF",
    textAlign: "center",
  },
  disabled: { opacity: 0.66 },
  checkoutNote: {
    marginTop: 8,
    fontFamily: fonts.bodyFamily,
    fontSize: 12,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
    textAlign: "center",
  },
  legalRow: {
    marginTop: 9,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 18,
  },
  legalText: {
    fontFamily: fonts.bodyFamily,
    fontSize: 11,
    lineHeight: 17,
    color: colors.onSurfaceVariant,
    textDecorationLine: "underline",
  },
});
