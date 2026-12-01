# Daily Paths 2.9 — Wide-screen spec (iPad + open iPhone Duo)

Approved by Neal, Nov 24 2026. Mock-ups are in this folder:
- `NN-Screen.png` shows what it should look like (photos are blank in the screenshots; use the same images as the phone app).
- `NN-Screen.html` holds the exact sizes, colors and spacing.
- Live canvas, clickable with Play: https://claude.ai/artifact/N1UwuYpyvjY4NKdXdboKAg (page "Chosen design")

## 0. Read first: follow Hands Off and Sober Dailies

Neal has already shipped iPad + Duo support in **Hands Off** (`~/Projects/hands-off`, v1.5) and is doing the same in **Sober Dailies** (`~/Projects/rork-sober-dailies`). Before writing code, read how those repos handle:
- the iOS 27 SDK / Expo SDK upgrade needed for the Duo inner display
- orientation settings in app.json and the native config
- the width breakpoint that switches between the phone layout and the wide layout
- the right-side tab rail component and the Duo's reserved 84pt side strips
- safe areas, the Duo cover screen and rotation handling

**Reuse those decisions and that code.** Where this spec and those repos disagree on a mechanical detail (breakpoint value, strip sizes, rail offsets), the shipped repos win. Where they disagree on a Daily Paths design choice below, this spec wins. Neal's "Duo Adaptation Playbook" doc also describes the pattern.

## 1. Decisions

| Topic | Decision |
|---|---|
| Devices | Both iPad and the iPhone Duo in 2.9 |
| SDK | Upgrade to the SDK level the Duo needs (as done in Hands Off). Do this first, on its own, and get a clean build before any layout work |
| Orientation | Not locked anywhere, including the Duo's cover screen (needed so the inside display can rotate between portrait and landscape). Replace `"orientation": "portrait"` in app.json the way Hands Off does |
| When the wide layout is used | Same rule as Hands Off and Sober Dailies (width-based, not device-based) |
| Narrow screens (iPhone, Duo cover, narrow iPad windows) | The current phone app, unchanged, except the tab bar moves to the right rail wherever the wide rule says so (same as Hands Off) |
| Tab placement in wide layout | Right-side vertical rail on both iPad and the Duo. One design; match the existing UI wherever possible |
| Home tab name | Stays **Today** |
| Dark mode | Build with the existing theme tokens (`constants/theme.ts`) so Light, Dark and System all keep working. The mock-ups are light only; Neal will review dark on device |
| Text size setting | Reading, prayer and entry text keep following the existing Text Size setting |

## 2. Layout rules (wide layout)

- **Tab rail:** right edge, in the Duo's reserved right strip. Order: Today, Notebook, Speakers, Prayers, Settings, with the same icons as the phone tab bar. The selected tab gets the mint pill (`#BAECE6`) behind its icon. The hidden `reading` route stays hidden.
- **Content starts at the left edge.** There is no empty strip on the left (`left: 28px` in the mock-ups). This is Neal's deliberate exception to the playbook's symmetric strips.
- **Two panes:** a list or hub on the left (about 46%) and detail on the right (about 54%), with a 24px gap. The open item in a list gets a 1.5px teal outline (`#376662`).
- **Cards:** white, 1px `#D9E1DE` border, 12–16px corners. Corners should match the current app, not be rounder.
- **Reading text:** keep line length comfortable (max about 600pt) inside its pane.

## 3. Type scale (use everywhere; don't add other sizes)

| Use | Font | Size / weight |
|---|---|---|
| Big titles (reading title, Today hero card) | Cormorant Garamond | 40 / 600 |
| Screen titles (h1) | Cormorant Garamond | 34 / 600 |
| Pane titles (right side) | Cormorant Garamond | 28 / 600 |
| Card titles, quotes | Cormorant Garamond | 22 / 600 (quotes 500 italic) |
| Reading, prayer and entry text | Lora | 18 (follows Text Size setting) |
| Prompts and previews | Lora italic | 15 |
| Row titles, buttons, questions, Back | Manrope | 16 / 600 |
| Secondary text, links, filter labels | Manrope | 14 / 400 (links 600) |
| Small capitals, list dates | Manrope | 12 / 700 (caps letter-spaced) |
| Tab rail labels | Manrope | 11 / 600 |

Map these onto the existing typography tokens rather than hard-coding them (see `TYPOGRAPHY_AUDIT.md`).

## 4. Navigation

- **Rail tabs never show a Back button.** Today, Notebook, Speakers, Prayers and Settings are reached from the rail.
- **Screens opened on top of a tab show "‹ Back"** top-left (Manrope 16/600, teal). Back returns to the screen you came from, not always to Today. This applies to the Reading and to the four journaling hubs (Gratitude, Journal, Spot Check, Nightly Review).
- **Today's links:**
  - reflection card → Reading
  - the four tool rows → their hubs
  - prayer card → Prayers tab with that prayer open
  - featured speaker → Speakers tab with that talk open
- **Notebook "Would you like to add?" list:** Gratitude opens its form in the Notebook's right pane (07). Journal, Spot Check and Nightly Review do the same. Only Gratitude is mocked up, so use the same pattern for the others.
- There is no "Open your notebook" link on Today (Notebook is on the rail).

## 5. Screen by screen

- **01 Today:**
  - Greeting and date at the top.
  - Left: the hero reflection card (photo, title, quote, Read more).
  - Right: the four tool rows (icon tile, title, one-line description, chevron) with no section heading.
  - Bottom right: the Prayer card and the Featured speaker card side by side.
  - The Prayer card shows today's prayer title and a preview **clamped to 4 lines with "…"**, then Read more.
- **02 Reading:**
  - Top bar: Back, previous/next day, date pill, heart (favorite) and share.
  - Left: title, a quote with a quote glyph and left line (no white box), then body text.
  - Right column, in order: Thought for the day (dark green card, centered text), Today's practice (left teal line, no indent), the "Write about this" row (journal icon; opens Journal), then "Discover related readings and articles" (dailypaths.org).
  - Long readings scroll; the right column stays put.
- **03 Speakers:** list on the left in the phone list style, with the play icon inside the card. The player is on the right, matching the phone player design. Pick a sensible empty state when nothing has been picked yet.
- **04 Settings:** one centered column with the same sections as the phone Settings.
- **05–07 Notebook:**
  - Left: the timeline matching the current phone Notebook (day headers with dots). Under "Today" is a "+ New entry" row.
  - Right: "Would you like to add?" with the four types (05), the open entry (06), or a new entry form (07).
  - Opening an entry shows the same pane as that type's hub while the left stays the Notebook timeline.
  - Every entry has share.
- **08–12 Journaling hubs:**
  - Left: hero image, title, "Past entries" list and "See all in Notebook →".
  - Right: today's entry, dated.
  - Tapping a past entry shows it on the right (09), with a "Write today's entry" button to get back.
  - Share on all four types. Nightly Review is required.
- **13–15 Prayers:**
  - Left: "+ Write your own", then the prayers list with 2-line previews.
  - Right: the open prayer, top-aligned with the list (not centered), with share.
  - "Write your own" opens the create form in the right pane (15).
  - Today's prayer opens first, with no "Today's prayer" label. Your own prayers are labelled "Your prayer".
  - Edit and Delete links sit under the open prayer; editing uses the same form in the right pane.
  - Long prayers (Just for Today) scroll in the right pane.
- **16–17 Expanded prayer — dropped.** There is no expand/collapse. The mixed centered and two-column layouts read inconsistently, so the prayer always shows in the right pane beside the list. Mock-ups 16 and 17 are kept for reference only.

**Not mocked up; follow the patterns above:**
- editing an entry in the Notebook pane
- Notebook search and filters
- Favorites
- the date picker
- Backup & Restore
- Speakers with nothing playing

Show onboarding and the paywall as a centered window, not stretched full width.

## 6. Order of work

1. SDK/iOS 27 upgrade alone, then a build and a smoke test on iPhone.
2. Orientation and wide-layout detection (copy from Hands Off), then the right tab rail.
3. Today and Reading.
4. Prayers.
5. Journaling hubs.
6. Notebook.
7. Speakers and Settings.
8. Dark mode pass, then the test list below.

## 7. Test list

- The longest reading at the largest text size: the reading scrolls and the right column stays fixed.
- Just for Today at default and largest text sizes: it scrolls in the right pane and the list stays put.
- Rotating the Duo inner display: portrait ↔ landscape, and opening/closing the Duo mid-screen (state is kept).
- The Duo cover screen behaves like the phone app.
- iPad portrait, landscape, and Split View/Slide Over widths, crossing the breakpoint both ways.
- In the Notebook pane: a new Journal, Spot Check and Nightly Review entry (only Gratitude was mocked up).
- Back from a hub reached from Today vs from the Notebook.
- Light, Dark and System themes on every screen.
- Onboarding and the paywall on iPad and on the open Duo.

## 8. Later (not in 2.9)

- A photo banner for each prayer.

## 9. Also in 2.9

- Onboarding changes (already in the code).
- The Nov 19 bug fixes already went out as an over-the-air update, so they're in the code.
- **Age assurance for Texas SB 2420: on hold.** Don't build it during the wide-screen work. Neal will start it separately once the wide-screen build is done, before 2.9 is submitted. Spec: `docs/age-assurance/SPEC.md`.

## 10. Phone change: Today's four journaling buttons

The phone Today screen (`app/(tabs)/home.tsx`, the Daily Tools list) switches to the same row style as the wide Today screen (mock-up 01), so phone and wide layouts match.

| Before (phone today) | After |
|---|---|
| Large solid pip with a 38pt filled white icon | **44pt rounded tile** (12pt corners), `colors.secondary` fill, **22pt white outline glyph** centered |
| Title, 2-line description, then an "Open ›" link | **Title** (Manrope 16/600) and a **one-line description** (Manrope 14, `onSurfaceVariant`, `numberOfLines={1}`) |
| — | A single **chevron ›** at the right edge in `colors.accent`, vertically centered. No "Open" text |

- **Same for all four:** Journal, Gratitude, Spot Check, Nightly Review. Keep the icons from `JOURNAL_CATEGORIES`, using the outline variants of the Ionicons.
- **Row card:** keep the existing card (`surfaceContainerLowest`, `mist` border) with 14pt padding and a 14pt gap between the tile and the text.
- **Tap behavior stays the same:** it opens the entry editor for that type.
- **Dark mode:** use the theme tokens, not the hex values from the mock-up.
- Leave the "Daily Tools" heading and the "Open your notebook →" link on the phone as they are. Only the rows change.

## 11. Wide Today, Reading, rail and panes: as built (updated Nov 30)

This replaces the Today, Reading and journaling-hub parts of sections 4 and 5 for the wide layout. It describes the app as built through commit bda4a17. Where an older section disagrees, this section wins.

### Today = the phone Today on the left, the tapped item on the right
- **Left pane (about 380pt):** the phone Today screen, scrolling on its own:
  - greeting
  - reflection card
  - Daily Tools rows (section 10 style)
  - "Open your notebook →"
  - Prayers card
  - Featured speaker card

  Differences from the phone:
  - no teal header; a small-caps date line sits above the greeting
  - the Daily Reflection card gets no selection outline
- **Right pane:** whatever was tapped opens in place, like a small phone screen. Today stays on the left and the rail keeps **Today** selected. Switching tabs and coming back keeps what was open.
  - **On launch:** today's Reading.
  - **A journaling tool** (Journal, Gratitude, Spot Check, Nightly Review): today's entry, with that tool's past entries in the same pane. The Journal entry card has no "Journal" title. Otherwise these screens are **on hold as currently coded**; don't rework them until a later spec says so.
  - **Prayers card:** the phone Prayers page (the accordion list), with Expand at the top right.
  - **Featured speaker:** the talk's player.
    - "‹ All speakers" shows the speaker list in the same pane, and tapping a talk opens it in the player.
    - "Explore all speakers" opens the list too, and Stop returns to it.
  - **"Open your notebook →":** the phone Notebook in the pane.
    - The timeline, with New entry at the top.
    - The entry picker slides up inside the pane, not across the whole window.
    - An existing entry opens with "‹ Back" to the timeline.
    - A new entry has no Back (see "Tabs from the rail"). Pressing Today on the rail returns to the timeline in the pane, with the save / discard check.
    - Expand switches to the Notebook tab.
- Pane mechanics (ListDetailLayout, PaneContext, PaneExpandButton) are copied from Sober Dailies. The `/hub/[type]` route uses the same tool pane.
- The speaker audio player lives in one shared provider, so the Speakers tab and Today's pane never run two players.

### Reading in Today's pane
- It's the phone Reading:
  - the centered previous / calendar / next row
  - the date under the title
  - **heart, share and a pencil** ("Write about this") beside "Your favorites" under the reading
  - then Thought for the Day, Today's practice and the dailypaths.org link
- **The pencil replaces the "Write about this" card.** It opens today's Journal in the pane with "‹ Back" to the Reading.
- The calendar opens inside the pane (SelectDateView, shared with the `/select-date` route).
- **The same pencil is on every single-column Reading:** iPhone, the Duo cover and the upright open Duo. There it opens today's Journal entry full screen; leaving the entry returns to the Reading. (Before, these screens had no way to write about the reading.)
- The top bar has text size (aA) and Expand at the right. Text size is on every reading screen, single column and expanded (see section 12).

### Expand / collapse
- **Reading:** Expand hides the Today list. The Reading fills the space beside the rail in two columns:
  - the reading on the left, with Thought for the Day, Today's practice and the dailypaths.org link in a fixed column (264pt) on the right
  - each column scrolls on its own, with a full-height hairline divider between them
  - the top bar spans the page, with the day controls centered and text size and Collapse at the far right
  - the pencil opens today's Journal full size
- **Prayers:** Expand from Today's Prayers pane shows the Prayers tab's two-column layout in place, with Collapse at the top right.
- **Speakers:** Expand from Today's speaker pane shows the Speakers tab's list and player side by side in place, with Collapse at the top right.
- **Journaling tools:** expand as currently coded (on hold).
- Expanded or not is remembered for each item while the app is open, until Today is pressed: pressing Today on the rail always returns to the Today list and collapses the item in view (see "Tabs from the rail"). The Notebook pane's Expand switches to the Notebook tab instead of expanding in place. The separate Prayers expand in sections 5 and 16–17 is gone.

### Tabs from the rail
- Notebook, Speakers, Prayers and Settings keep their two-page layouts. Prayers opened from the rail is the same two-column layout that Expand shows.
- **The rail presses tabs like the bottom tab bar.** The rail emits the same "tabPress" event through `components/navigation/tabNavBridge.ts`, so:
  - a journal entry with unsaved text asks to save or discard before leaving, including when you press Today
  - re-pressing Notebook or Speakers returns to their lists
  - pressing Today, from any tab or while on Today, returns to the Today list; an expanded Reading, Prayers or Speakers collapses (before, Today reopened the expanded pane and only its Collapse button got out)
- **No "‹ Back" in the new-entry journal editor while the tabs are on the side.** This covers the full-screen entry screens and a new entry inside Today's Notebook pane. You leave an entry through the rail, which runs the same save / discard check. Phones keep their Back.

### Teal rail
- A solid band of the theme's `colors.secondary`, in every theme, on both the Duo strip rail and the iPad / upright-Duo edge column. No hairline.
- White icons and labels at 78% opacity; the selected tab has a 22% white pill.
- **Status bar:** light on the Duo (the cluster sits on the teal); theme-based on iPad (the time sits on the page). The app uses view-controller-based appearance, so the root Stack's `statusBarStyle` sets it.
- **The strip rail reserves room for the Duo's taller status cluster** (camera and now-playing pill), so the first tab stays clear of it.

### No teal header when the tabs are on the side
- `TealHeader` draws no teal, just top spacing, plus an in-page "‹ Back" on screens that have a back action.
- Today shows the small-caps date above the greeting, and Settings shows its own title.
- iPhones with the bottom tab bar are unchanged.

### Fixes and small additions
- `ReadingScreen` and the Developer Console no longer add left/right safe area on top of SideInsetGuard (that doubled the Duo strip).
- The wide heart no longer flips back after saving.
- **Hide-keyboard pill (every screen, phones too):** a small pill with a keyboard-down icon sits above the keyboard's right edge, clear of the tab rail, and closes the keyboard. It's an icon rather than "Done", which could read as saving the entry. It's mounted once at the root (`components/KeyboardDoneBar.tsx`).

### Test
Check the Duo cover, the open Duo upright and sideways, and iPad portrait and landscape, in Light, Dark and one other color theme. Also check:
- the first tab is never under the status cluster, including with audio playing
- the time and battery read clearly on the rail
- expanding and collapsing the Reading, Prayers and Speakers from Today, and that each keeps its state
- leaving a journal entry with unsaved text through each rail tab, Today included
- the hide-keyboard pill on the phone, the Duo and iPad, and that it never sits under the rail

## 12. Text size (Nov 30)

The Text Size setting is for comfortable **reading**. It resizes the text people read or write, not the app's controls, the way Apple Books and Kindle work.

### What it resizes
- **Scales:**
  - the daily reading: body, quote, Thought for the Day and Today's practice, in every layout (phone, Today's pane, expanded)
  - prayer text
  - journal entry text, both in the editor and when a saved entry is read back
  - **the daily quote card on Journal and Gratitude** (the quote and its author line). It's text people read, like the reading's quote. Use `typography.quoteBox` for the quote. It doesn't respond to the setting today in any layout (phone, Today's pane, expanded), so fix all three.
- **Stays fixed:**
  - buttons, row titles, list previews and dates
  - small labels and small capitals, tab labels and headings
  - Notebook, Speakers and Settings lists
- Today `useTypography` scales `label` and `caption` as well. Stop scaling those and keep the setting on content styles only (`bodyLarge`, `quoteBox` and `body` where it's used for content). Check each of the ~28 screens that use `useTypography` and move UI text onto fixed styles.
- **Bug to fix:** in the expanded (two-column) Reading, Thought for the Day and Today's practice use fixed sizes (`wideType.quote` and `wideType.secondary` in the `asideBlocks` of `components/wide/ReadingWide.tsx`). They must follow the setting like the reading text does, as they already do on the phone. Check the pane variant too, since it shares `asideBlocks`.

### Where to change it
- An **"aA" button in the top bar of every reading screen**:
  - the phone Reading (missing today)
  - the wide Reading (single column and expanded)
  - the Prayers page
- Not in the journal editor. Entries still follow the setting.
- Settings keeps its Text Size slider. It's **one setting everywhere**: changing it from any aA or from Settings changes it for the whole app.

### How it behaves
- aA opens the existing sheet (`TextSizeModal`: the 5-step size slider plus themes, like Apple Books).
- **Text size comes first in that sheet, then themes**, the same order as Settings (Text Size at the top, theme below). Today the sheet shows themes first; swap them.
- The text behind the sheet resizes live as you slide.
- **iOS system text size (Dynamic Type)** still applies on top, for accessibility:
  - UI text (buttons, labels, lists, tabs) is capped, for example with `maxFontSizeMultiplier` around 1.3, so large system sizes can't break the panes
  - reading, prayer and entry text are not capped

### Test
- The longest reading at the largest in-app size with a large iOS text size: on the phone, in Today's narrow pane on the Duo, and expanded. Thought for the Day and Today's practice must grow with the reading.
- Lists, buttons and the tab rail stay the same size when the setting changes.
- Changing the size from the Reading's aA shows up on Prayers, in journal entries, in the Journal and Gratitude quote cards, and in Settings.

## 13. Journal lock (Face ID / passcode) — Nov 30

A user asked for a lock because journal entries are sensitive. This adds an optional lock on the **private parts** of the app using the phone's own Face ID, Touch ID or passcode (Android: fingerprint, face or device PIN). **There is no app-specific PIN**, so there's nothing to forget and no recovery flow. It ships in 2.9, since it needs a native module and 2.9 is a store build.

### Setting
- Settings gets a new row: **"Lock my journal"**, off by default. The subtitle reads "Require Face ID to open your journal". Use "Touch ID" or "your passcode" when that's what the device has; on Android, "your fingerprint or screen lock".
- **Turning it on** asks for authentication once to confirm. If that fails or is cancelled, the switch stays off.
- **Turning it off** also asks for authentication, so someone holding an unlocked phone can't simply switch it off.
- Under the switch, while it's on: **"Ask again after"** with the choices Immediately, 1 minute (the default) and 5 minutes.
- Store the on/off and the timing locally with the other settings. Never store any biometric data; the OS handles all of that.

### What's locked and what stays open
- **Locked:**
  - the Notebook tab and the Notebook in Today's pane
  - Journal, Gratitude, Spot Check and Nightly Review, on the phone, in Today's pane, expanded, and through `/hub/[type]`
  - the Reading's pencil ("Write about this"), since it opens the Journal
  - the user's own written prayers
  - Backup & Restore, since it exports the journal
  - any reminder or deep link that opens a journaling tool
- **Open:**
  - Today's left side (the reading card, tool rows and cards)
  - the daily Reading and the reminder that opens it
  - Speakers
  - the built-in prayers
  - Settings
  - Favorites (readings only)
- **Today's "Open your notebook" row** shows its entry count and streak only while unlocked. While locked it just says "Open your notebook".
- **Prayers list while locked:** the built-in prayers show normally. The user's own prayers are replaced by one row, "Your prayers · Unlock", that triggers the unlock. "+ Write your own" also triggers it.
- Implement it as **one gate component** (for example `JournalLockGate`) that wraps every private screen and pane, rather than separate checks, so no path into a journal entry is missed. Go through every route into journal content (tabs, Today pane items, hub route, reminders, deep links, search) and wrap each one.

### Lock screen (shown in place of the private content)
- It's calm and on-brand:
  - a small lock icon
  - the title "Your journal is private" (Cormorant, pane title size)
  - one line: "Unlock with Face ID to continue"
  - an **Unlock** button
- **Authentication starts automatically** when the screen appears. If it's cancelled or fails, the screen stays and Unlock retries. Allow the device passcode as the fallback (`disableDeviceFallback: false`; on Android, allow device credentials).
- **On the Duo and iPad** it fills only the pane holding the private content. Today stays visible on the left. On a full screen, center it beside the rail.

### When it locks again
- Unlocking opens everything private **for the session**, so moving between Notebook and the tools doesn't ask again.
- When the app goes to the background, note the time. On return, if more time has passed than "Ask again after", lock again. "Immediately" locks on every background.
- **Unsaved text is never lost.** If an entry being written locks, keep the draft in memory and show it again after unlocking.

### App-switcher privacy (whenever the lock is on)
- When the app goes inactive or to the background, cover the whole window with a plain cover: the app background color and the Daily Paths mark. The iOS app switcher and Android recents then never show journal content.
- Remove the cover on return. If the lock is due, show the lock screen instead of the content.
- On Android, also consider `FLAG_SECURE` on the window while the lock is on; check that it doesn't block audio controls or screenshots of the non-private screens too heavily before shipping.

### Edge cases
- **No biometrics and no device passcode set** (the OS reports nothing enrolled or no security level): the switch can't be turned on, and a short note says "Set a passcode on your phone to use this." If the lock was on and the passcode was later removed, turn the lock off and say why in Settings, so nobody is locked out of their own entries.
- **Face ID changes** (a new face enrolled) don't matter. The passcode fallback always works.
- Signing out, account deletion and onboarding are unaffected.

### Technical
- Use **`expo-local-authentication`** (`hasHardwareAsync`, `isEnrolledAsync`, `getEnrolledLevelAsync`, `authenticateAsync`). Check whether Sober Dailies or Hands Off already uses it and follow that if so.
- Add `NSFaceIDUsageDescription` through the config plugin: "Daily Paths uses Face ID to keep your journal private."
- It needs a native build, not an over-the-air update.
- Mixpanel events, with no content: `journal_lock_enabled`, `journal_lock_disabled`, `journal_unlock_succeeded`, `journal_unlock_failed`, the last two with the method (biometric or passcode) only.
- Update the privacy policy and App Store text only if Neal asks. Nothing new is collected.

### Test
- iPhone with Face ID, an iPad with Touch ID, the Duo (both screens) and an Android phone.
- Every route into private content shows the lock screen when locked: rail tabs, Today's pane items, the Reading's pencil, the hub route, reminders, search, Backup & Restore and the user's prayers.
- The reading, Speakers and built-in prayers never ask.
- Each "Ask again after" setting behaves correctly. A quick app switch under the limit doesn't re-lock.
- The app switcher shows only the cover, on iOS and Android.
- A draft in progress survives a lock and unlock.
- Cancel, fail and passcode-fallback paths. Turning the lock off requires authentication.
- Removing the device passcode turns the lock off cleanly.
