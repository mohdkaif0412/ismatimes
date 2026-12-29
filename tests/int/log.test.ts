import { readdirSync, readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'

import { cleanConsole, logLine, quietPath, requestNumber } from '@/lib/server/log'

it('one error is one line, with time, level, place, message and request number', () => {
  const error = new Error('first\nsecond', { cause: { code: '23505' } })
  const text = logLine('error', 'Views', 'Not saved', { error, request: 'abcd-1234', now: 0 })
  expect(text).not.toContain('\n')
  expect(JSON.parse(text)).toEqual({
    time: '1970-01-01T00:00:00.000Z',
    level: 'error',
    where: 'Views',
    message: 'Not saved: first\nsecond',
    request: 'abcd-1234',
    code: '23505',
    stack: expect.stringContaining('log.test.ts'),
  })
  expect(JSON.parse(logLine('info', 'a', 'b'))).not.toHaveProperty('request')
})

it('no email, search word or key of a link gets into a line', () => {
  const error = Object.assign(new Error('550 <asha@example.com>: unknown'), { name: 'Mail' })
  const text = logLine('error', 'Newsletter', 'Not sent', { error })
  expect(text).toContain('550 <…@…>: unknown')
  expect(text).not.toContain('asha')
  expect(quietPath('/search/?q=secret')).toBe('/search/')
  expect(quietPath('/admin/new-password/abc123?x=1')).toBe('/admin/new-password/…')
})

it('believes only a request number that looks like one', () => {
  expect(requestNumber(new Headers({ 'X-Request-ID': 'b0daabf3-b511' }))).toBe('b0daabf3-b511')
  expect(requestNumber({ 'x-request-id': 'b0daabf3-b511' })).toBe('b0daabf3-b511')
  for (const bad of ['short', 'with a space', 'x'.repeat(65), '"},{"a":"']) {
    expect(requestNumber({ 'x-request-id': bad })).toBeUndefined()
  }
  expect(requestNumber(undefined)).toBeUndefined()
})

it('what others write becomes a line too, and our own lines stay as they are', () => {
  const written = vi.spyOn(console, 'error').mockImplementation(() => {})
  const before = console.error
  cleanConsole(true)
  console.error('⨯', new Error('Failed query: select $1\nparams: secret'))
  console.error(logLine('error', 'Views', 'x'))
  console.error = before
  const lines = written.mock.calls.map(([line]) => JSON.parse(line))
  expect(lines[0]).toMatchObject({ where: 'website', message: '⨯: Failed query: select $1' })
  expect(lines[1]).toMatchObject({ where: 'Views', message: 'x' })
  expect(String(written.mock.calls)).not.toContain('secret')
  written.mockRestore()
})

it('nobody goes around the helper', () => {
  // Commands that a person starts by hand may talk to that person.
  const mayTalk =
    /^(import|samples)\/|seed|lib\/server\/log\.ts$|second-step-reset|search-list\.ts$/
  const others = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !mayTalk.test(file))
    .filter((file) =>
      /console\.(error|warn|log)\(|logger\.(error|warn)\(/.test(
        readFileSync(`src/${file}`, 'utf8'),
      ),
    )
  expect(others).toEqual([])
})
