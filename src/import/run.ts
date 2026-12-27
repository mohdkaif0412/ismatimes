import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { getPayload, type SanitizedConfig } from 'payload'

import { toCsv } from './csv'
import { finishRefresh } from '../site/refresh'
import { fillSearchList } from '../site/search-list'
import { importStories } from './importer'
import {
  readFileFromOldSite,
  readMedia,
  readNewestPosts,
  readPosts,
  readSavedPosts,
  readTags,
} from './source'
import { writeSuggestions } from './suggest'

const FOLDER = path.resolve('import-reports')

/** Twenty stories chosen to cover every kind of old story: see the README. */
const FIRST_20 = [
  8901, 8578, 8547, 7818, 7254, 6951, 5577, 4849, 4735, 2008, 4513, 1544, 1019, 956, 737, 483, 1308,
  224, 4017, 726,
]

const HELP = `
  --first-20        The first twenty stories, chosen to cover every kind
  --limit 50        The newest 50 stories
  --ids 8901,8578   Only these stories, by WordPress number
  --all             Every story
  --dry-run         Check everything, but save nothing
  --suggest         Write the lists of reporters, sections and tags for approval
  --from FOLDER     Read stories saved earlier instead of the live site
`

export async function script(config: SanitizedConfig) {
  const { values } = parseArgs({
    args: process.argv.slice(process.argv.indexOf('old-site') + 1),
    options: {
      'first-20': { type: 'boolean' },
      limit: { type: 'string' },
      ids: { type: 'string' },
      all: { type: 'boolean' },
      'dry-run': { type: 'boolean' },
      suggest: { type: 'boolean' },
      from: { type: 'string' },
    },
  })
  const numbers = (text: string) => {
    const list = text.split(',').map(Number)
    if (!list.every((n) => Number.isInteger(n) && n > 0)) throw new Error(`Not a number: ${text}`)
    return list
  }
  const limit = values.limit ? numbers(values.limit)[0] : undefined
  const ids = values['first-20'] ? FIRST_20 : values.ids ? numbers(values.ids) : undefined
  if (!limit && !ids && !values.all && !values.suggest) {
    console.log(HELP)
    process.exit(1)
  }

  let posts
  if (values.from) {
    const saved = await readSavedPosts(values.from)
    posts = ids ? saved.filter((post) => ids.includes(post.id)) : saved.slice(0, limit)
  } else posts = ids ? await readPosts(ids) : await readNewestPosts(limit)
  for (const id of ids ?? []) {
    if (!posts.some((post) => post.id === id))
      console.log(`Story ${id} was not found on the old site`)
  }

  await mkdir(FOLDER, { recursive: true })
  if (values.suggest) {
    await writeSuggestions(FOLDER, posts, await readTags(2))
    process.exit(0)
  }

  const payload = await getPayload({ config })
  let done = 0
  const lines = await importStories(
    payload,
    posts,
    { readMedia, readFile: readFileFromOldSite },
    {
      dryRun: values['dry-run'],
      onLine: (line) => {
        const notes = line.notes.length ? `\n      ${line.notes.join('\n      ')}` : ''
        console.log(
          `${String(++done).padStart(4)}/${posts.length} ${line.outcome.padEnd(11)} ${line.oldId} ${line.headline.slice(0, 60)}${notes}`,
        )
      },
    },
  )

  const report = path.join(FOLDER, values['dry-run'] ? 'dry-run.csv' : 'last-import.csv')
  await writeFile(
    report,
    toCsv(
      [
        'old_id',
        'result',
        'headline',
        'old_address',
        'new_address',
        'words_old',
        'words_new',
        'photos',
        'notes',
      ],
      lines.map((line) => [
        line.oldId, line.outcome, line.headline, line.oldAddress, line.newAddress,
        line.oldWords, line.newWords, line.photos, line.notes.join('; '),
      ]), // prettier-ignore
    ),
  )
  const count = (outcome: string) => lines.filter((line) => line.outcome === outcome).length
  console.log(
    `\n${values['dry-run'] ? 'DRY RUN, nothing was saved. ' : ''}New ${count('new')}, updated ${count('updated')}, ` +
      `unchanged ${count('unchanged')}, changed here ${count('edited_here')}, failed ${count('failed')}.\nReport: ${report}`,
  )
  if (!values['dry-run']) {
    await fillSearchList(payload)
    await finishRefresh()
  }
  await payload.destroy()
  process.exit(count('failed') ? 1 : 0)
}
