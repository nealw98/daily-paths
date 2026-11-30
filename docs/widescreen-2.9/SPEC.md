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

## 11. Change (Nov 29): Today works like Sober Dailies, plus the teal rail

This replaces the Today, Reading and journaling-hub parts of sections 4 and 5 for the wide layout. Neal approved it after testing the build on the Duo.

### Today = the phone Today screen on the left, the open item on the right
- **Left pane (about 380pt):** the **phone Today screen, unchanged**, with the same component, order and cards:
  - greeting
  - reflection card
  - Daily Tools rows (in the new section 10 style)
  - Prayers card
  - Featured speaker card

  It scrolls on its own. The only differences from the phone:
  - no teal header (see "Teal rail" below); the date shows as a small-caps line above the greeting
  - the item open on the right is marked as currently built
- **Right pane = a small phone-style screen of its own.** Whatever is tapped on the left opens here, and the left side stays Today the whole time. The rail keeps **Today** selected. Inside the right pane, items can open on top of each other like on the phone, with a "‹ Back" at the top of the pane:
  - **On launch:** today's Reading. No Back, since this is the pane's home.
  - **Reflection card:** the Reading, in one column. Below the reading text come Thought for the day, Today's practice, the "Write about this" row (it opens today's Journal entry in this pane, with Back to the Reading) and the dailypaths.org link. Keep the heart, text size and share buttons at the top of the pane, plus an **expand/collapse** button (see below).
  - **Journal, Gratitude, Spot Check, Nightly Review:** today's entry for that type, **as currently built**. **Back → that type's past entries list**, in the same pane. Tapping a past entry opens it there, and Back returns to the list.
  - **Prayers card:** there is no featured prayer on Today. The card opens the **Prayers page exactly as on the phone**: an accordion list where tapping a prayer expands it in place. No Back needed.
  - **Featured speaker card:** that talk's player, as on the phone. **Back → the speakers list** in the same pane. Tapping another talk opens its player there.
- **Expand/collapse the reading.** When the Reading is open in Today's right pane, an expand button at the top of the pane hides the Today list. The reading then fills the screen beside the rail in the **two-column Reading layout already designed (mock-up 02)**. The reading text is on the left and scrolls. On the right is a second column with Thought for the day, Today's practice, "Write about this" and the dailypaths.org link. The two columns **scroll independently**. A full-height hairline divider (`colors.surfaceContainerHighest`, the same line Sober Dailies uses between its panes) separates them, so it's clear they're two separate columns. "Write about this" is **not a button**: it's a row in the same style as Today's Daily Tools rows (section 10), with the Journal icon tile, title, one-line description and chevron. Collapsed, the pane goes back to the single column with those items below the text. The same button becomes collapse, and it brings the Today list back. Remember the choice while the app is open. Leave the journaling tools' expand as currently built (see below). The Prayers expand (sections 5, 16–17) has been dropped.
- **The four journaling tools (Journal, Gratitude, Spot Check, Nightly Review): ON HOLD.** Neal is leaving these screens as currently coded for now, in Today's right pane and expanded. Don't rework their layout, titles, dates, photos or past entries, or the way the open tool is marked on Today, until a later spec says so.
- **Opening Speakers, Notebook or Prayers from the rail** instead gives the full two-page layouts already approved (list on the left, the open item on the right). Today's pane and the tab layouts are separate. Switching tabs and coming back to Today keeps whatever was open in Today's right pane.
- Reuse Sober Dailies' Today list/detail code (`~/Projects/rork-sober-dailies`) for the pane mechanics.
- Notebook, Speakers, Prayers and Settings keep their approved two-pane layouts.

### Teal rail (everywhere the tabs are on the side)
- The rail (Duo strip rail and iPad edge rail) gets a solid `colors.secondary` background filling the whole strip or column height. Remove the edge rail's hairline.
- Icons and labels are white at about 78% opacity. The selected tab has an `rgba(255,255,255,0.22)` pill with a white icon and label.
- Using the theme's own color gives the bright teal in Dark and each other theme's own color.
- **Status bar:** on the Duo the time, Wi-Fi and battery live in the strip, so use a light (white) status bar style whenever the rail shows, in every theme.
- **Tabs start below the status area.** The status cluster gets taller in landscape (camera, now-playing pill, time, battery) and currently covers the Today tab. Measure or reserve it so the first tab always clears it, on the cover and on the inner display.

### No teal header when tabs are on the side
- Wherever `useTabsInRail()` is true, `TealHeader` renders nothing. Screens show their title in the page instead.
- Today shows the small-caps date line above the greeting.
- iPhones with the bottom tab bar keep the teal header exactly as now.

### Reading padding bug
- `components/ReadingScreen.tsx` wraps the screen in a SafeAreaView with `edges={["left","right"]}`. On the Duo this doubles the side strip on top of SideInsetGuard.
- Change it to `edges={[]}`, and confirm no other screen adds left/right insets.

### Test
Check the Duo cover, the open Duo upright and sideways, and iPad portrait and landscape, in Light, Dark and one other color theme. Also check:
- the first tab is never under the status cluster, including with audio playing
- the time and battery read clearly on the rail
