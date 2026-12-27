import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { emptyDatabase } from './newsroom'

const password = 'Correct-Horse-27'
const email = 'editor@example.com'
let payload: Payload
let id: number

beforeAll(async () => {
  payload = await getPayload({ config })
  await emptyDatabase(payload)
  id = (await payload.create({ collection: 'users', data: { name: 'Test', email, password } })).id
})
afterAll(() => payload.destroy())

const login = (value: string) =>
  payload.login({ collection: 'users', data: { email, password: value } })

describe('accounts', () => {
  it.each(['short', 'aaaaaaaaaaaaaaa', 'weakuser-weakuser'])(
    'refuses the weak password "%s" for a new account',
    async (weak) => {
      await expect(
        payload.create({
          collection: 'users',
          data: { name: 'Weak', email: 'weakuser@example.com', password: weak },
        }),
      ).rejects.toThrow()
    },
  )

  it('refuses a weak password when changing it, and the old one still works', async () => {
    await expect(
      payload.update({ collection: 'users', id, data: { password: 'short' } }),
    ).rejects.toThrow()
    expect((await login(password)).token).toBeTruthy()
  })

  it('refuses a weak password in a reset, and accepts a strong one', async () => {
    const token = await payload.forgotPassword({
      collection: 'users',
      data: { email },
      disableEmail: true,
    })
    const reset = (value: string) =>
      payload.resetPassword({
        collection: 'users',
        data: { token, password: value },
        overrideAccess: true,
      })
    await expect(reset('short')).rejects.toThrow()
    await reset(password)
    expect((await login(password)).token).toBeTruthy()
  })

  it('can change a name without giving a password', async () => {
    const user = await payload.update({ collection: 'users', id, data: { name: 'New name' } })
    expect(user.name).toBe('New name')
    expect((await login(password)).token).toBeTruthy()
  })

  it('never stores or returns the password', async () => {
    const { rows } = await payload.db.pool.query('select * from users where id = $1', [id])
    expect(rows[0].hash).toBeTruthy()
    expect(JSON.stringify(rows)).not.toContain(password)
    const user = await payload.findByID({ collection: 'users', id })
    expect(JSON.stringify(user)).not.toContain(password)
    expect(user).not.toHaveProperty('hash')
  })

  it('shows nothing to visitors who are not logged in', async () => {
    await expect(payload.find({ collection: 'users', overrideAccess: false })).rejects.toThrow()
    await expect(
      payload.update({ collection: 'users', id, data: { name: 'Hacked' }, overrideAccess: false }),
    ).rejects.toThrow()
  })

  it('makes the first account an admin, and later ones reporters', async () => {
    expect((await payload.findByID({ collection: 'users', id })).role).toBe('admin')
    const second = await payload.create({
      collection: 'users',
      data: { name: 'Second', email: 'second@example.com', password, role: undefined as never },
    })
    expect(second.role).toBe('reporter')
  })

  it('protects the last admin', async () => {
    const update = (data: object) => payload.update({ collection: 'users', id, data })
    await expect(update({ role: 'editor' })).rejects.toThrow(/आख़िरी एडमिन/)
    await expect(update({ disabled: true })).rejects.toThrow(/आख़िरी एडमिन/)
    await expect(payload.delete({ collection: 'users', id })).rejects.toThrow(/आख़िरी एडमिन/)
  })

  it('locks the account after 5 wrong passwords, even for the right one', async () => {
    for (let i = 0; i < 5; i++) await expect(login('Wrong-Password-1')).rejects.toThrow()
    await expect(login(password)).rejects.toThrow(/locked/i)
  })
})
