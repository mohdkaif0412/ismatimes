import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  GlobalAfterChangeHook,
} from 'payload'

/**
 * Makes the public pages show a change on the next visit. Step 7 makes this more exact.
 * Works only while the website handles a request. Scripts and the scheduler are covered by the
 * pages renewing themselves every minute.
 */
export function refreshSite() {
  try {
    // After the answer is sent, so the change is safely in the database first.
    after(() => revalidatePath('/', 'layout'))
  } catch {
    // Not inside a web request.
  }
}

export const refreshAfterChange: CollectionAfterChangeHook = ({ doc }) => {
  refreshSite()
  return doc
}
export const refreshAfterDelete: CollectionAfterDeleteHook = () => refreshSite()
export const refreshAfterGlobal: GlobalAfterChangeHook = ({ doc }) => {
  refreshSite()
  return doc
}
