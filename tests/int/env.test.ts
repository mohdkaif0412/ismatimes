import { describe, expect, it } from 'vitest'

import { readEnv } from '@/env'

const good = {
  APP_ENV: 'development',
  SITE_URL: 'http://localhost:3400',
  DATABASE_URL: 'postgres://user:hidden-password@localhost/db',
  PAYLOAD_SECRET: 'x'.repeat(32),
}

describe('settings check', () => {
  it('accepts complete settings', () => {
    expect(readEnv(good)).toEqual(good)
  })

  it.each(Object.keys(good))('stops if %s is missing', (name) => {
    expect(() => readEnv({ ...good, [name]: undefined })).toThrow(`${name}: is missing`)
    expect(() => readEnv({ ...good, [name]: '' })).toThrow(`${name}: is missing`)
  })

  it('lists every problem at once', () => {
    expect(() => readEnv({})).toThrow(/APP_ENV[^]*SITE_URL[^]*DATABASE_URL[^]*PAYLOAD_SECRET/)
  })

  it('requires https outside development', () => {
    expect(() => readEnv({ ...good, APP_ENV: 'production' })).toThrow('must use https')
    expect(
      readEnv({ ...good, APP_ENV: 'production', SITE_URL: 'https://ismatimes.com' }),
    ).toBeTruthy()
  })

  it('refuses a short secret and never prints it', () => {
    let message = ''
    try {
      readEnv({ ...good, PAYLOAD_SECRET: 'short-secret' })
    } catch (error) {
      message = String(error)
    }
    expect(message).toContain('at least 32')
    expect(message).not.toContain('short-secret')
  })
})
