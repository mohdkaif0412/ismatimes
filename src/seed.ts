import config from '@payload-config'
import { createLocalReq, getPayload } from 'payload'

import { addRedirect } from './lib/redirects'
import { DESCRIPTIONS } from './seed-descriptions'
import { englishFields, pageBody, PAGE_SEEDS } from './seed-pages'

/**
 * The starting structure: sections, first districts, menu and homepage order.
 * Runs on every start, but only fills in what does not exist, and never overwrites your changes.
 */
const SECTIONS = [
  ['bihar', 'बिहार', 'Bihar', true],
  ['delhi-ncr', 'दिल्ली/NCR', 'Delhi/NCR', true],
  ['jammu-kashmir', 'जम्मू-कश्मीर', 'Jammu & Kashmir', true],
  ['india', 'देश', 'India', true],
  ['world', 'दुनिया', 'World', true],
  ['muslim-world', 'मुस्लिम वर्ल्ड', 'Muslim World', true],
  ['opinion', 'विचार', 'Opinion', true],
  ['video', 'वीडियो', 'Video', true],
  // These exist on the old site. Their pages stay, outside the main menu.
  ['articles', 'लेख', 'Articles', false],
  ['press-release', 'प्रेस विज्ञप्ति', 'Press Release', false],
  ['sports', 'खेल', 'Sports', false],
  ['tech', 'टेक', 'Tech', false],
] as const

const BIHAR_DISTRICTS = [
  ['aurangabad', 'औरंगाबाद', 'Aurangabad'],
  ['gaya', 'गया', 'Gaya'],
  ['patna', 'पटना', 'Patna'],
  ['arwal', 'अरवल', 'Arwal'],
] as const

const payload = await getPayload({ config })
const isEmpty = async (collection: 'sections' | 'districts' | 'authors') =>
  (await payload.count({ collection })).totalDocs === 0

if (await isEmpty('sections')) {
  for (const [index, [slug, name, nameEnglish]] of SECTIONS.entries()) {
    await payload.create({
      collection: 'sections',
      data: { slug, name, nameEnglish, description: DESCRIPTIONS[slug], order: (index + 1) * 10 },
    })
  }
  payload.logger.info('Created the sections')
}

const { docs: sections } = await payload.find({ collection: 'sections', pagination: false })
const idFor = (slug: string) => sections.find((section) => section.slug === slug)?.id

const bihar = idFor('bihar')
if (bihar && (await isEmpty('districts'))) {
  for (const [index, [slug, name, nameEnglish]] of BIHAR_DISTRICTS.entries()) {
    await payload.create({
      collection: 'districts',
      data: {
        slug,
        name,
        nameEnglish,
        section: bihar,
        description: DESCRIPTIONS[slug],
        order: (index + 1) * 10,
      },
    })
  }
  payload.logger.info('Created the first districts')
}

if (await isEmpty('authors')) {
  await payload.create({
    collection: 'authors',
    data: { slug: 'isma-times-desk', name: 'ISMA TIMES डेस्क', nameEnglish: 'ISMA TIMES Desk' },
  })
  payload.logger.info('Created the desk byline')
}

// The old site had one author page for everybody. It leads to the desk.
const oldAuthorPage = '/author/ismatimes/'
const { totalDocs: hasRedirect } = await payload.count({
  collection: 'redirects',
  where: { from: { equals: oldAuthorPage } },
})
if (!hasRedirect) {
  await addRedirect(await createLocalReq({}, payload), oldAuthorPage, '/author/isma-times-desk/')
  payload.logger.info('Created the redirect for the old author page')
}

const menu = await payload.findGlobal({ slug: 'menu', depth: 0 })
if (!menu.items?.length) {
  await payload.updateGlobal({
    slug: 'menu',
    data: {
      items: [
        { label: 'होम', path: '/', visible: true },
        // The website shows a link only when its section has three stories, so all can be on.
        ...SECTIONS.filter(([slug, , , inMenu]) => inMenu && idFor(slug)).map(([slug, label]) => ({
          label,
          section: idFor(slug),
          visible: true,
        })),
        { label: 'English', path: '/en/', visible: true },
      ],
    },
  })
  payload.logger.info('Created the menu')
}

/** Sections that stand next to each other share one row. The other parts keep them apart. */
function homeOrder() {
  const part = (slug: string) => {
    const section = idFor(slug)
    return section ? [{ kind: 'section' as const, section }] : []
  }
  return [
    { kind: 'latest' as const },
    ...part('bihar'),
    ...part('delhi-ncr'),
    ...part('jammu-kashmir'),
    { kind: 'ground_reports' as const },
    ...part('india'),
    { kind: 'opinion' as const },
    ...part('world'),
    ...part('muslim-world'),
    { kind: 'videos' as const },
    { kind: 'sponsored' as const },
    { kind: 'most_read' as const },
    { kind: 'sign_up' as const },
  ]
}

const homepage = await payload.findGlobal({ slug: 'homepage', depth: 0 })
// The order of the first design. Whoever has never changed it gets the new one.
const FIRST_ORDER =
  'latest section section section section section section ground_reports opinion videos sponsored most_read sign_up'
const isFirstOrder =
  homepage.blocks?.map(({ kind }) => kind).join(' ') === FIRST_ORDER &&
  !homepage.blocks.some(({ picks, hidden }) => hidden || picks?.length)
if (isFirstOrder) {
  await payload.updateGlobal({ slug: 'homepage', data: { blocks: homeOrder() } })
  payload.logger.info('Put the homepage in its new order')
}
if (!homepage.blocks?.length) {
  await payload.updateGlobal({ slug: 'homepage', data: { blocks: homeOrder() } })
  payload.logger.info('Created the homepage order')
}

const { docs: pages } = await payload.find({ collection: 'pages', draft: true, pagination: false })
for (const { slug, title, language, ready, text, description } of PAGE_SEEDS) {
  if (pages.some((page) => page.slug === slug)) continue
  await payload.create({
    collection: 'pages',
    draft: !ready,
    data: {
      slug,
      title,
      language,
      body: pageBody(text),
      seoDescription: description,
      ...englishFields(slug),
      _status: ready ? 'published' : 'draft',
    },
  })
  payload.logger.info(`Created the page /${slug}/${ready ? '' : ' as a draft'}`)
}
await payload.destroy()
process.exit(0)
