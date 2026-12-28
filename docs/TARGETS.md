# What we promise ourselves

> **Suggestions.** These numbers count only after the owner of ISMA TIMES has approved them.
> Approved by: [NEEDS INPUT] on [NEEDS INPUT]

| Question                                        | Target                | In other words                            |
| ----------------------------------------------- | --------------------- | ----------------------------------------- |
| How often can people read the site?             | 99.5 % of every month | about 3.6 hours may be lost in a month    |
| How much work may be lost if the worst happens? | at most 1 hour        | what was written since the last full hour |
| How soon is the site back after a disaster?     | within 4 hours        | from "we noticed" to "readers can read"   |

## How we measure

**Can people read the site?** An outside watcher opens `https://ismatimes.com/healthz` every five minutes
(docs/DEPLOY.md, part 10). At the end of the month, write down its number of lost minutes. Out of
30 days, 0.5 % is 216 minutes. A planned update counts too, if readers saw an error.

`/healthz` also fails when only the database is down. Readers still get most pages then, so the real
loss is often smaller than the number.

**How much work may be lost?** The database is saved every hour. The newsroom's first page shows admins
the time of the newest backup. If it is older than 3 hours, `ALERT_EMAIL` gets an email. Photos live in
the cloud storage from the first second and are copied to the server every night.

**How soon are we back?** Once every three months, do part 11 of docs/DEPLOY.md on an empty test server
and write down the time. Every month, run `./restore.sh test`.

| Date | What we tried | Time it took | What was lost |
| ---- | ------------- | ------------ | ------------- |

## When the 3.6 hours are used up

Until the next month begins:

1. No new features and no changes of the design. Only repairs, security updates and news.
2. The first repair is the reason for the biggest loss of this month.
3. Write one sentence about it: what happened, how we noticed, what stops it next time.

If this happens two months in a row, talk about it: either the target is wrong, or the server needs more
work than it gets.
