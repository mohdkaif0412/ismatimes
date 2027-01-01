import {
  APIError,
  Forbidden,
  ValidationError,
  type CollectionAfterChangeHook,
  type CollectionAfterOperationHook,
  type CollectionBeforeChangeHook,
  type CollectionBeforeDeleteHook,
  type CollectionBeforeOperationHook,
  type Payload,
  type PayloadRequest,
  type Where,
} from 'payload'

import { atLeast } from '../access/roles'
import { adminLanguage, say, sayRefusal } from '../admin/words'
import { audit } from '../lib/audit'
import { articlePath } from '../lib/paths'
import { firstVideo } from '../lib/embeds'
import { addRedirect } from '../lib/redirects'
import { idOf, idsOf } from '../lib/relation'
import { announce } from '../lib/server/indexnow'
import { cleanSlug, slugFromHeadline, slugProblem } from '../lib/slug'
import type { Article } from '../payload-types'
import { refreshSite, storyChange } from '../site/refresh'
import { updateSearch } from '../site/search-index'
import { lastChange, liveUpdates } from '../site/story'
import { fingerprint } from './fingerprint'
import {
  isPermitted,
  originProblems,
  TRANSLATION,
  type Original,
  type Problem,
} from '../incoming/changes'
import {
  actionProblem,
  canEditStory,
  isSensitive,
  needsPhoto,
  stageOf,
  TEXT_MISSING,
  type Action,
} from './rules'

/** Set only by our own server code. Nothing in a web request can fill this in. */
export type ArticleContext = {
  articleAction?: Action
  articleNote?: string
  articlePublishAt?: string
  /** The scheduler works without a logged-in person. */
  articleScheduler?: 'publish' | 'failed'
  /** An old story from WordPress keeps its date, and may lack things we ask for today. */
  articleImport?: { firstPublishedAt: string }
  /** Which source a new draft came from, and exactly what it sent. */
  articleOrigin?: { origin: string; original: Original }
  /** Old drafts from PIB or a free source that nobody used. There are many, so the activity list leaves them out. */
  articleTidy?: boolean
  isDraftSave?: boolean
  isRestoringVersion?: boolean
  /** One entry for each story: the "Publish" button above the list saves many at the same moment. */
  articleSaves?: Map<number, ArticleSave>
}
type LiveBefore = {
  slug: string
  language: 'hi' | 'en'
  isLive: boolean
  change: string | null
} | null
type ArticleSave = {
  events: { action: string; details?: Record<string, unknown> }[]
  liveBefore: LiveBefore
}
/** A story that is being made has no number yet. Only one can be made at a time. */
const NEW_STORY = 0

/** Only the server fills these in. Whatever a browser sends for them is ignored. */
const SERVER_FIELDS = [
  'workflow',
  'workflowNote',
  'publishAt',
  'scheduledBy',
  'createdBy',
  'lastEditedBy',
  'approvedBy',
  'approvedAt',
  'approvedFingerprint',
  'firstPublishedAt',
  'meaningfullyUpdatedAt',
  'origin',
  'original',
] as const satisfies readonly (keyof Article)[]

const fail = (errors: Problem[]) => new ValidationError({ collection: 'articles', errors })

/** Says which story and what is missing. Above the list, this message is all that people see. */
function refuse(problems: Problem[], story: Partial<Article>, req: PayloadRequest) {
  const language = adminLanguage(req.i18n?.language)
  const error = fail(problems)
  const reasons = problems.map(({ message }) => say(message, language)).join(' ')
  error.message = [story.headline?.trim(), reasons].filter(Boolean).join(': ')
  return error
}

/** Remembers how the save was asked for, because later steps cannot see it. */
export const rememberSaveType: CollectionBeforeOperationHook = ({ args, operation, context }) => {
  if (operation === 'create' || operation === 'update' || operation === 'restoreVersion') {
    context.isDraftSave = (args as { draft?: boolean }).draft === true
    if (operation !== 'restoreVersion') context.isRestoringVersion = false
    context.articleSaves = new Map()
  }
}

/**
 * Payload marks a story while somebody writes in it, warns everybody else who opens it, and refuses
 * their saves. But each save takes the mark away, also the automatic one every two seconds, so the
 * warning almost never came. After an automatic save the same person is still writing.
 */
export const stillWriting: CollectionAfterOperationHook<'articles'> = async ({
  args,
  operation,
  req,
  result,
}) => {
  const { autosave, id } = args as { autosave?: boolean; id?: number }
  if (operation !== 'updateByID' || !autosave || !id || !req.user) return result
  await req.payload.create({
    collection: 'payload-locked-documents',
    data: {
      document: { relationTo: 'articles', value: Number(id) },
      user: { relationTo: 'users', value: req.user.id },
    },
    depth: 0,
    req,
  })
  return result
}

/** After saving many at once, every refusal starts with the headline of its story. */
export const nameRefused: CollectionAfterOperationHook<'articles'> = async ({
  operation,
  req,
  result,
}) => {
  if (operation !== 'update' || !('errors' in result) || !result.errors.length) return result
  const { docs } = await req.payload.find({
    collection: 'articles',
    draft: true,
    where: { id: { in: result.errors.map(({ id }) => id) } },
    select: { headline: true },
    depth: 0,
    pagination: false,
    overrideAccess: false,
    req,
  })
  const errors = result.errors.map((error) => {
    const headline = docs.find(({ id }) => id === error.id)?.headline?.trim()
    const message = sayRefusal(error.message, adminLanguage(req.i18n?.language))
    const isNamed = !headline || message.startsWith(`${headline}: `)
    return { ...error, message: isNamed ? message : `${headline}: ${message}` }
  })
  return { ...result, errors }
}

/** Everything that must be right before a story can be published or scheduled. */
/** An English story of Mongabay may not come back as the Hindi version of itself. */
async function translationProblem(
  story: Partial<Article>,
  payload: Payload,
  req: PayloadRequest,
): Promise<Problem[]> {
  const id = idOf(story.translation)
  if (!id) return []
  const other = await payload.findByID({
    collection: 'articles',
    id,
    draft: true,
    depth: 0,
    disableErrors: true,
    req,
  })
  // Two stories that Mongabay itself wrote in both languages may belong together.
  const theirs = [story, other].filter((one) => String(one?.origin).startsWith('mongabay'))
  return other && theirs.length === 1 && !isPermitted(theirs[0]!)
    ? [{ path: 'translation', message: TRANSLATION }]
    : []
}

export async function publishProblems(
  story: Partial<Article>,
  payload: Payload,
  req: PayloadRequest,
): Promise<Problem[]> {
  const problems: Problem[] = []
  const need = (ok: unknown, path: string, message: string) => {
    if (!ok) problems.push({ path, message })
  }
  need(story.headline?.trim(), 'headline', 'हेडलाइन लिखें।')
  need(story.summary?.trim(), 'summary', 'सारांश लिखें।')
  need(
    !JSON.stringify(story.body ?? '').includes(TEXT_MISSING),
    'body',
    'पूरी खबर अभी नहीं आई है। खबर लिखें और [TEXT MISSING] वाली लाइन हटाएँ।',
  )
  need(story.label, 'label', 'खबर का प्रकार चुनें।')
  need(idsOf(story.authors).length, 'authors', 'कम से कम एक लेखक चुनें।')
  need(idOf(story.section), 'section', 'सेक्शन चुनें।')

  problems.push(...originProblems(story))
  problems.push(...(await translationProblem(story, payload, req)))

  const imageId = idOf(story.leadImage)
  need(imageId || !needsPhoto(story), 'leadImage', 'मुख्य फ़ोटो लगाएँ।')
  if (imageId) {
    const image = await payload.findByID({
      collection: 'media',
      id: imageId,
      depth: 0,
      disableErrors: true,
      req,
    })
    need(image?.alt?.trim(), 'leadImage', 'मुख्य फ़ोटो में विवरण (alt text) लिखें।')
    need(image?.credit?.trim(), 'leadImage', 'मुख्य फ़ोटो में क्रेडिट लिखें।')
  }

  const districtId = idOf(story.district)
  if (districtId) {
    const district = await payload.findByID({
      collection: 'districts',
      id: districtId,
      depth: 0,
      disableErrors: true,
      req,
    })
    need(
      district && idOf(district.section) === idOf(story.section),
      'district',
      'यह ज़िला चुने गए सेक्शन का नहीं है।',
    )
  }

  if (isSensitive(story)) {
    const list = story.sensitiveChecklist
    need(list?.namedSource, 'sensitiveChecklist.namedSource', 'संवेदनशील खबर: नामित स्रोत ज़रूरी है।')
    need(
      list?.accusedResponse,
      'sensitiveChecklist.accusedResponse',
      'संवेदनशील खबर: आरोपी या संबंधित पक्ष का जवाब ज़रूरी है।',
    )
    need(
      list?.identityProtected,
      'sensitiveChecklist.identityProtected',
      'संवेदनशील खबर: पीड़ित या नाबालिग की पहचान सुरक्षित होने की पुष्टि करें।',
    )
    need(
      idOf(story.approvedBy) && story.approvedFingerprint === fingerprint(story),
      'sensitiveKinds',
      'संवेदनशील खबर: दूसरे व्यक्ति की मंज़ूरी बाकी है, या मंज़ूरी के बाद खबर बदली गई है।',
    )
  }
  return problems
}

/** Is this address free? Counts drafts, live stories and old addresses that redirect elsewhere. */
async function slugIsTaken(slug: string, id: number | undefined, req: PayloadRequest) {
  const where: Where = { slug: { equals: slug } }
  if (id !== undefined) where.id = { not_equals: id }
  const base = {
    collection: 'articles',
    where,
    limit: 1,
    depth: 0,
    pagination: false,
    req,
  } as const
  const live = await req.payload.find(base)
  const drafts = await req.payload.find({ ...base, draft: true })
  if (live.docs.length || drafts.docs.length) return true

  const { docs: redirects } = await req.payload.find({
    collection: 'redirects',
    where: { from: { in: [`/${slug}/`, `/en/${slug}/`] } },
    limit: 2,
    depth: 0,
    pagination: false,
    req,
  })
  // A story may take back its own old address.
  return redirects.some((redirect) => id === undefined || idOf(redirect.article) !== id)
}

async function settleSlug(
  story: Partial<Article>,
  before: Article | undefined,
  mustHave: boolean,
  req: PayloadRequest,
): Promise<string | null> {
  const typed = cleanSlug(story.slug ?? '')
  if (typed) {
    if (typed === before?.slug) return typed
    const problem = slugProblem(typed)
    if (problem) throw fail([{ path: 'slug', message: problem }])
    if (await slugIsTaken(typed, before?.id, req)) {
      throw fail([{ path: 'slug', message: 'यह पता किसी दूसरी खबर का है। कोई और पता लिखें।' }])
    }
    return typed
  }
  if (!mustHave) return null

  const base = slugFromHeadline(story.headline ?? '') || `story-${before?.id ?? Date.now()}`
  for (let number = 1; number < 200; number++) {
    const candidate = number === 1 ? base : `${base}-${number}`
    if (!slugProblem(candidate) && !(await slugIsTaken(candidate, before?.id, req))) {
      return candidate
    }
  }
  throw fail([{ path: 'slug', message: 'पता नहीं बन पाया। खुद एक पता लिखें।' }])
}

/** The public profile linked to this login, if there is one. */
async function ownByline(user: number, req: PayloadRequest) {
  const { docs } = await req.payload.find({
    collection: 'authors',
    where: { user: { equals: user } },
    limit: 1,
    depth: 0,
    pagination: false,
    req,
  })
  return docs.map(({ id }) => id)
}

type Note = NonNullable<Article['correctionNotes']>[number]

/** Readers must be able to trust the correction record, so notes can be added but not changed. */
function settleNotes(story: Partial<Article>, before: Article | undefined, req: PayloadRequest) {
  const old = before?.correctionNotes ?? []
  const notes = story.correctionNotes ?? []
  if (before?.firstPublishedAt) {
    for (const note of old) {
      const now = notes.find((item) => item.id === note.id)
      // A note still being typed in a draft can change until it is published.
      if (note.published && now?.text !== note.text) {
        throw fail([
          { path: 'correctionNotes', message: 'छप चुके सुधार नोट को बदला या हटाया नहीं जा सकता।' },
        ])
      }
    }
  }
  return notes.map((note): Note => {
    const previous = old.find((item) => item.id === note.id)
    return {
      ...note,
      published: previous?.published ?? false,
      date: previous?.date ?? new Date().toISOString(),
      by: idOf(previous?.by) ?? idOf(req.user),
    }
  })
}

export const guardArticle: CollectionBeforeChangeHook<Article> = async ({
  data,
  originalDoc,
  operation,
  req,
}) => {
  const context = req.context as ArticleContext
  // Taken now: the database calls below may replace the object around it, but not the list itself.
  const saves = (context.articleSaves ??= new Map())
  const { payload, user } = req
  const before = operation === 'update' ? (originalDoc as Article) : undefined
  const now = new Date().toISOString()
  const events: ArticleSave['events'] = []
  const action = context.articleAction
  const byScheduler = context.articleScheduler
  const trustedServerCode = !user
  const imported = trustedServerCode ? context.articleImport : undefined

  // Server fields always start from what is stored, never from what was sent.
  for (const field of SERVER_FIELDS) {
    ;(data as Record<string, unknown>)[field] = before?.[field] ?? null
  }
  data.workflow = stageOf(before)
  if (!before) {
    if (trustedServerCode && context.articleOrigin) Object.assign(data, context.articleOrigin)
    data.createdBy = idOf(user)
    if (user && !idsOf(data.authors).length) data.authors = await ownByline(user.id, req)
  }

  if (before && context.isRestoringVersion) {
    data.slug = before.slug
    data.correctionNotes = before.correctionNotes
    events.push({ action: 'version_restored' })
  }

  // 1. May this person change this story at all?
  if (action) {
    const problem = actionProblem(action, user, before ?? {})
    if (problem) throw new APIError(problem, 403, undefined, true)
  } else if (before && !trustedServerCode && !canEditStory(user, before)) {
    throw new Forbidden(req.t)
  }

  const story: Partial<Article> = { ...before, ...data }
  const isPublishing = story._status === 'published'
  const stage = stageOf(before)

  if (isPublishing && !trustedServerCode && !atLeast(user, 'editor')) {
    throw new APIError('खबर प्रकाशित करने की अनुमति सिर्फ़ संपादक को है।', 403, undefined, true)
  }

  // 2. Which version do readers see right now?
  const live = before?.firstPublishedAt
    ? await payload.findByID({
        collection: 'articles',
        id: before.id,
        draft: false,
        depth: 0,
        disableErrors: true,
        req,
      })
    : null
  const isLive = live?._status === 'published'
  if (isLive && !isPublishing && !context.isDraftSave && action !== 'remove') {
    throw new APIError(
      'छपी हुई खबर को हटाने के लिए "वेबसाइट से हटाएँ" बटन दबाएँ और कारण लिखें।',
      400,
      undefined,
      true,
    )
  }

  // 3. Text and address
  data.correctionNotes = settleNotes(story, before, req)
  story.correctionNotes = data.correctionNotes
  const needsSlug = isPublishing || action === 'submit' || action === 'schedule'
  data.slug = await settleSlug(story, before, needsSlug, req)
  story.slug = data.slug

  if (!before || fingerprint(story) !== fingerprint(before)) {
    data.lastEditedBy = idOf(user) ?? idOf(before?.lastEditedBy)
  }
  if (story.approvedFingerprint && story.approvedFingerprint !== fingerprint(story)) {
    // The approval was for the old text, so it ends here and everyone can see that.
    const none = { approvedBy: null, approvedAt: null, approvedFingerprint: null }
    Object.assign(data, none)
    Object.assign(story, none)
    events.push({ action: 'approval_ended' })
  }
  if (before && isSensitive(before) && !isSensitive(story)) {
    events.push({ action: 'sensitive_flag_cleared' })
  }

  // 4. The step in the workflow
  const note = context.articleNote?.trim() || null
  switch (action) {
    case 'submit':
      if (!story.headline?.trim()) throw fail([{ path: 'headline', message: 'हेडलाइन लिखें।' }])
      data.workflow = 'in_review'
      data.workflowNote = note
      break
    case 'send_back':
      data.workflow = 'draft'
      data.workflowNote = note
      data.publishAt = null
      data.scheduledBy = null
      break
    case 'approve':
      data.approvedBy = idOf(user)
      data.approvedAt = now
      data.approvedFingerprint = fingerprint(story)
      break
    case 'schedule': {
      const time = Date.parse(context.articlePublishAt ?? '')
      if (!(time > Date.now())) {
        throw fail([{ path: 'publishAt', message: 'आगे का समय चुनें।' }])
      }
      const problems = await publishProblems(story, payload, req)
      if (problems.length) throw refuse(problems, story, req)
      data.workflow = 'scheduled'
      data.publishAt = new Date(time).toISOString()
      data.scheduledBy = idOf(user)
      data.workflowNote = note
      break
    }
    case 'remove':
      if (!note) throw new APIError('हटाने का कारण लिखें।', 400, undefined, true)
      data.workflow = 'removed'
      data.workflowNote = note
      break
    case 'reinstate':
      data.workflow = 'draft'
      data.workflowNote = note
      // The old approval was for the old situation.
      data.approvedBy = null
      data.approvedAt = null
      data.approvedFingerprint = null
      break
  }
  if (action) {
    events.push({
      action,
      details: { ...(note && { note }), ...(data.publishAt && { publishAt: data.publishAt }) },
    })
  }
  if (byScheduler === 'failed') {
    data.workflow = 'in_review'
    data.workflowNote = note
    data.publishAt = null
    data.scheduledBy = null
    events.push({ action: 'schedule_failed', details: { note } })
  }

  // 5. Publishing
  if (isPublishing) {
    if (stage === 'removed') {
      throw new APIError('हटाई गई खबर को पहले दोबारा ड्राफ़्ट बनाएँ।', 400, undefined, true)
    }
    const problems = imported ? [] : await publishProblems(story, payload, req)
    if (problems.length) throw refuse(problems, story, req)

    const newNotes = data.correctionNotes.filter((item: Note) => !item.published)
    data.correctionNotes = data.correctionNotes.map((item: Note) => ({ ...item, published: true }))
    const hasNotes = data.correctionNotes.length > 0
    data.workflow = hasNotes ? 'corrected' : 'published'
    data.workflowNote = null
    data.publishAt = null
    data.scheduledBy = null
    if (imported) {
      data.firstPublishedAt = imported.firstPublishedAt
    } else if (!before?.firstPublishedAt) {
      data.firstPublishedAt = now
    } else if (newNotes.length || story.majorUpdate) {
      data.meaningfullyUpdatedAt = now
    }
    data.majorUpdate = false
    events.push({
      action: imported
        ? 'import'
        : !isLive
          ? 'publish'
          : newNotes.length
            ? 'correct'
            : 'update_live',
      details: {
        ...(byScheduler && { byScheduler: true, scheduledBy: idOf(before?.scheduledBy) }),
        ...(newNotes.length && { notes: newNotes.map((item: Note) => item.text) }),
      },
    })
  }

  const video = firstVideo(story.body)
  data.videoId = video?.id ?? null
  data.videoUpright = video?.upright ?? false

  saves.set(before?.id ?? NEW_STORY, {
    events,
    // A removed story that returns with a new address still needs a redirect from the old one.
    liveBefore: live?.slug
      ? {
          slug: live.slug,
          language: live.language,
          isLive,
          change: isLive ? lastChange(live, liveUpdates(live)) : null,
        }
      : null,
  })
  return data
}

export const afterArticleChange: CollectionAfterChangeHook<Article> = async ({
  doc,
  operation,
  req,
}) => {
  const context = req.context as ArticleContext
  const key = operation === 'create' ? NEW_STORY : doc.id
  const { events, liveBefore: before } = context.articleSaves?.get(key) ?? {
    events: [],
    liveBefore: null,
  }
  context.articleSaves?.delete(key)

  for (const event of events) {
    await audit(req, {
      ...event,
      collection: 'articles',
      id: doc.id,
      title: doc.headline,
    })
  }
  if (doc._status === 'published' && doc.slug) {
    const to = articlePath({ slug: doc.slug, language: doc.language })
    await addRedirect(req, before ? articlePath(before) : null, to, doc.id)
  }
  // A draft that readers cannot see changes nothing on the website.
  if (doc._status === 'published' || doc.workflow === 'removed') {
    await updateSearch(req.payload, doc.id, req)
    const moved = before && (before.slug !== doc.slug || before.language !== doc.language)
    const isNew = doc._status === 'published' && doc.slug && !moved
    refreshSite(isNew ? storyChange({ slug: doc.slug!, language: doc.language }) : 'all')
  }
  if (!context.articleImport) announce(newsForSearch(doc, before))
  return doc
}

/** Addresses that search engines should look at again. Small spelling changes are not worth a visit. */
function newsForSearch(doc: Article, before: LiveBefore): string[] {
  const old = before && articlePath(before)
  if (doc.workflow === 'removed') return old ? [old] : []
  if (doc._status !== 'published' || !doc.slug) return []
  const now = articlePath({ slug: doc.slug, language: doc.language })
  if (old !== now) return old ? [old, now] : [now]
  return before?.isLive && before.change === lastChange(doc, liveUpdates(doc)) ? [] : [now]
}

/** A published story is removed, never erased, so there is always a record. */
export const protectPublished: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const story = await req.payload.findByID({
    collection: 'articles',
    id,
    draft: true,
    depth: 0,
    req,
  })
  if (story.firstPublishedAt) {
    throw new APIError(
      'जो खबर कभी छप चुकी है, उसे मिटाया नहीं जा सकता। "वेबसाइट से हटाएँ" का इस्तेमाल करें।',
      400,
      undefined,
      true,
    )
  }
  if ((req.context as ArticleContext).articleTidy) return
  await audit(req, { action: 'delete', collection: 'articles', id, title: story.headline })
}
