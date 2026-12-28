import type { CollectionConfig } from 'payload'

import { nobody } from '../access/roles'

/**
 * The second step of each account. Only src/lib/server/second-step.ts reads and writes it; nobody
 * can see it through the panel or the API. It is not part of "users", so no form can ever show it.
 */
export const SecondSteps: CollectionConfig = {
  slug: 'second-steps',
  labels: { singular: 'दूसरा कदम', plural: 'दूसरा कदम' },
  admin: { hidden: true },
  access: { create: nobody, read: nobody, update: nobody, delete: nobody },
  fields: [
    // A plain number, not a relationship: the login has the row of the user locked at that moment,
    // and a real link between the tables would wait for it forever.
    { name: 'userId', type: 'number', unique: true, required: true },
    { name: 'secret', type: 'text', hidden: true },
    { name: 'pending', type: 'text', hidden: true },
    { name: 'backupCodes', type: 'json', hidden: true },
    { name: 'lastCounter', type: 'number', hidden: true },
    { name: 'wrong', type: 'number', hidden: true },
    { name: 'lockedUntil', type: 'date', hidden: true },
    { name: 'enabledAt', type: 'date', hidden: true },
  ],
}
