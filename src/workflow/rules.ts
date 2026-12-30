import { atLeast, type Role } from '../access/roles'
import { idOf } from '../lib/relation'

/**
 * The newsroom rules, with no database access, so the server and the admin screen share them.
 * The server always has the final word.
 */
export const STAGES = [
  'draft',
  'in_review',
  'scheduled',
  'published',
  'corrected',
  'removed',
] as const
export type Stage = (typeof STAGES)[number]

export const STAGE_LABELS: Record<Stage, string> = {
  draft: 'ड्राफ़्ट',
  in_review: 'समीक्षा में',
  scheduled: 'तय समय पर छपेगी',
  published: 'प्रकाशित',
  corrected: 'सुधार के साथ प्रकाशित',
  removed: 'हटाई गई',
}

export const ACTIONS = [
  'submit',
  'send_back',
  'approve',
  'schedule',
  'remove',
  'reinstate',
] as const
export type Action = (typeof ACTIONS)[number]

type ActionRule = { label: string; from: readonly Stage[]; role: Role; ownDraft?: true }

export const ACTION_RULES: Record<Action, ActionRule> = {
  submit: { label: 'समीक्षा के लिए भेजें', from: ['draft'], role: 'sub_editor', ownDraft: true },
  send_back: { label: 'ड्राफ़्ट में वापस भेजें', from: ['in_review', 'scheduled'], role: 'sub_editor' },
  approve: {
    label: 'संवेदनशील खबर को मंज़ूरी दें',
    from: ['draft', 'in_review', 'scheduled', 'published', 'corrected'],
    role: 'editor',
  },
  schedule: {
    label: 'समय तय करें',
    from: ['draft', 'in_review', 'scheduled'],
    role: 'editor',
  },
  remove: { label: 'वेबसाइट से हटाएँ', from: ['published', 'corrected'], role: 'editor' },
  reinstate: { label: 'दोबारा ड्राफ़्ट बनाएँ', from: ['removed'], role: 'editor' },
}

export type Person = { id: number | string; role?: unknown; disabled?: unknown }
export type StoryState = {
  workflow?: unknown
  createdBy?: unknown
  lastEditedBy?: unknown
  sensitiveKinds?: unknown
}

export function stageOf(story: StoryState | null | undefined): Stage {
  return STAGES.find((stage) => stage === story?.workflow) ?? 'draft'
}

const isSame = (person: Person, value: unknown) => idOf(value) === person.id

/** Reporters: own drafts. Sub-editors: everything not yet scheduled or live. Editors: everything. */
export function canEditStory(person: Person | null | undefined, story: StoryState): boolean {
  if (!person) return false
  const stage = stageOf(story)
  if (stage === 'removed') return false
  if (atLeast(person, 'editor')) return true
  if (atLeast(person, 'sub_editor')) return stage === 'draft' || stage === 'in_review'
  return atLeast(person, 'reporter') && stage === 'draft' && isSame(person, story.createdBy)
}

export const isSensitive = (story: StoryState) =>
  Array.isArray(story.sensitiveKinds) && story.sensitiveKinds.length > 0

/**
 * A release of the government. Its words are official, so our rules for our own writing do not
 * apply: it may have a long headline, tables without a title, and no photo.
 */
export function isPibRelease(story: { label?: unknown; sources?: unknown } | undefined): boolean {
  if (story?.label !== 'press_release' || !Array.isArray(story.sources)) return false
  return story.sources.some(
    (source: { url?: unknown } | null) =>
      typeof source?.url === 'string' && /^https?:\/\/(www\.)?pib\.gov\.in\//i.test(source.url),
  )
}

/** Stands in a draft of UN News whose page could not be read. Nothing with it can be published. */
export const TEXT_MISSING = '[TEXT MISSING]'

/** A story that UN News wrote. */
const isUnNews = (story: { label?: unknown; sources?: unknown } | undefined) =>
  story?.label === 'news' &&
  Array.isArray(story.sources) &&
  story.sources.some(
    (source: { name?: unknown; url?: unknown } | null) =>
      typeof source?.name === 'string' &&
      /^UN News(,|$)/.test(source.name) &&
      typeof source.url === 'string' &&
      source.url.startsWith('https://news.un.org/'),
  )

/** The words of others stay as they are, so nobody has to add a title to a table in them. */
export const isFromAgency = (story: { label?: unknown; sources?: unknown } | undefined) =>
  isPibRelease(story) || isUnNews(story)

/** The website shows a story without a photo as text. Only PIB may, never UN News. */
export const needsPhoto = (story: { label?: unknown; sources?: unknown }) => !isPibRelease(story)

/** Why this person cannot take this step now, or null if they can. */
export function actionProblem(
  action: Action,
  person: Person | null | undefined,
  story: StoryState,
): string | null {
  const rule = ACTION_RULES[action]
  const stage = stageOf(story)
  if (!person) return 'पहले लॉगिन करें।'
  const isOwnDraft = rule.ownDraft && atLeast(person, 'reporter') && isSame(person, story.createdBy)
  if (!atLeast(person, rule.role) && !isOwnDraft) return 'आपको यह काम करने की अनुमति नहीं है।'
  if (action === 'send_back' && stage === 'scheduled' && !atLeast(person, 'editor')) {
    return 'तय समय वाली खबर को सिर्फ़ संपादक वापस भेज सकते हैं।'
  }
  if (!rule.from.includes(stage)) {
    return `"${STAGE_LABELS[stage]}" स्थिति में यह काम नहीं हो सकता।`
  }
  if (action === 'approve') {
    if (!isSensitive(story)) return 'यह खबर संवेदनशील नहीं है, इसलिए अलग मंज़ूरी ज़रूरी नहीं।'
    if (isSame(person, story.createdBy) || isSame(person, story.lastEditedBy)) {
      return 'मंज़ूरी दूसरे व्यक्ति को देनी होगी: जिसने खबर बनाई या आख़िरी बार बदली, वह मंज़ूरी नहीं दे सकता।'
    }
  }
  return null
}
