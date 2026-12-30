# Related link under each reading: handover

State on December 30, 2026. Nothing here is live or approved for release. Built in the website project; Neal wants the work to continue in the app project, and suggested a Supabase table and a point release that presents it as a new feature.

## The rule for matches (Neal)

A reading gets its own link only when the page truly extends it. Otherwise it keeps the general link. Never use a poor match. Judge by the reflection and quote, not Today's Practice.

## The list

`docs/reading-links.json`, all 366 days: 60 articles, 72 guides, 137 Step essays, 94 other daily readings, 3 general (February 25, May 30, June 12). The 94 readings each have a short `reason`, written for review and not shown to users. Neal has not yet reviewed the matches.

`day_of_year` is the scheduled day, as in the `readings` table: every year is counted as a leap year, so February 29 is 60 and March 1 is 61. No reading links to February 29, to the day before or after it, or to a reading in the website's "More on..." cards.

## What the app change (PR 1) does

- The card under a reading names that day's page. Articles, guides and Step essays open on dailypaths.org.
- Another daily reading opens inside the app, through the same shared date the calendar uses. "Back to July 6" appears above its title and above its card, and Android's Back button does the same. Choosing a day any other way clears it.
- The Home card on phones always opens today's reading.
- The list is saved on the phone and refreshed at most daily. With no list, every day shows the general link.

It still reads the list from `https://dailypaths.org/reading-links.json`, which does not exist: it was part of website PR 73, which Neal did not approve. **As it stands, every day would show the general link.**

## To read a Supabase table

Only `fetchRemote()` in `utils/readingLinks.ts` needs to change. Use the pattern in `utils/thoughtsCache.ts`, and map each row to `{ title, path, day }`, where `day` is set only for another reading. The app shows a linked reading as "November 25: The Spiritual Yo-Yo", so build that title from the linked day and its title. Remove the website address and correct the file's opening comment. The rest can stay.

Suggested table, not created:

| Column | Type | Notes |
| --- | --- | --- |
| `day_of_year` | integer, primary key | The reading that shows the link, 1 to 366 |
| `link_type` | text | `article`, `guide`, `step` or `reading` |
| `linked_day` | integer, null | Set only for `reading` |
| `path` | text, null | dailypaths.org path; set for the other three |
| `title` | text, null | Page title; for `reading`, take it from `readings` instead so a rename carries over |
| `reason` | text, null | For review only |
| `updated_at` | timestamptz | |

- Leave out the 3 general days: no row means the general link.
- Add a check that `linked_day` is set only for `reading`, and `path` and `title` only for the others.
- Turn on row level security with public read and no public write.
- Page titles are copies, so changing an article's title on the website means updating its rows.

## Untested

- Never seen on a phone, tablet or simulator, including the "Back to" row, Android's Back button and the wide layout.
- Reading from Supabase is not written.
- Checked: typecheck passes; the date conversion is right for all 366 days in leap and ordinary years; the way back works through chains of links, the calendar and Today; saving and refreshing the list worked against a test copy, offline and with a missing file (before in-app opening was added).

## Release

PR 1 goes into `ota-2.9-articles-link`, which also holds website visit labels that appear not to have been released. The app version there is 2.9.0. A point release means raising the version and making new native builds for the stores; over-the-air updates for 2.9.0 would not reach it. Compare that branch with `main` before choosing where to build from.
