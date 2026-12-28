import { renderToStaticMarkup } from 'react-dom/server'
import type { AddressInfo } from 'node:net'
import { createServer } from 'node:http'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { Dashboard } from '@/components/admin/Dashboard'
import { BackupNote } from '@/components/admin/BackupNote'
import { backupProblem, readBackups, watchBackups } from '@/lib/server/backups'
import { forgetKept, keep } from '@/lib/server/keep'
import { openNewsroom, type Newsroom } from './newsroom'

const HOUR = 3_600_000
const NOW = new Date('2026-12-28T06:00:00Z')
const backup = (hoursAgo: number, megabytes = 40) => ({
  time: new Date(NOW.getTime() - hoursAgo * HOUR),
  bytes: megabytes * 1_000_000,
})

let room: Newsroom
beforeAll(async () => void (room = await openNewsroom()))
afterAll(() => room.payload.destroy())

it('knows an old, a missing and a much smaller backup', () => {
  expect(backupProblem([backup(4), backup(28)], NOW)).toBeNull()
  expect(backupProblem([backup(25.9)], NOW)).toBeNull()
  expect(backupProblem([backup(27)], NOW)).toContain('27 hours old')
  expect(backupProblem([], NOW)).toContain('no backup')
  expect(backupProblem([backup(4, 30), backup(28, 40)], NOW)).toBeNull()
  expect(backupProblem([backup(4, 3), backup(28, 40)], NOW)).toContain('much smaller (3.0 MB)')
})

describe('the storage', () => {
  it('is read page by page, only the database copies, newest first', async () => {
    const file = (key: string, day: number, size: number) =>
      `<Contents><Key>${key}</Key><LastModified>2026-12-${day}T21:00:00.000Z</LastModified><Size>${size}</Size></Contents>`
    const asked: string[] = []
    const server = createServer((request, response) => {
      asked.push(request.url!)
      const isSecond = request.url!.includes('continuation-token=more')
      response.setHeader('Content-Type', 'application/xml')
      response.end(
        `<?xml version="1.0"?><ListBucketResult>${
          isSecond
            ? file('db-backups/c.dump', 27, 300)
            : `<IsTruncated>true</IsTruncated><NextContinuationToken>more</NextContinuationToken>${file('db-backups/a.dump', 25, 100)}${file('db-backups/notes.txt', 28, 1)}`
        }</ListBucketResult>`,
      )
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const { port } = server.address() as AddressInfo
    const found = await readBackups({
      endpoint: `http://127.0.0.1:${port}`,
      region: 'auto',
      bucket: 'photos',
      id: 'x',
      secret: 'y',
    })
    server.close()
    expect(found?.map(({ bytes }) => bytes)).toEqual([300, 100])
    expect(asked[0]).toMatch(/^\/photos.*prefix=db-backups%2F/)
  })
  it('is not asked on your own computer', async () => {
    expect(await readBackups()).toBeNull()
  })
})

describe('the daily look', () => {
  const report = vi.fn<(error: unknown, where: string) => Promise<boolean>>()
  const look = (hours: number, read: () => Promise<ReturnType<typeof backup>[] | null>) =>
    watchBackups(room.payload, new Date(NOW.getTime() + hours * HOUR), { read, report })
  const said = () => report.mock.calls.map(([error]) => (error as Error).message)
  beforeEach(() => {
    report.mockReset().mockResolvedValue(true)
    Object.assign((globalThis as never as { __backups: object }).__backups, {
      next: 0,
      failures: 0,
    })
  })

  it('happens once a day and is quiet when all is well', async () => {
    const read = vi.fn(async () => [backup(1), backup(25)])
    for (let minute = 0; minute < 60; minute++) await look(minute / 60, read)
    await look(23.9, read)
    expect(read).toHaveBeenCalledTimes(1)
    await look(24, read)
    expect(read).toHaveBeenCalledTimes(2)
    expect(report).not.toHaveBeenCalled()
  })
  it('reports an old backup, and tries again when the email did not leave', async () => {
    const read = async () => [backup(30)]
    report.mockResolvedValueOnce(false)
    await look(0, read)
    await look(0.5, read)
    expect(report).toHaveBeenCalledTimes(1)
    await look(1, read)
    await look(2, read)
    expect(report).toHaveBeenCalledTimes(2)
    expect(said()[0]).toContain('30 hours old')
  })
  it('says nothing without storage, or on the first day of a new website', async () => {
    await look(0, async () => null)
    await look(24, async () => [])
    expect(report).not.toHaveBeenCalled()
    // The first account is made now. A week later there must be a backup.
    await watchBackups(room.payload, new Date(Date.now() + 7 * 24 * HOUR), {
      read: async () => [],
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
  const line = async (list: ReturnType<typeof backup>[] | null) => {
    forgetKept()
    await keep('backups', 300, async () => list)
    return renderToStaticMarkup(await BackupNote({ language: 'en' }))
  }
  it('shows date and size, a warning, or nothing', async () => {
    const recent = { time: new Date(Date.now() - 5 * HOUR), bytes: 41_300_000 }
    expect(await line([recent])).toMatch(/Newest backup: .+, 41\.3 MB<\/p>/)
    expect(await line([backup(9999)])).toContain('Something is wrong')
    expect(await line([])).toContain('none')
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
