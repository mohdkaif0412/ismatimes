import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  GlobalAfterChangeHook,
} from 'payload'

import { audit } from './audit'

const titleOf = (doc: Record<string, unknown>, field: string) =>
  typeof doc[field] === 'string' ? doc[field] : null

export const auditChange =
  (collection: string, title: string): CollectionAfterChangeHook =>
  async ({ doc, operation, req }) => {
    await audit(req, { action: operation, collection, id: doc.id, title: titleOf(doc, title) })
    return doc
  }

export const auditDelete =
  (collection: string, title: string): CollectionAfterDeleteHook =>
  async ({ doc, req }) => {
    await audit(req, { action: 'delete', collection, id: doc.id, title: titleOf(doc, title) })
  }

export const auditGlobal: GlobalAfterChangeHook = async ({ doc, global, req }) => {
  await audit(req, { action: 'update', collection: `global:${global.slug}` })
  return doc
}
