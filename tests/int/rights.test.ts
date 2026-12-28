import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

/**
 * The live server gives the website, the updates and the backup three different database users.
 * This test makes them on the test computer, in a database of its own, and then uses the website
 * with the small rights it has there.
 */
const master = vi.hoisted(() => {
  const url = new URL(process.env.DATABASE_URL!)
  const as = (user: string) => {
    const other = new URL(url)
    other.pathname = '/ismatimes_rights'
    if (user) Object.assign(other, { username: `ismatimes_${user}`, password: 'onlyForThisTest' })
    return other.toString()
  }
  const all = { start: url.toString(), master: as(''), owner: as('owner'), web: as('web'), backup: as('backup') } // prettier-ignore
  process.env.DATABASE_URL = all.web
  return all
})

import { secondStep } from '@/lib/server/second-step'
import { countView, mostRead, saveViews } from '@/site/views'
import { readMenu } from '@/site/menu'
import { searchStories } from '@/site/search'
import { readShell } from '@/site/shell'
import { sendNewsletters } from '@/workflow/send-newsletters'
import { openNewsroom, type Newsroom } from './newsroom'

let room: Newsroom
const pools: Newsroom['payload']['db']['pool'][] = []
const open = (connectionString: string) => {
  const Pool = room.payload.db.pool.constructor as new (o: object) => (typeof pools)[number]
  const pool = new Pool({ connectionString, max: 1 })
  pools.push(pool)
  return pool
}
const migrate = (url: string) =>
  execFileSync('node_modules/.bin/payload', ['migrate'], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: ['ignore', 'ignore', 'inherit'],
  })

beforeAll(async () => {
  // The library for the database comes with Payload. It is reached the same way as in site.spec.ts.
  const { createRequire } = await import('node:module')
  const { Client } = createRequire(import.meta.resolve('@payloadcms/db-postgres'))('pg')
  const run = async (url: string, ...lines: string[]) => {
    const client = new Client({ connectionString: url })
    await client.connect()
    for (const line of lines) await client.query(line)
    await client.end()
  }
  await run(
    master.start,
    'drop database if exists ismatimes_rights with (force)',
    'create database ismatimes_rights',
  )
  // Like a server from before: the master made everything. Then the three users take over, twice.
  await run(master.master, 'drop schema public cascade', 'create schema public')
  migrate(master.master)
  const users = ['owner', 'web', 'backup'].map((name) => `set isma.${name} = 'onlyForThisTest'`)
  const rights = readFileSync('deploy/users.sql', 'utf8')
  await run(master.master, ...users, rights)
  await run(master.master, ...users, rights)
  room = await openNewsroom()
}, 90_000)
afterAll(async () => {
  await Promise.all(pools.map((pool) => pool.end()))
  await room.payload.destroy()
})

const refused = /permission denied|must be owner|read-only transaction/

describe('the website', () => {
  it('really uses the small user', async () => {
    const { rows } = await room.payload.db.pool.query(
      `select current_user as me, rolsuper, rolcreatedb, rolcreaterole from pg_roles where rolname = current_user`,
    )
    expect(rows).toEqual([
      { me: 'ismatimes_web', rolsuper: false, rolcreatedb: false, rolcreaterole: false },
    ])
  })
  it('can do its whole work', async () => {
    const { payload } = room
    const { id } = await room.draft('reporter', { headline: 'गया में नया पुल' })
    expect((await room.step('reporter', id, 'submit')).status).toBe(200)
    expect((await room.publish('editor', id)).status).toBe(200)
    await room.step('editor', id, 'correct', { text: 'सुधार' })
    expect((await searchStories(payload, { text: 'पुल', page: 1 }, 'hi')).total).toBeGreaterThan(0)
    await readShell(payload, 'hi')
    await readMenu(payload, 'hi')
    countView(payload, { path: '/', source: 'google', device: 'phone' })
    await saveViews(payload)
    await mostRead(payload, 'hi')
    await sendNewsletters(payload)
    const steps = secondStep(payload)
    await steps.begin(room.people.editor2.user.id, 'editor-two@example.com')
    await steps.clear(room.people.editor2.user.id)
    expect((await room.step('editor', id, 'remove', { note: 'गलत' })).status).toBe(200)
  })
  it.each([
    'create table mine (id int)',
    'create temp table mine (id int)',
    'create schema mine',
    'alter table articles add column mine int',
    'drop table articles',
    'truncate articles cascade',
    'create database mine',
    'create role mine',
    "copy articles to program 'cat'",
    'set role ismatimes_owner',
  ])('may not: %s', async (line) => {
    await expect(room.payload.db.pool.query(line)).rejects.toThrow(refused)
  })
})

describe('the backup', () => {
  it('reads everything and writes nothing', async () => {
    const backup = open(master.backup)
    const { rows } = await backup.query(
      `select relname, relkind from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'S')`,
    )
    expect(rows.length).toBeGreaterThan(80)
    for (const { relname } of rows) await backup.query(`select 1 from "${relname}" limit 1`)
    for (const line of [
      'delete from articles',
      'create table mine (id int)',
      "select setval('articles_id_seq', 1)",
      'set default_transaction_read_only = off; delete from articles',
    ]) {
      await expect(backup.query(line), line).rejects.toThrow(refused)
    }
  })
})

describe('the owner', () => {
  it('changes tables, and the others may use a new one at once', async () => {
    migrate(master.owner)
    const owner = open(master.owner)
    await owner.query('create table later (id serial primary key, name text)')
    await owner.query('alter table articles add column later text')
    await room.payload.db.pool.query("insert into later (name) values ('x')")
    expect((await open(master.backup).query('select name from later')).rows).toEqual([
      { name: 'x' },
    ])
    await owner.query('alter table articles drop column later')
    await expect(owner.query('create role mine')).rejects.toThrow(refused)
  })
})
