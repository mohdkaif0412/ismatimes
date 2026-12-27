import type { CollectionConfig } from 'payload'

import { env } from '../env'
import { passwordProblem } from '../lib/password'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'यूज़र', plural: 'यूज़र' },
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'email'] },
  auth: {
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    tokenExpiration: 8 * 60 * 60,
    cookies: { sameSite: 'Lax', secure: env.SITE_URL.startsWith('https://') },
  },
  // Until roles arrive in step 2, Payload's default applies: only logged-in users have access.
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'नाम',
      required: true,
      maxLength: 120,
    },
    {
      // Payload applies this rule to new accounts, password changes and password resets.
      // "virtual" keeps the password itself out of the database; only its hash is stored.
      name: 'password',
      type: 'text',
      hidden: true,
      virtual: true,
      validate: (value: unknown, { data, operation }: { data: unknown; operation?: string }) => {
        if ((value === undefined || value === null) && operation === 'update') return true
        return passwordProblem(value, (data as { email?: unknown })?.email) ?? true
      },
    },
  ],
}
