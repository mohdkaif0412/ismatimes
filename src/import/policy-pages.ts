import config from '@payload-config'
import { createHash } from 'node:crypto'
import { getPayload, type Payload } from 'payload'

import { POLICY_TEXTS } from '../policy-texts'
import { plainLines } from '../lib/missing-facts'
import { englishFields, pageBody } from '../seed-pages'

type Node = {
  type?: string
  tag?: string
  text?: string
  format?: unknown
  fields?: { url?: string; linkType?: string }
  children?: Node[]
}

/**
 * Everything an editor could have changed: title, description, words, bold, headings, lists, links.
 * Leaves out what the panel adds by itself when somebody only opens and saves a page.
 */
export function pageShape(title: string, body: unknown, description: string | null | undefined) {
  const shape = (node: Node): unknown => [
    node.type,
    node.tag ?? '',
    node.type === 'text' ? [node.text, node.format || 0] : '',
    node.fields?.url ?? '',
    (node.children ?? []).map(shape),
  ]
  const { root } = body as { root: Node }
  return JSON.stringify([title, description || '', shape(root)])
}
export const pageSeal = (...parts: Parameters<typeof pageShape>) =>
  createHash('sha256')
    .update(pageShape(...parts))
    .digest('hex')

/** The first, short drafts of these pages, as fingerprints. Only an exact match may be replaced. */
export const FIRST_DRAFTS: Record<string, string> = {
  'editorial-policy': 'b90cf881ce43832bbcbeb871fd3dadaa808513931067ac16447a6afa7e9747fe',
  corrections: '33ea063d850ca298d8bfe2dc1873442411eb9d04ed95124373d7c65d3e55db6e',
  'fact-check-policy': 'b797e13dd7090e92e743001b12ea7ce486a703ddaa5ba7a86c142fc83cddf86d',
  ownership: '897a4260a219dde52b0aac6bb8b1a583337175bee5e5c728b082479821aa8bfc',
  'privacy-policy': '11f2960adf0cf1bb9468ae1d2cd04f278fbfee2d9c76e9ec40e6ade90a2833d7',
  terms: '224020cd709cd64c64b2bae2c8f502c3b22b1b9b2231754800a6a9a06cb95de9',
}

export type Outcome = 'replace' | 'english' | 'ready' | 'edited' | 'published' | 'missing'

/** Replaces the untouched first drafts. Saves only with "go", and always as a draft. */
export async function updatePolicyPages(payload: Payload, go: boolean) {
  const results: { slug: string; outcome: Outcome }[] = []
  for (const { slug, title, description, text } of POLICY_TEXTS) {
    const add = (outcome: Outcome) => results.push({ slug, outcome })
    const find = {
      collection: 'pages',
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 0,
    } as const
    const {
      docs: [page],
    } = await payload.find({ ...find, draft: true })
    if (!page) {
      add('missing')
      continue
    }
    const { totalDocs: published } = await payload.countVersions({
      collection: 'pages',
      where: {
        and: [{ parent: { equals: page.id } }, { 'version._status': { equals: 'published' } }],
      },
    })
    const { docs: live } = await payload.find(find)
    if (published || page._status === 'published' || live[0]?._status === 'published') {
      add('published')
      continue
    }
    const body = pageBody(text)
    const now = pageSeal(page.title, page.body, page.seoDescription)
    if (now === pageSeal(title, body, description)) {
      // Our own Hindi text: the translation belongs to it. English that somebody wrote stays.
      const isEmpty =
        !page.titleEnglish &&
        !page.seoDescriptionEnglish &&
        !plainLines(page.bodyEnglish).some((line) => line.trim())
      add(isEmpty ? 'english' : 'ready')
      if (isEmpty && go) {
        await payload.update({
          collection: 'pages',
          id: page.id,
          draft: true,
          data: { ...englishFields(slug), _status: 'draft' },
        })
      }
    } else if (now !== FIRST_DRAFTS[slug]) add('edited')
    else {
      add('replace')
      if (go) {
        await payload.update({
          collection: 'pages',
          id: page.id,
          draft: true,
          data: {
            title,
            body,
            seoDescription: description,
            ...englishFields(slug),
            _status: 'draft',
          },
        })
      }
    }
  }
  return results
}

const WORDS: Record<Outcome, (go: boolean) => string> = {
  replace: (go) => (go ? 'new text saved as a draft' : 'would get the new text'),
  english: (go) => (go ? 'English text added to the draft' : 'would get the English text'),
  ready: () => 'has the new text already',
  edited: () => 'LEFT ALONE: somebody has changed it',
  published: () => 'LEFT ALONE: it is or was published',
  missing: () => 'does not exist yet: start the website once, it is then created with the new text',
}

/** corepack pnpm policy-pages shows what would happen. With --go it is saved. */
export async function script() {
  const go = process.argv.includes('--go')
  const payload = await getPayload({ config })
  for (const { slug, outcome } of await updatePolicyPages(payload, go)) {
    console.log(`/${slug}/: ${WORDS[outcome](go)}`)
  }
  if (!go) console.log('Nothing was saved. Add --go to save.')
  await payload.destroy()
  process.exit(0)
}
