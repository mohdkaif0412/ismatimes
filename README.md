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
Tests use separate databases and never touch your data.

On a new computer, the browser tests first need: `corepack pnpm exec playwright install chromium`

## Settings

`.env` holds secrets for this computer. Never share it or commit it. `.env.example` explains each one.

## Changing the database structure

After editing a collection: `corepack pnpm generate`, then `corepack pnpm payload migrate:create short-name`,
then `corepack pnpm migrate`.

## Who can do what

| Role | Can do |
|---|---|
| रिपोर्टर | Create and edit own drafts, submit for review |
| उप-संपादक | Edit all drafts and stories in review, send back, manage photos |
| संपादक | Publish, schedule, correct, remove, homepage, sections, topics, authors |
| एडमिन | Users, settings, redirects, audit log |

The rules live in `src/workflow/rules.ts` and `src/workflow/article-hooks.ts`.
Every rule is tested in `tests/int/`.

Scheduled stories are published by the running website, which checks three times a minute.
