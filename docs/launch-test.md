# Launch test

Tested on 28 December 2026, on this computer, with a finished (production) build and a full copy of the
database with the sample data. The live website was not touched.

## Readers

| What                                                                                                                                           | Result         | Proof                                                                                           | Fix                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------- |
| 50 pages in Chromium: home, all 12 sections, a district, page 2, topics, writers, every kind of story, English pages, search, fixed pages, 404 | Pass           | 6 widths from 320 to 1920 px: no sideways scroll, no cut text, no broken photo, no script error |                                         |
| The same pages in WebKit (Safari) and Firefox, at 390 and 1440 px                                                                              | Pass           | No fault in either                                                                              |                                         |
| Largest text and 200 % zoom                                                                                                                    | Pass           | No sideways scroll, no cut text                                                                 |                                         |
| Links                                                                                                                                          | Pass           | 418 own links opened, none dead                                                                 |                                         |
| Accessibility rules (WCAG 2.2 AA), light and dark                                                                                              | Pass           | axe: 0 faults once the colours have settled; every key press shows where you are                |                                         |
| Search in Hindi, English, Roman letters, and nothing found                                                                                     | Pass           | Under 0.1 seconds for each search                                                               |                                         |
| Search without JavaScript                                                                                                                      | **Was broken** | Only grey boxes were shown                                                                      | The page is now sent complete. New test |
| Printing a story                                                                                                                               | **Was poor**   | Menu, buttons and other stories were printed, photos were cut                                   | Print rules added. New test             |
| Slow phone network (400 kbit/s)                                                                                                                | Pass           | Text after 2.4 s, everything after 13 s                                                         |                                         |
| Newsletter: join, confirm, receive, stop                                                                                                       | Pass           | Local mail catcher, 3 emails, nothing sent out                                                  |                                         |
| Contact form                                                                                                                                   | Pass           | Saved; refused from other websites; stops after a few messages                                  |                                         |

## Newsroom

| What                                                                                      | Result             | Proof                                                                          | Fix   |
| ----------------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------ | ----- |
| 21 rights, tried by a visitor and all 4 roles through direct requests                     | Pass               | Each role gets only what the rules in the code allow                           |       |
| Write, autosave, submit, send back, schedule, publish, correct, remove, restore a version | Pass               | A scheduled story came out by itself; a correction showed at once              |       |
| Sensitive story                                                                           | Pass               | Needs the checklist and a second person; own approval refused                  |       |
| Policy page with [NEEDS INPUT]                                                            | Pass               | Publishing refused for editor and admin                                        |       |
| Newsletter, one-click stop, Excel download                                                | Pass               | A sent newsletter cannot be changed                                            |       |
| Login lock                                                                                | Pass               | Locked after 5 wrong passwords, even for the right one                         |       |
| 17 panel pages in English and Hindi, phone and computer                                   | **Phone was poor** | Story editor 139 px too wide, account button off the screen, label over a date | Fixed |

## Search engines and safety

| What                                                         | Result     | Proof                                                                                                  | Fix                                |
| ------------------------------------------------------------ | ---------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| Live setting (tried on this computer)                        | Pass       | 58 pages: titles, descriptions, canonical, structured data; 2,195 addresses in the sitemap, none twice |                                    |
| Two-way language links, news sitemap, both feeds, robots.txt | Pass       | Checked in live mode; other copies stay blocked                                                        |                                    |
| Drafts, removed stories, draft policies, staff emails        | Pass       | Not found or not shown                                                                                 |                                    |
| Secrets in the Git history                                   | Pass       | Only test placeholders                                                                                 |                                    |
| Known security problems in packages                          | 1 moderate | `esbuild`, a developer tool that does not run on the website                                           | Update together with Payload later |
| Database off                                                 | Pass       | Ready pages still open (automatic test)                                                                |                                    |

## Speed (Lighthouse, phone, middle of 3 runs)

| Page    | Points before | Points now | Main content before | Main content now | Jumping (CLS) |
| ------- | ------------- | ---------- | ------------------- | ---------------- | ------------- |
| Home    | 94            | 100        | 2.7 s               | 1.7 s            | 0             |
| Section | 95            | 100        | 2.6 s               | 1.5 s            | 0             |
| Story   | 98            | 100        | 2.0 s               | 1.2 s            | 0             |

A run between the two gave 2.6, 2.4 and 1.8 s, so expect some change from run to run. The cause of the
delay was a header from Payload that made Chrome ask for every page twice on a first visit. These are
numbers from this computer; the real server must be measured again.

## Visible faults fixed

1. Hindi job titles and profiles on English stories.
2. "यह भी पढ़ें" or an ad directly under a heading.
3. An empty space in galleries with an even number of photos.
4. Dark text on the dark video box.
5. Live page: the bullet stood beside the second line.
6. The highlight in search results touched the next line.
7. A double line in the footer on phones.
8. Large counts without a comma (1025, now 1,025).
9. Panel on phones: account button and tabs off the screen.
10. Panel on phones: "Published with a correction" lay over the date.

## Still open

- 208 old Hindi stories have an English summary. It shows on their cards.
- The lists and forms of the panel itself have accessibility faults inside Payload (names of some buttons
  and fields). Our own screens pass.

## Not tested

- A real phone, a real screen reader and a real printer.
- Email through a real mail service, photos in real cloud storage, Cloudflare, Google Analytics and ads.
- Many readers at the same time.

## Full check on the final code

Types, code rules, 298 small tests, the build and 55 browser tests: all pass, none skipped.

# Stage 4: rehearsal with the real stories

| What                              | Result | Proof                                                                                                       |
| --------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------- |
| Dummy data removed                | Pass   | Same 19,988 files as before it. No sample word on the main pages, sitemaps, feeds or search                 |
| Dry run of 20 old stories         | Fixed  | It said "updated" for 19 stories that had not changed. Now "unchanged" for all 20, with a test              |
| Real run of the newest 50 stories | Pass   | 50 unchanged, no copies, nothing overwritten                                                                |
| All old stories                   | Pass   | All 2,068 were already here from an earlier run                                                             |
| 30 stories picked by chance       | Pass   | Headline, date, main photo and address agree with the present website. Photos open. No links in their texts |

The work log keeps lines about the sample items on purpose: a log that can be cleaned is not a log.

## The three lists that wait for the owner

They are in the folder `import-reports`, which is not on GitHub. To approve a row, write `yes` in its first
column. `approved-lists` shows what would change; `approved-lists --go` saves it.

| List            | Rows  | What to decide                                                                              |
| --------------- | ----- | ------------------------------------------------------------------------------------------- |
| `reporters.csv` | 43    | Is this a real person who wrote for the paper? Is the spelling right? 37 rows have a remark |
| `sections.csv`  | 1,085 | Move the story from "India" to Bihar (1,002) or Jammu and Kashmir (83)?                     |
| `tags.csv`      | 2,082 | Keep 331 as topic pages, merge 105 into them, drop 1,646                                    |

`lawyer-list.csv` in the same folder has the 195 old stories a lawyer should see first. It was made by a
word search and then by reading the headlines, not the full stories. It can miss a story.

# Stage 5: before going live

The answer today is **NO-GO**. What is missing is in the owner's report. No server, DNS entry, Cloudflare
setting or page of the present website was changed.
