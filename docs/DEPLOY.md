# Putting ISMA TIMES online

Follow this from top to bottom, once. Afterwards an update is one command.
The old website stays online until step 7, and you can go back after it.

You need: a Hostinger KVM 2 server (Mumbai, Ubuntu 24.04), a free Cloudflare account, and an account
with an email service such as Brevo or Amazon SES.

## 1. Save the old website first

In the old WordPress, make a full backup (files and database) and download it to your own computer.
Write down the present DNS entries of ismatimes.com, or take a picture of them. Step 8 needs them.

## 2. Cloudflare

1. Add the domain `ismatimes.com` to Cloudflare. **Do not change the nameservers yet.**
2. **R2 → Create bucket** twice: `ismatimes` for the photos and `ismatimes-backups` for the backups.
   Leave "Public access" off for both.
3. **R2 → Account Details → API Tokens → Manage → Create Account API token**, twice. Choose
   "Object Read & Write" both times, never "Admin". Limit the first one to the bucket `ismatimes` and
   the second one to `ismatimes-backups`. Keep both Access Keys, both Secret Keys and the endpoint for
   step 4. The second key goes only into the lines that begin with `BACKUP_`.
   **Protect the backups from deletion:** open the bucket `ismatimes-backups` → **Settings** → **Bucket
   lock rules** → **Add rule**: name `nightly`, prefix `nightly/`, retention 30 days → **Save changes**.
   Then a second rule: name `hourly`, prefix `hourly/`, retention 2 days.
   For 30 days nobody can delete or overwrite these files, also not somebody who broke into the server
   and has the key. The backup deletes them itself after 60 days.
4. **My Profile → API Tokens → Create token**: permission "Zone → Cache Purge", only for ismatimes.com.
   Keep the token and the Zone ID. With them a corrected or removed story also leaves Cloudflare at once.

## 3. The server

Log in (`ssh root@SERVER-ADDRESS`) and run:

```sh
apt update && apt upgrade -y
apt install -y git ufw unattended-upgrades
curl -fsSL https://get.docker.com | sh
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
adduser --disabled-password --gecos "" site && usermod -aG docker site
```

Use an SSH key and switch password logins off (`PasswordAuthentication no` in `/etc/ssh/sshd_config`,
then `systemctl restart ssh`). First check in a second window that the key works.

## 4. The website

```sh
su - site
git clone https://github.com/mohdkaif0412/ismatimes.git && cd ismatimes/deploy
cp env.example .env && chmod 600 .env && nano .env
./update.sh
```

For a private GitHub project, first add a read-only "deploy key" under Settings → Deploy keys.
Fill in every line of `.env` that is not marked optional. Keep a copy of the finished file in a password
manager: without it a lost server cannot be rebuilt (part 11). The website names any missing line and does
not start without it.

### Try it before readers see it

On your own computer, add one line to `/etc/hosts`: `SERVER-ADDRESS ismatimes.com www.ismatimes.com`.
Only your computer then opens the new website at https://ismatimes.com. Until step 7 the browser warns
about the certificate; that is expected. Create the first admin at https://ismatimes.com/admin **right
away**: whoever opens that page first becomes admin.

## 5. Bring the old stories over

```sh
cd ~/ismatimes/deploy
docker compose exec web node_modules/.bin/payload old-site --all --dry-run
docker compose exec web node_modules/.bin/payload old-site --all
```

This takes about two hours the first time. It only reads the old site and can be repeated safely; on
the last day it fetches only what is new.

If you approved names, sections or topics in the three lists, copy the lists to the server and run:

```sh
docker compose cp ../import-reports/. web:/app/import-reports/
docker compose exec web node_modules/.bin/payload approved-lists          # only shows what would change
docker compose exec web node_modules/.bin/payload approved-lists --go     # saves it
```

Then compare all old addresses with the new website:

```sh
docker compose exec web node_modules/.bin/payload compare-sites --site http://127.0.0.1:3400
docker compose cp web:/app/import-reports/compare-sites.csv .
```

Every row with text in the last column, `check_this`, needs a look.

### The policy pages

A new website creates the six policy pages by itself, as drafts with the present text. If the website was
installed before this text existed, bring the drafts up to date:

```sh
docker compose exec web node_modules/.bin/payload policy-pages          # only shows what would happen
docker compose exec web node_modules/.bin/payload policy-pages --go     # saves the new drafts
```

It replaces a page only while it is the untouched first draft. A page that somebody changed, or that was
ever published, is left alone. Running it twice is safe. It never publishes anything.

Then in the newsroom, under Website → Pages: fill in every `[NEEDS INPUT: …]`, let the owner and a lawyer
read the text, and publish **all six together**, because they link to each other. The panel refuses to
publish a page while a fact is missing.

## 6. Check before the switch

- [ ] Home, a section, a story, search, /en/, /contact-us/ on a phone
- [ ] A test story: write, send for review, publish, correct, remove
- [ ] A message through the contact form arrives in the newsroom
- [ ] The policy pages are filled in and published (they are drafts until then)
- [ ] `./restore.sh test` says RESTORE TEST OK
- [ ] The website reads its own old addresses: see the report from step 5

## 7. The switch

First stop writing on the old site and run the import from step 5 one last time. It must be **before**
the switch: afterwards ismatimes.com is the new website and the old one can no longer be read there.

1. Cloudflare → DNS: `A ismatimes.com → SERVER-ADDRESS` and `A www → SERVER-ADDRESS`, both with the
   **grey** cloud. Copy every mail entry (MX, TXT) exactly.
2. At the company where you bought the domain, set the two Cloudflare nameservers.
3. Wait until https://ismatimes.com opens without a warning. Then turn both clouds **orange**.
4. SSL/TLS → **Full (strict)**. Turn on "Always Use HTTPS".
5. **Caching → Cache Rules**, in this order:
   - _Newsroom_: path starts with `/admin`, or starts with `/api/` but not `/api/media/file/`, or is
     `/healthz`, or starts with `/preview` or `/search` → **Bypass cache**
   - _Pages_: everything else → **Eligible for cache**, Edge TTL "Use cache-control header if present,
     bypass cache if not", Browser TTL "Respect origin"
6. Speed → turn **off** Rocket Loader and Email Obfuscation. They change the pages.
7. **AI robots:** follow the next part, "Cloudflare and AI robots".
8. Google Search Console: hand in `/sitemap.xml` and `/news-sitemap.xml`.
9. Bing Webmaster Tools: hand in the same two sitemaps. If `INDEXNOW_KEY` is set in `.env`, open
   `https://ismatimes.com/YOUR-KEY.txt`: it must show the key. Bing then hears about every new, moved
   or removed story by itself. Google does not use this.
10. Remove the line from `/etc/hosts`.

Google Analytics and ads start by themselves now, because the site runs with `APP_ENV=production`.
Check in Google Analytics → Realtime that one visit counts as one view, not two.
For readers in Europe, Google asks for a consent message: AdSense → Privacy & messaging.

### Cloudflare and AI robots

Our website has its own two switches (Newsroom → Site settings): one for AI training, one for Gemini.
Cloudflare has switches too, and they are stronger: Cloudflare can block a robot before it reaches us.

1. Cloudflare → **Security → Settings** → filter by _Bot traffic_ → **AI Crawler and Agent access
   policies**.
2. **Search: Allow (do not block).** Otherwise ChatGPT search, Perplexity and others cannot show our
   stories.
3. **Agents: Allow (do not block).** These open one page because a person asked.
4. **Training: Allow (do not block).** This sounds wrong, but it is the safe choice. Cloudflare writes
   that its Training rules also apply to robots that do both search and training, and it does not say
   what this means for Googlebot and Bingbot. Our own robots.txt already asks the training robots to
   stay away.
5. Never choose **Block on pages with ads** for Search or Training: our pages carry ads, so it would
   mean nearly every page.
6. **Bot Preference Sync: off.** When it is on and a policy above blocks something, Cloudflare writes its
   own lines on top of our robots.txt.
7. Check: open `https://ismatimes.com/robots.txt`. The first line must be `User-agent: *`, and
   `Google-Extended` and `GPTBot` must stand there exactly as our switches say. Nothing about
   "Content-Signal" or "Cloudflare" may be in it.
8. Google Search Console → **URL Inspection** → paste the address of a story → **Test live URL**. It must
   say that the page is available to Google. Do the same in Bing Webmaster Tools.

Names checked on 27 December 2026 in Cloudflare's documents:
[AI crawler policies](https://developers.cloudflare.com/bots/additional-configurations/block-ai-bots/),
[managed robots.txt](https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/).

### After two or three weeks

Search Console → Core Web Vitals shows how quickly the pages react for real visitors (INP: 200 ms or
less). This cannot be measured before people visit.

## 8. If something goes wrong

| Problem                  | What to do                                                            |
| ------------------------ | --------------------------------------------------------------------- |
| A new version is broken  | `./rollback.sh` (about a minute, content stays)                       |
| Content was destroyed    | `./restore.sh live FILE.dump`                                         |
| The whole server is gone | Part 11                                                               |
| The whole move failed    | Put the old DNS entries from step 1 back. The old site is still there |
| The site is slow or down | `docker compose ps`, then `docker compose logs --tail 100 web`        |

Keep the old hosting for at least one month after the switch.

## 9. Two-step login, and a second lock in front of the newsroom

Editors and admins need a code from an authenticator app as well as their password. The first login
after this update shows a square picture to scan, and then ten backup codes. Each works once.
Reporters and sub-editors can switch it on themselves on their account page.

**Somebody lost the phone:**

1. They have a backup code: they type it in place of the app's code, and make new codes later.
2. No backup code: another admin first makes sure it is really that person (a call, not an email),
   opens their account in the newsroom and presses "Remove second step". This also ends all their open
   logins. The next login sets up the new phone. The audit log keeps a note.
3. The only admin lost both. On the server, in `~/ismatimes/deploy`:
   `docker compose exec web node_modules/.bin/payload second-step-reset name@example.com`

So keep at least **two admins**, and keep the backup codes away from the phone. `PAYLOAD_SECRET`
locks the stored app secrets. Part 12 says how to change it without anybody having to start again.

### The second lock

Cloudflare → Zero Trust → Access → Applications → **Add self-hosted**: domain `ismatimes.com`, path
`admin`. Rule: Allow, "Emails", and list the newsroom's addresses. Everybody then needs a code from
their email before they even see the login page. Only `/admin` may be protected, not `/api`: photos and
the reader forms use it.

## 10. Every day, week and month

- **Every hour** the database is copied, and kept for 48 hours. **Every night** at 2:30 also all photos.
  The nightly database is kept 14 days on the server and 60 days in R2, in a bucket of their own; photos exist in R2 and on the server. The backup
  leaves a small note about the newest copy for the website, which looks at it once an hour. If it is older than 3 hours or much smaller than the last nightly one, or if the photos are older than 26 hours, `ALERT_EMAIL` gets an
  email. Admins see its date and size at the bottom of the newsroom's first page.
- **Every month** run `./restore.sh test`. A backup nobody has tried is only a hope.
- **All errors of today,** one line for each, in the folder `deploy`:
  `docker compose logs --no-log-prefix --since "$(date +%F)T00:00:00" web | grep '"level":"error"'`
  Every line has the time, the place, the message and the number of the request. The email about an
  error shows the same number.
- **How fast is the website?** `./speed.sh` shows the last 24 hours: requests, usual time, slow time and
  errors, for pages, search, `/api` and `/admin`. Pages that Cloudflare answers from its own copy are
  not counted here. If 5 of 100 answers in an hour take longer than one second (with at least 50
  requests), `ALERT_EMAIL` gets an email, at most one an hour. The log holds no addresses of readers, no
  cookies and no search words, and never grows over 80 MB.
- **An outside watcher:** create a free check on `https://ismatimes.com/healthz` with a service such as
  UptimeRobot, with an alarm to your phone. If `ALERT_EMAIL` is set, the website also sends errors by
  email.
- **Updates:** `cd ~/ismatimes/deploy && ./update.sh`. It saves a backup, updates, and starts. If the
  new version does not work, the last good one is started again by itself, and the last lines say
  "THE UPDATE FAILED". Then nothing is lost: send those lines to the developer.
- **Rule for developers: a database change must work with the version before it.** Going back changes
  the website, never the database. So a change may add things (a new table, a new field that may be
  empty), and the old version does not notice. Removing or renaming takes two updates: first a version
  that does not use the old field any more, and only in a later update the change that removes it.
- Look at free space now and then: `df -h`. Old versions go away with `docker image prune -a`.

### Who may do what on the server

The database has three users, each with its own password in `deploy/.env`:

| User               | May                               | Used by                      |
| ------------------ | --------------------------------- | ---------------------------- |
| `ismatimes_owner`  | change tables                     | updates and restores only    |
| `ismatimes_web`    | read and write rows, nothing else | the website and its commands |
| `ismatimes_backup` | read                              | the backup                   |

`users.sh` makes them, and `update.sh` and `restore.sh` call it by themselves. The master account
`ismatimes` has no password: it works only from inside the database container. Each container also gets
only the settings it needs. A new setting must be written into `docker-compose.yml` by name.

**Changing a database password:** write the new one into `deploy/.env`, then run `./update.sh`.

## 11. The whole server is lost

For the worst day: the server is broken, deleted or locked. The stories are in the bucket
`ismatimes-backups`, the photos in the bucket `ismatimes`. At most the last hour of work is missing.

You need: your copy of `deploy/.env` from the password manager, the Cloudflare login and the Hostinger
login. Write down the time when you begin (docs/TARGETS.md).

1. **A new server.** Order it and do part 3 of this page. Leave the DNS alone for now: nobody visits the
   new server until step 5.
2. **An empty website.**

   ```sh
   su - site
   git clone https://github.com/mohdkaif0412/ismatimes.git && cd ismatimes/deploy
   nano .env        # paste your saved copy
   chmod 600 .env
   ./update.sh
   ```

3. **The stories.**

   ```sh
   ./restore.sh list                 # shows what is in the storage
   ./restore.sh fetch                # copies the newest one to this server
   ./restore.sh live FILE.dump       # the file name that "fetch" printed; type yes
   ```

   If somebody destroyed stories before the server was lost, choose an older file: `./restore.sh fetch
FILE.dump`. The photos need nothing: the website reads them from their bucket.

4. **Look at it first.** Add the line `NEW-SERVER-ADDRESS ismatimes.com www.ismatimes.com` to `/etc/hosts` on
   your own computer, as in part 4. Open the homepage, a story with a photo, and log in.
5. **Send the readers there.** Cloudflare → DNS: change both A entries to the new address, with the **grey**
   cloud. When https://ismatimes.com opens without a warning, turn both clouds **orange**. Remove the line
   from `/etc/hosts`.
6. **If somebody broke in**, change every password and key in `.env` before step 2, and make new storage
   keys in Cloudflare. Part 12 says what each change does. Leave `PAYLOAD_SECRET_BEFORE` empty in this
   case: then the stolen key opens nothing, and everybody sets up the second login step again.

**The photo bucket is gone, but the server is there:** the photos are also in `deploy/backups/media`. Make
the bucket again and ask the developer to copy them back.

Tried on 28 December 2026 with a full copy on a normal computer (2,069 stories): steps 2 and 3 took
2 minutes 31 seconds, and every story was there. A small server builds the website more slowly. Ordering
the server and part 3 come on top, and so does the wait for the DNS.

## 12. Changing keys and passwords

**When:** somebody who knew them leaves, or a key may be known to others. And look at this list **once a
year**, for example every January.

**How, every time:** write the new value into `deploy/.env`, run `./update.sh`, open the website and log in.
Then put the new `.env` into the password manager. Delete an old key at its service only **after** that.

| Key                                                                      | Where the new one comes from                                 | What happens                                                           |
| ------------------------------------------------------------------------ | ------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Main key `PAYLOAD_SECRET`                                                | `openssl rand -hex 32`                                       | See below. Everybody has to log in again                               |
| `DB_OWNER_PASSWORD`, `DB_WEB_PASSWORD`, `DB_BACKUP_PASSWORD`             | `openssl rand -hex 16`, a different one for each             | Nothing. `update.sh` changes them in the database too                  |
| Photo storage: `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`                | Cloudflare R2, as in part 2, only for the bucket `ismatimes` | Nothing                                                                |
| Backup storage: `BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY` | Cloudflare R2, as in part 2, only for `ismatimes-backups`    | Nothing. Check with `docker compose exec backup backup now`            |
| Mail: `SMTP_USER`, `SMTP_PASS`                                           | Your mail service                                            | Nothing. Check with "Forgot password?" on the login page               |
| `CLOUDFLARE_API_TOKEN`                                                   | Cloudflare → My Profile → API Tokens, as in part 2           | Nothing. Check: a corrected story shows at once                        |
| `INDEXNOW_KEY`                                                           | `openssl rand -hex 16`                                       | Nothing. The website shows the new key to the search engines by itself |

### The main key

1. In `deploy/.env`, copy the value of `PAYLOAD_SECRET` into the line `PAYLOAD_SECRET_BEFORE`.
2. Write a new value into `PAYLOAD_SECRET`, then `./update.sh`.
3. Everybody logs in again. The code from the app works as before, and so do the old backup codes. The
   website now locks each person's app secret with the new key.
4. Ask everybody to make **new backup codes** on their account page. The old ones stop working in step 5.
5. When everybody has logged in once, empty the line `PAYLOAD_SECRET_BEFORE` and run `./update.sh` again.
   Whoever did not log in until then needs "Remove second step" (part 9).

The "stop" links in newsletters that were sent before the change work only while the earlier key is there.
After step 5 those readers can still leave with the link in any newer newsletter. Links to confirm a new
subscription stop at once: whoever signed up in the last three days signs up again.

**If somebody may have stolen the main key,** do steps 1 to 5 on the same day. If they may also have a copy
of the database, leave `PAYLOAD_SECRET_BEFORE` empty from the start and remove everybody's second step
(part 9), because the stolen key opens the old app secrets.
