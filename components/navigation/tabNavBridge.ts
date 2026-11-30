/**
 * Lets the side rail (NavigationRail) press tabs the way the phone's bottom
 * tab bar does. The bottom bar emits a "tabPress" event before switching tabs;
 * screens listen for it (the journal editor's save / discard check and exit,
 * Notebook and Speakers going back to their lists on a re-press). The rail
 * used to call router.navigate only, so re-pressing Today inside a journal
 * entry did nothing.
 *
 * While the rail shows, app/(tabs)/_layout.tsx renders no tab bar; its
 * `tabBar` function hands the tab navigator here instead.
 */
type TabEmitter = {
  emit: (event: { type: "tabPress"; target: string; canPreventDefault: true }) => {
    defaultPrevented: boolean;
  };
};
type TabState = { routes: { key: string; name: string }[] };

let current: { emitter: TabEmitter; state: TabState } | null = null;

export function setTabNavigator(emitter: TabEmitter, state: TabState) {
  current = { emitter, state };
}

/**
 * Emits "tabPress" for the tab whose route is `routeName` ("home", "journal"…).
 * Returns false when a screen prevented the default (it then navigates itself).
 */
export function emitTabPress(routeName: string): boolean {
  const route = current?.state.routes.find((r) => r.name === routeName);
  if (!current || !route) return true;
  const event = current.emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
  return !event.defaultPrevented;
}
