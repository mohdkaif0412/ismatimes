import { APIError, type CollectionSlug, type Endpoint } from 'payload'

import { atLeast } from '../access/roles'

const cell = (value: unknown) => {
  const text = String(value ?? '')
  // A cell that starts like a formula could run in Excel, so it is marked as plain text.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

/** Downloads a whole list for Excel, for the admin only. Used when a reader asks for their data. */
export const exportEndpoint = (collection: CollectionSlug, columns: string[]): Endpoint => ({
  path: '/export',
  method: 'get',
  handler: async (req) => {
    if (!atLeast(req.user, 'admin')) throw new APIError('आपको यह काम करने की अनुमति नहीं है।', 403)
    const { docs } = await req.payload.find({
      collection,
      req,
      overrideAccess: false,
      pagination: false,
      depth: 0,
      sort: '-createdAt',
    })
    const rows = (docs as unknown as Record<string, unknown>[]).map((doc) =>
      columns.map((column) => cell(doc[column])).join(','),
    )
    const day = new Date().toISOString().slice(0, 10)
    // The first sign tells Excel that the text is Unicode, so Hindi stays readable.
    return new Response(`\uFEFF${[columns.join(','), ...rows].join('\r\n')}\r\n`, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${collection}-${day}.csv"`,
        'Cache-Control': 'private, no-store',
      },
    })
  },
})
