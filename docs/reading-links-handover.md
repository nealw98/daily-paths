# Related link under each reading: handover

State on December 30, 2026. Neal decided that all app-to-website linking changes ship in version 2.10 as something new for users to try, never as an update to 2.9, and that the links live in Supabase so they can be changed when new articles come out. Not approved: merging, sending to phones, store submission.

## The rule for matches (Neal)

A reading gets its own link only when the page truly extends it. Otherwise it keeps the general link. Never use a poor match. Judge by the reflection and quote, not Today's Practice.

## The list

`docs/reading-links.json`, all 366 days: 60 articles, 72 guides, 137 Step essays, 94 other daily readings, 3 general (February 25, May 30, June 12). June 20, God's Timing, opens Step Six (Neal confirmed December 30). The 94 readings each have a short `reason`, written for review and not shown to users. The file is the starting list. The Supabase table is the source from then on.

`day_of_year` is the scheduled day, as in the `readings` table: every year is counted as a leap year, so February 29 is 60 and March 1 is 61. No reading links to February 29, to the day before or after it, or to a reading in the website's "More on..." cards.

## What the app change (PR 1) does

- The card under a reading (`components/ReadMoreCard.tsx`) shows that day's one link, its title in quotes. Articles, guides and Step essays say "Read more on dailypaths.org" and open in the phone's browser (Neal: a real handoff, never a browser inside the app). Another daily reading says "Related reading".
- Coming back from the website within an hour keeps the reading the link was tapped on; before, reopening the app always went to today (`utils/siteReturn.ts`).
- Website links carry `app_reading=YYYY-MM-DD`. The website change drafted for it shows "Back to your July 6 reading", which opens `dailypaths://reading?date=YYYY-MM-DD` (`app/+native-intent.tsx`). That website change is not published.
- Another daily reading opens inside the app, through the same shared date the calendar uses. "Back to July 6" appears above its title and above its card, and Android's Back button does the same. Choosing a day any other way clears it.
- The Home card on phones always opens today's reading.
- The list is saved on the phone and refreshed at most daily from Supabase. With no list, every day shows the general link.

## The Supabase table

`reading_links`, created and filled December 30, 2026 (`database/migration_reading_links.sql`). Every day has a row; `reading` shows its date and title so the row is easy to find. Anyone can read it, and the app can't write to it.

To change a link, edit that day's row:

- Page on dailypaths.org: `link_type` is `article`, `guide` or `step`; fill in `path` (such as `/articles/letting-go/`) and `title`; empty `linked_day`.
- Another reading: `link_type` is `reading`; fill in `linked_day`; empty `path` and `title`. The app takes the title from `readings`.
- No good match: `link_type` is `general`; empty the other three.

The table refuses a half-filled row. Phones pick up a change within about a day. `title` is the page's search title (the website's `<title>` without "| Daily Paths"), changed from the short titles on January 1, 2027 (`database/update_reading_links_search_titles.sql`). Titles are copies, so changing an article's title on the website means updating its rows.

## Untested

- Never seen on a phone, tablet or simulator, including the "Back to" row, Android's Back button and the wide layout.
- The app has not yet been run against the Supabase table.
- Checked: typecheck passes; the date conversion is right for all 366 days in leap and ordinary years; the way back works through chains of links, the calendar and Today; saving and refreshing the list worked against a test copy, offline and with a missing file (before in-app opening was added).

## Release

`app.json` is set to 2.10.0 on this branch, so an over-the-air update from it can't reach 2.9 phones. 2.10 needs new builds for both stores, with new build numbers. People updating see a What's New screen once (`components/WhatsNew.tsx`, words in `constants/whatsNew.ts`); new installs skip it. The Developer Console can show it any time.
