import {
  APIError,
  type Access,
  type CollectionBeforeChangeHook,
  type CollectionBeforeDeleteHook,
  type CollectionConfig,
  type PayloadRequest,
} from 'payload'

import {
  allow,
  allowField,
  atLeast,
  hiddenBelow,
  ROLE_LABELS,
  roleOf,
  ROLES,
} from '../access/roles'
import { env } from '../env'
import { audit } from '../lib/audit'
import { isAllowed } from '../lib/server/limit'
import { NEW_PASSWORD_SUBJECT, newPasswordEmail } from '../lib/server/new-password-email'
import { passwordProblem } from '../lib/password'
import { secondStep } from '../lib/server/second-step'
import type { User } from '../payload-types'
import { askSecondStep, giveBackupCodes } from '../workflow/two-step-login'

const refuse = (message: string, status = 400) => new APIError(message, status, undefined, true)

const selfOrAdmin: Access = ({ req }) => {
  if (atLeast(req.user, 'admin')) return true
  return roleOf(req.user) ? { id: { equals: req.user!.id } } : false
}

const isActiveAdmin = (user: Partial<User> | undefined) => user?.role === 'admin' && !user.disabled

async function requireAnotherAdmin(id: number | string, req: PayloadRequest) {
  const { totalDocs } = await req.payload.count({
    collection: 'users',
    where: {
      and: [
        { id: { not_equals: id } },
        { role: { equals: 'admin' } },
        { disabled: { not_equals: true } },
      ],
    },
    req,
  })
  if (totalDocs === 0) throw refuse('यह आख़िरी एडमिन है। पहले किसी और को एडमिन बनाएँ।')
}

const guardUser: CollectionBeforeChangeHook<User> = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (operation === 'create') {
    // The very first account runs the newsroom.
    const { totalDocs } = await req.payload.count({ collection: 'users', req })
    if (totalDocs === 0) data.role = 'admin'
  } else if (isActiveAdmin(originalDoc) && !isActiveAdmin({ ...originalDoc, ...data })) {
    await requireAnotherAdmin(originalDoc!.id, req)
  }
  return data
}

const guardDelete: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const user = await req.payload.findByID({ collection: 'users', id, depth: 0, req })
  if (isActiveAdmin(user)) await requireAnotherAdmin(id, req)
  await audit(req, { action: 'delete', collection: 'users', id, title: user.name })
  await secondStep(req.payload).clear(Number(id), false)
}

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'यूज़र', plural: 'यूज़र' },
  admin: {
    useAsTitle: 'name',
    group: 'सेटिंग',
    defaultColumns: ['name', 'email', 'role', 'disabled'],
    hidden: hiddenBelow('admin'),
  },
  auth: {
    // The link leads to our own page, which also asks for the code of the authenticator app.
    forgotPassword: {
      generateEmailSubject: () => NEW_PASSWORD_SUBJECT,
      generateEmailHTML: (args) => newPasswordEmail(args?.token ?? ''),
    },
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    tokenExpiration: 8 * 60 * 60,
    cookies: { sameSite: 'Lax', secure: env.SITE_URL.startsWith('https://') },
  },
  access: {
    // Staff can see names of colleagues. Emails are closed below.
    read: allow('reporter'),
    create: allow('admin'),
    update: selfOrAdmin,
    delete: allow('admin'),
    unlock: allow('admin'),
    admin: ({ req }) => roleOf(req.user) !== null,
  },
  hooks: {
    beforeOperation: [
      // One visitor gets a limited number of tries, however many accounts they try.
      ({ args, operation, req }) => {
        const [most, minutes] = operation === 'forgotPassword' ? [5, 60] : [20, 15]
        // The second step is a request of its own. Without its own count, an office that shares one
        // connection would reach the limit after half as many logins as before.
        const hasCode = Boolean((args as { data?: { code?: unknown } }).data?.code)
        const isGuarded = ['login', 'forgotPassword', 'resetPassword'].includes(operation)
        if (
          isGuarded &&
          req.payloadAPI === 'REST' &&
          !isAllowed(hasCode ? `${operation}-code` : operation, req.headers, most, minutes)
        ) {
          throw refuse('बहुत ज़्यादा कोशिशें हुईं। थोड़ी देर बाद फिर कोशिश करें।', 429)
        }
        return args
      },
    ],
    beforeLogin: [
      ({ user }) => {
        if (user.disabled) throw refuse('यह अकाउंट बंद है। एडमिन से बात करें।', 403)
      },
      askSecondStep,
    ],
    afterLogin: [giveBackupCodes],
    beforeChange: [guardUser],
    beforeDelete: [guardDelete],
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        const changes: Record<string, unknown> = {}
        for (const field of ['role', 'disabled', 'email'] as const) {
          if (operation === 'create' || doc[field] !== previousDoc?.[field]) {
            // The log says that an email changed, not what it is.
            changes[field] = field === 'email' ? true : doc[field]
          }
        }
        if (Object.keys(changes).length) {
          await audit(req, {
            action: operation,
            collection: 'users',
            id: doc.id,
            title: doc.name,
            details: changes,
          })
        }
        return doc
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'नाम',
      required: true,
      maxLength: 120,
    },
    {
      name: 'email',
      type: 'email',
      label: 'ईमेल',
      required: true,
      unique: true,
      access: {
        read: ({ req, id, doc }) =>
          atLeast(req.user, 'admin') || (!!req.user && req.user.id === (id ?? doc?.id)),
        update: allowField('admin'),
      },
      // Payload already draws its own email box in the form, which needs the value of this field.
      admin: { components: { Field: false } },
    },
    {
      name: 'role',
      type: 'select',
      label: 'भूमिका',
      required: true,
      defaultValue: 'reporter',
      options: ROLES.map((value) => ({ value, label: ROLE_LABELS[value] })),
      access: { create: allowField('admin'), update: allowField('admin') },
      admin: {
        // Not shown on the "create the first user" page: the first account is always an admin.
        condition: (_data, _siblings, { user }) => Boolean(user),
        description:
          'रिपोर्टर: अपने ड्राफ़्ट। उप-संपादक: सभी ड्राफ़्ट और फ़ोटो। संपादक: छापना, हटाना, होमपेज। एडमिन: यूज़र और सेटिंग।',
      },
    },
    {
      name: 'disabled',
      type: 'checkbox',
      label: 'अकाउंट बंद करें',
      defaultValue: false,
      access: { create: allowField('admin'), update: allowField('admin') },
      admin: {
        condition: (_data, _siblings, { user }) => Boolean(user),
        description: 'जो व्यक्ति चला गया हो, उसका अकाउंट मिटाने की जगह बंद करें।',
      },
    },
    {
      name: 'secondStep',
      type: 'ui',
      admin: { components: { Field: '/components/admin/SecondStepPanel#SecondStepPanel' } },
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
