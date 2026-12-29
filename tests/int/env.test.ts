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
    expect(readEnv(good)).toMatchObject(good)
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
  })

  it('requires photo storage on a real server, and never accepts half of it', () => {
    const live = { ...good, APP_ENV: 'production', SITE_URL: 'https://ismatimes.com' }
    const storage = {
      S3_ENDPOINT: 'https://storage.example.com',
      S3_REGION: 'auto',
      S3_BUCKET: 'photos',
      S3_ACCESS_KEY_ID: 'key',
      S3_SECRET_ACCESS_KEY: 'secret',
    }
    expect(() => readEnv(live)).toThrow('S3_BUCKET: is missing')
    expect(readEnv({ ...live, ...storage })).toBeTruthy()
    expect(() => readEnv({ ...good, S3_BUCKET: 'photos' })).toThrow('S3_ENDPOINT: is missing')
    expect(readEnv({ ...good, S3_BUCKET: '' }).S3_BUCKET).toBeUndefined()
  })

  it('accepts the earlier main key only when it is long enough', () => {
    expect(readEnv({ ...good, PAYLOAD_SECRET_BEFORE: '' }).PAYLOAD_SECRET_BEFORE).toBeUndefined()
    expect(() => readEnv({ ...good, PAYLOAD_SECRET_BEFORE: 'short' })).toThrow('at least 32')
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
