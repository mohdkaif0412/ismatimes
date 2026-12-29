import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { kindOf, readRequests, speedOf, speedProblem, speedReport, watchSpeed } from '@/lib/server/speed' // prettier-ignore

const HOUR = 3_600_000
const now = Date.now()
let folder: string
beforeEach(() => (folder = mkdtempSync(path.join(tmpdir(), 'speed-'))))
afterEach(() => rmSync(folder, { recursive: true }))
const line = (uri: string, duration: number, status = 200, ago = 60_000) =>
  JSON.stringify({ ts: (now - ago) / 1000, request: { uri }, duration, status })
const write = (name: string, lines: string[]) =>
  writeFileSync(path.join(folder, name), `${lines.join('\n')}\n`)

it('knows pages, search, api, newsroom and files', () => {
  const kinds = { '/': 'pages', '/en/a-story/': 'pages', '/search/': 'search', '/en/search/': 'search', '/api/cards': '/api', '/admin': '/admin', '/_next/x.js': 'files', '/healthz': 'files', '/administration/': 'pages' } // prettier-ignore
  for (const [address, kind] of Object.entries(kinds)) expect(kindOf(address), address).toBe(kind)
})

it('counts right, also over two files, and leaves out what is old or half written', async () => {
  write('access.log', [
    line('/', 0.1),
    line('/', 0.3, 502),
    line('/', 9, 200, 25 * HOUR),
    '{"ts":1',
  ])
  write('access-2026-12-29.log', [line('/search/', 0.2)])
  write('other.log', [line('/', 5)])
  const requests = (await readRequests(now - 24 * HOUR, folder))!
  expect(speedOf(requests)).toEqual({ requests: 3, p50: 0.2, p95: 0.3, errors: 1 })
  const hundred = Array.from({ length: 100 }, (_, i) => ({ kind: 'pages', seconds: i + 1, isError: false }) as const) // prettier-ignore
  expect(speedOf(hundred)).toMatchObject({ p50: 50, p95: 95 })
  const report = await speedReport(folder)
  expect(report).toMatch(/^search +1 +0\.20 s +0\.20 s +0$/m)
  expect(report).toMatch(/^all +3 +0\.20 s +0\.30 s +1$/m)
  // The same through the file that speed.sh starts, without the rest of the website.
  const { stdout, stderr } = spawnSync(process.execPath, ['deploy/speed.mjs', folder], { encoding: 'utf8' }) // prettier-ignore
  expect(stdout.trim(), stderr).toBe(report)
  // A file that nobody wrote to since then is not even opened.
  utimesSync(path.join(folder, 'access.log'), 0, 0)
  expect(await readRequests(now - HOUR, folder)).toHaveLength(1)
})

it('without a log it says nothing', async () => {
  expect(await readRequests(0, path.join(folder, 'nothing'))).toBeNull()
})

it('tells the admin only when many requests are slow', () => {
  const speed = { requests: 50, p50: 0.1, p95: 1.2, errors: 0 }
  expect(speedProblem(speed)).toContain('longer than 1.2 seconds (50 requests)')
  expect(speedProblem({ ...speed, requests: 49 })).toBeNull()
  expect(speedProblem({ ...speed, p95: 1 })).toBeNull()
})

it('looks once an hour, so there is at most one email in an hour', async () => {
  const report = vi.fn(async () => true)
  write(
    'access.log',
    Array.from({ length: 60 }, () => line('/', 2, 200, -HOUR)),
  )
  utimesSync(path.join(folder, 'access.log'), now, (now + 2 * HOUR) / 1000)
  for (let minute = 0; minute <= 125; minute++) await watchSpeed(now + minute * 60_000, folder, report) // prettier-ignore
  expect(report).toHaveBeenCalledTimes(2)
})

it('the web server in front writes nothing about a person', () => {
  const rules = readFileSync('deploy/caddy/Caddyfile', 'utf8')
  for (const part of [
    'request>remote_ip',
    'request>client_ip',
    'request>headers',
    'resp_headers',
  ]) {
    expect(rules).toContain(`${part} delete`)
  }
  expect(rules.match(/^\t+log \{/gm)).toHaveLength(2)
  expect(rules.match(/^\t+import quiet$/gm)).toHaveLength(2)
})
