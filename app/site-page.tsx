import React from "react";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { SitePage } from "../components/SitePage";
import { SITE_ORIGIN, isSiteUrl } from "../constants/siteLinks";

/** A page of dailypaths.org, opened from the card under a reading. */
export default function SitePageScreen() {
  const router = useRouter();
  const { url } = useLocalSearchParams<{ url?: string }>();
  const [canSwipeBack, setCanSwipeBack] = React.useState(true);

  return (
    <>
      {/* After a tap inside the site, the swipe goes back through its pages first. */}
      <Stack.Screen options={{ gestureEnabled: canSwipeBack }} />
      <SitePage
        url={url && isSiteUrl(url) ? url : SITE_ORIGIN}
        onClose={() => (router.canGoBack() ? router.back() : router.replace("/home"))}
        onCanGoBack={(canGoBack) => setCanSwipeBack(!canGoBack)}
      />
    </>
  );
}
