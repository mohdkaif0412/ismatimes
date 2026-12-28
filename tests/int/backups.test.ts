import { renderToStaticMarkup } from 'react-dom/server'
import type { AddressInfo } from 'node:net'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { Dashboard } from '@/components/admin/Dashboard'
import { BackupNote } from '@/components/admin/BackupNote'
import { backupProblem, readBackup, watchBackups } from '@/lib/server/backups'
import { forgetKept, keep } from '@/lib/server/keep'
import { openNewsroom, type Newsroom } from './newsroom'

const HOUR = 3_600_000
const NOW = new Date('2026-12-28T06:00:00Z')
const backup = (hoursAgo: number, size = 40, before: number | null = 40, photosHoursAgo = 4) => ({
  time: new Date(NOW.getTime() - hoursAgo * HOUR),
  bytes: size * 1_000_000,
  before: before && before * 1_000_000,
  photos: new Date(NOW.getTime() - photosHoursAgo * HOUR),
})

let room: Newsroom
beforeAll(async () => void (room = await openNewsroom()))
afterAll(() => room.payload.destroy())

it('knows an old, a missing and a much smaller backup', () => {
  expect(backupProblem(backup(1), NOW)).toBeNull()
  expect(backupProblem(backup(2.9, 40, null, 25.9), NOW)).toBeNull()
  expect(backupProblem(backup(4), NOW)).toContain('4 hours old')
  expect(backupProblem(backup(1, 40, 40, 27), NOW)).toContain('photos were last saved 27 hours')
  expect(backupProblem('none', NOW)).toContain('no backup')
  expect(backupProblem(backup(1, 30), NOW)).toBeNull()
  expect(backupProblem(backup(1, 3), NOW)).toContain('much smaller (3.0 MB)')
})

describe('the note in the photo storage', () => {
  /** What the website understands when the storage answers like this. */
  async function read(status: number, body: string) {
    const asked: string[] = []
    const server = createServer((request, response) => {
      asked.push(request.url!)
      response.writeHead(status, { 'Content-Type': 'application/xml' }).end(body)
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const { port } = server.address() as AddressInfo
    const endpoint = `http://127.0.0.1:${port}`
    try {
      return await readBackup({ endpoint, region: 'auto', bucket: 'photos', id: 'x', secret: 'y' })
    } finally {
      server.close()
      expect(asked[0]).toMatch(/^\/photos\/db-backups\/newest\.json/)
    }
  }
  it('is understood exactly as backup.sh writes it', async () => {
    const script = readFileSync('deploy/backup.sh', 'utf8')
    const pattern = /printf '(\{.+?\})\\n'/.exec(script)![1]
    const values = ['2026-12-28T05:00:03Z', '41300000', 'null', '2026-12-27T21:00:09Z']
    const note = pattern.replace(/%s/g, () => values.shift()!)
    expect(await read(200, note)).toEqual({
      time: new Date('2026-12-28T05:00:03Z'),
      bytes: 41_300_000,
      before: null,
      photos: new Date('2026-12-27T21:00:09Z'),
    })
  })
  it('may be missing, but must not be broken', async () => {
    expect(await read(404, '<Error><Code>NoSuchKey</Code></Error>')).toBe('none')
    await expect(read(403, '<Error><Code>AccessDenied</Code></Error>')).rejects.toThrow()
    await expect(read(200, '{"time":"yesterday"}')).rejects.toThrow()
  })
  it('is not asked on your own computer', async () => {
    expect(await readBackup()).toBeNull()
  })
})

describe('the daily look', () => {
  const report = vi.fn<(error: unknown, where: string) => Promise<boolean>>()
  const look = (hours: number, read: typeof readBackup) =>
    watchBackups(room.payload, new Date(NOW.getTime() + hours * HOUR), { read, report })
  const said = () => report.mock.calls.map(([error]) => (error as Error).message)
  beforeEach(() => {
    report.mockReset().mockResolvedValue(true)
    Object.assign((globalThis as never as { __backups: object }).__backups, {
      next: 0,
      failures: 0,
      quietUntil: 0,
    })
  })

  it('happens once an hour and is quiet when all is well', async () => {
    const read = vi.fn(async () => backup(1))
    for (let minute = 0; minute < 60; minute++) await look(minute / 60, read)
    expect(read).toHaveBeenCalledTimes(1)
    await look(1, read)
    expect(read).toHaveBeenCalledTimes(2)
    expect(report).not.toHaveBeenCalled()
  })
  it('sends one email a day, and tries again when the email did not leave', async () => {
    const old = async () => backup(30)
    report.mockResolvedValueOnce(false)
    await look(0, old)
    await look(0.5, old)
    expect(report).toHaveBeenCalledTimes(1)
    for (let hour = 1; hour < 25; hour++) await look(hour, old)
    expect(report).toHaveBeenCalledTimes(2)
    expect(said()[0]).toContain('30 hours old')
    await look(25, old)
    expect(report).toHaveBeenCalledTimes(3)
  })
  it('tells a new problem at once after a good time', async () => {
    await look(0, async () => backup(30))
    await look(1, async () => backup(-1))
    await look(2, async () => backup(30))
    expect(report).toHaveBeenCalledTimes(2)
  })
  it('says nothing without storage, or on the first day of a new website', async () => {
    await look(0, async () => null)
    await look(24, async () => 'none' as const)
    expect(report).not.toHaveBeenCalled()
    // The first account is made now. A week later there must be a backup.
    await watchBackups(room.payload, new Date(Date.now() + 7 * 24 * HOUR), {
      read: async () => 'none',
      report,
    })
    expect(said()).toEqual([expect.stringContaining('no backup')])
  })
  it('reports a storage that does not answer after three tries', async () => {
    const read = () => Promise.reject(new Error('no answer'))
    for (const hour of [0, 1, 2, 3, 4]) await look(hour, read)
    expect(said()).toEqual([expect.stringContaining('could not be read: no answer')])
  })
})

describe('the line for admins', () => {
  const line = async (note: Awaited<ReturnType<typeof readBackup>>) => {
    forgetKept()
    await keep('backup', 300, async () => note)
    return renderToStaticMarkup(await BackupNote({ language: 'en' }))
  }
  it('shows date and size, a warning, or nothing', async () => {
    const recent = {
      time: new Date(Date.now() - HOUR),
      bytes: 41_300_000,
      before: null,
      photos: new Date(),
    }
    expect(await line(recent)).toMatch(/Newest backup: .+, 41\.3 MB<\/p>/)
    expect(await line(backup(9999))).toContain('Something is wrong')
    expect(await line('none')).toContain('none')
    expect(await line(null)).toBe('')
  })
  it('is on the first page of admins only', async () => {
    const has = (node: unknown): boolean => {
      if (Array.isArray(node)) return node.some(has)
      const { type, props } = (node ?? {}) as { type?: unknown; props?: { children?: unknown } }
      return type === BackupNote || (props?.children ? has(props.children) : false)
    }
    for (const level of ['reporter', 'sub_editor', 'editor', 'admin'] as const) {
      const { user } = room.people[level]
      const page = await Dashboard({
        payload: room.payload,
        user,
        i18n: { language: 'en' },
      } as never)
      expect(has(page), level).toBe(level === 'admin')
    }
  })
})

it('the night and the hour never start at the same moment', () => {
  const file = readFileSync('deploy/backup.Dockerfile', 'utf8')
  const lines = [...file.matchAll(/'(0 [^']+?) \/usr\/local\/bin\/backup (\w+)/g)]
  expect(lines.map(([, time, kind]) => [kind, time])).toEqual([
    ['hourly', '0 0-20,22,23 * * *'],
    ['nightly', '0 21 * * *'],
  ])
})
