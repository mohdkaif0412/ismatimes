# ISMA TIMES

The news website and its newsroom, in one Next.js + Payload CMS project.

## Start it on your computer

1. Open Docker Desktop.
2. In Terminal, go to this folder and run `./start.sh`
3. Open http://localhost:3400 (website) or http://localhost:3400/admin (newsroom).

Press Control + C to stop the site. `docker compose stop` stops the database too. Your data is kept.

The first visit to `/admin` asks you to create the first admin account.

## Check that everything works

`corepack pnpm check` runs the type check, lint, tests, production build and browser tests.
GitHub runs the same on every pull request (`.github/workflows/check.yml`), without any real secret.
There every part has its own computer, so that it ends sooner. One part alone: `./scripts/check.sh tests-1`.
Tests use separate databases and never touch your data.

On a new computer, the browser tests first need: `corepack pnpm exec playwright install chromium`

`corepack pnpm break-things` (after `corepack pnpm build`) tries what happens when the database freezes or
stops, the photo storage or the mail service is off, or the disk is full. It uses its own database, storage
and mail service, never yours, and takes about fifteen minutes. One scene alone: add `storage`, `disk`,
`mail`, `frozen` or `off`. It needs Docker and refuses to run on a server.

## Settings

`.env` holds secrets for this computer. Never share it or commit it. `.env.example` explains each one.

## Changing the database structure

After editing a collection: `corepack pnpm generate`, then `corepack pnpm payload migrate:create short-name`,
then `corepack pnpm migrate`.

## Who can do what

| Role       | Can do                                                                  |
| ---------- | ----------------------------------------------------------------------- |
| Reporter   | Create and edit own drafts, submit for review                           |
| Sub-editor | Edit all drafts and stories in review, send back, manage photos         |
| Editor     | Publish, schedule, correct, remove, homepage, sections, topics, authors |
| Admin      | Users, settings, redirects, audit log                                   |

The rules live in `src/workflow/rules.ts` and `src/workflow/article-hooks.ts`.
Every rule is tested in `tests/int/`.

Scheduled stories are published by the running website, which checks three times a minute.

## The admin panel

- It opens in English. **English / हिन्दी** at the top right switches the language for this browser.
- The menu at the side shows each role only what it may use. The list "Before publishing" beside a story
  shows what is missing. The eye button shows the story while you write, on a phone or a computer.
- The dashboard shows real page views, counted by the website itself without cookies or names. Robots
  and logged-in staff are not counted, so your own visits do not appear while you are logged in.
- Its texts are written in Hindi in the code; `src/admin/words.ts` holds the English for each one.
  A test fails when one is missing.
- The admin can download subscribers and reader messages as a list for Excel.

## Two-step login

Editors and admins log in with a password and a code from an authenticator app. Others may switch it on.
`docs/DEPLOY.md`, part 9, says what to do when somebody loses a phone.

## The homepage

- Editors arrange it in `/admin` under the homepage, menu, footer and breaking news settings.
- Empty places fill themselves with the newest stories. No story appears twice.
- A block stays hidden until it has enough stories. A section link in the menu waits too, until
  its section has three stories. Editors can switch each link off.
- Two sections next to each other in the list share one row on the page.
- "Preview before saving" shows the homepage with your choices. Nothing is saved until you press Save.

## The design

- `src/site/palette.ts` chooses the colours of the website and the newsroom: `gold`, `blue` or `green`.
- All colours are in `src/styles/colours.css`. Sizes and fonts are in `src/styles/tokens.css`.
- http://localhost:3400/design-preview/ shows every part in all three palettes. It exists only on your computer.
- The site is white. Readers can choose dark colours with the button at the top.
- The "Trending" strip appears when at least three topics have three stories each.

## Sample content

`corepack pnpm sample-data` fills your own computer with invented content, so you can see and try every
part: about 90 stories for every section, district and label, in Hindi and English; topics and writers;
stories at every step in the newsroom; reader messages, newsletter readers and an unsent newsletter; ads,
a support box and 30 days of page views. All of it says "नमूना" or "Sample". It refuses to run on a server.

It also makes four logins, one for each role, and shows their new passwords once on the screen.

`corepack pnpm sample-data remove` takes all of it away and puts the homepage and settings back. What you
changed or wrote yourself meanwhile stays, and the command tells you about it. Only the record of work
keeps its lines, because nobody can erase it.

- Running it again gives the same content, no copies. Only the passwords are new.
- The breaking news line and the "Trending" strip never show sample words on the website, on purpose:
  nobody should ever read an invented line as breaking news. In the panel both have sample entries.
- The Video stories show a video from the paper's own channel. To use another one, change `SAMPLE_VIDEO` in
  `src/samples/stories.ts` and run the command again.
- The texts are in `src/samples/texts/`.

## Ways to earn money

All of these are in `/admin`, in the group Income, for admins only.

- **Ads you sell yourself:** choose a place, a picture, a link and the dates. The ad leaves by itself.
- **Google AdSense:** fills places you have not sold. It loads only on the live website.
- **Reader support:** a UPI ID or payment link. The box stays hidden until you fill one in.
- **Sponsored stories:** choose "Sponsored" as the kind of story. The page says at the top that it was
  paid for.

## The policy pages

- The texts are in `src/policy-texts.ts`, and in English in `src/policy-texts-english.ts`; `corepack pnpm policy-pages` brings untouched drafts up to date.
- Change a page in `/admin` under Website → Pages. It cannot be published while it holds `[NEEDS INPUT`.
- `docs/policy-review.html` is for the meeting with the owner and the lawyer. `corepack pnpm policy-review`
  writes it again from the texts.

## Search engines and AI

- `docs/seo-guide.md`: one page in Hindi for reporters. `docs/seo-audit.md`: what was checked, with links.
- **Two switches** in Site settings: AI training, and Google's Gemini. Training is off, Gemini is on
  (the owner's decision of 27 December 2026). Search is not affected.
- A story and its translation are linked once, from either side.
- A topic can have a main explainer. It stands at the top of the topic page.
- Google gets each large main photo in 16:9, 4:3 and 1:1. `corepack pnpm photo-shapes` adds these to older photos.
- `INDEXNOW_KEY` in the live settings tells Bing about new, moved and removed stories.
- Districts need 3 stories and topics 5 before Google may list them: `src/site/limits.ts`.

## Copying stories from the old website

It only reads the old site, one request at a time, and can be repeated safely.
A story that somebody changed in the new newsroom is never overwritten.

| Command                                       | What it does                                                 |
| --------------------------------------------- | ------------------------------------------------------------ |
| `corepack pnpm old-site --first-20 --dry-run` | Checks the first 20 stories, saves nothing                   |
| `corepack pnpm old-site --first-20`           | Copies them                                                  |
| `corepack pnpm old-site --limit 50`           | Copies the newest 50                                         |
| `corepack pnpm old-site --suggest`            | Writes lists of reporters, sections and tags to check        |
| `corepack pnpm approved-lists`                | Shows what the rows you approved in those lists would change |
| `corepack pnpm approved-lists --go`           | Changes it: reporter names, sections, topics                 |
| `corepack pnpm compare-sites`                 | Opens every old address on the new site and writes a report  |
| `corepack pnpm search-list --all`             | Writes the whole search list again                           |

Reports and lists are saved in `import-reports/`, which is not put in Git.
Put `yes` in the `approve` column of a list to accept a row. Existing lists are never overwritten.

## Going live

`docs/TARGETS.md` says how much lost time we accept, and how it is measured.
`docs/DEPLOY.md` explains every step, with backups, the way back, and a second lock for the newsroom.
`docs/reporter-guide.pdf` is a one-page guide in Hindi for reporters.
