'use client'

import { useDocumentInfo, useField, useFormFields, useTranslation } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { adminLanguage, say, sayOne } from '../../admin/words'
import { hintsFor } from '../../admin/hints'
import { isMongabay, isSameHeadline } from '../../incoming/origins'
import { idOf, idsOf } from '../../lib/relation'
import { isSensitive, needsPhoto } from '../../workflow/rules'

const useWords = () => {
  const language = adminLanguage(useTranslation().i18n.language)
  return (text: string) => say(text, language)
}

let waiting: ReturnType<typeof setTimeout> | undefined

/** Opens the right tab, brings the field into view and puts the cursor in it. */
function goTo(field: string, tab: number | null) {
  clearTimeout(waiting)
  if (tab !== null) {
    document.querySelectorAll<HTMLButtonElement>('.tabs-field__tab-button')[tab]?.click()
  }
  const look = (triesLeft: number) => {
    const place =
      document.getElementById(`field-${field.replace(/\./g, '__')}`) ??
      // The large text editor is the only field without a name of its own on the page.
      (field === 'body'
        ? document.querySelector<HTMLElement>('.rich-text-lexical [contenteditable="true"]')
        : null)
    // On a slow connection the text editor arrives later than the rest of the page.
    if (!place && triesLeft) {
      waiting = setTimeout(look, 150, triesLeft - 1)
      return
    }
    const box = place?.closest<HTMLElement>('.field-type') ?? place
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    box?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' })
    const target = place?.matches('input, textarea, button, [contenteditable]')
      ? place
      : box?.querySelector<HTMLElement>('input, textarea, button, [contenteditable="true"]')
    target?.focus({ preventScroll: true })
  }
  waiting = setTimeout(look, 150, 60)
}

type Photo = { alt?: string | null; credit?: string | null; width?: number | null }

function useLeadPhoto(id: number | null) {
  const [photo, setPhoto] = useState<{ id: number; data: Photo } | null>(null)
  useEffect(() => {
    if (!id) return
    const stop = new AbortController()
    fetch(`/api/media/${id}?depth=0`, { signal: stop.signal })
      .then((answer) => (answer.ok ? answer.json() : null))
      .then((data) => data && setPhoto({ id, data }))
      .catch(() => null)
    return () => stop.abort()
  }, [id])
  return photo && photo.id === id ? photo.data : null
}

/** "Before publishing": what is ready and what is missing. The server checks the same rules again. */
export function Checklist() {
  const t = useWords()
  const language = adminLanguage(useTranslation().i18n.language)
  const story = useFormFields(([fields]) => {
    const value = (name: string) => fields[name]?.value
    return {
      headline: value('headline'),
      summary: value('summary'),
      body: value('body'),
      label: value('label'),
      section: value('section'),
      authors: value('authors'),
      leadImage: value('leadImage'),
      sensitiveKinds: value('sensitiveKinds'),
      namedSource: value('sensitiveChecklist.namedSource'),
      accusedResponse: value('sensitiveChecklist.accusedResponse'),
      identityProtected: value('sensitiveChecklist.identityProtected'),
      approvedBy: value('approvedBy'),
      seoTitle: value('seoTitle'),
      relatedStories: value('relatedStories'),
      sources: fields.sources?.rows?.length ?? 0,
      links: (fields.sources?.rows ?? []).map((_, i) => ({
        url: fields[`sources.${i}.url`]?.value,
      })),
    }
  })
  // Mongabay asks for a new headline, so its own one does not count as ready.
  const { savedDocumentData } = useDocumentInfo()
  const isTheirHeadline =
    isMongabay(savedDocumentData?.origin) &&
    isSameHeadline(story.headline as string, savedDocumentData?.original?.headline)
  const photoId = idOf(story.leadImage)
  const photo = useLeadPhoto(photoId)
  const has = (value: unknown) => typeof value === 'string' && value.trim() !== ''
  const items: { label: string; ok: boolean; field: string; tab: number | null }[] = [
    {
      label: isTheirHeadline ? 'नई हेडलाइन' : 'हेडलाइन',
      ok: has(story.headline) && !isTheirHeadline,
      field: 'headline',
      tab: 0,
    },
    { label: 'सारांश', ok: has(story.summary), field: 'summary', tab: 0 },
    { label: 'पूरी खबर', ok: hasWords(story.body), field: 'body', tab: 0 },
    ...(photoId || needsPhoto({ label: story.label, sources: story.links })
      ? [{ label: 'मुख्य फ़ोटो', ok: Boolean(photoId), field: 'leadImage', tab: 1 }]
      : []),
    ...(photo
      ? [
          { label: 'फ़ोटो का विवरण', ok: has(photo.alt), field: 'leadImage', tab: 1 },
          { label: 'फ़ोटो का क्रेडिट', ok: has(photo.credit), field: 'leadImage', tab: 1 },
        ]
      : []),
    { label: 'लेबल', ok: has(story.label), field: 'label', tab: null },
    { label: 'सेक्शन', ok: Boolean(idOf(story.section)), field: 'section', tab: null },
    { label: 'रिपोर्टर', ok: idsOf(story.authors).length > 0, field: 'authors', tab: null },
    ...(isSensitive(story)
      ? [
          {
            label: 'संवेदनशील जाँच सूची',
            ok: Boolean(story.namedSource && story.accusedResponse && story.identityProtected),
            field: 'sensitiveKinds',
            tab: 3,
          },
          {
            label: 'दूसरे व्यक्ति की मंज़ूरी',
            ok: Boolean(story.approvedBy),
            field: 'sensitiveKinds',
            tab: 3,
          },
        ]
      : []),
  ]
  const missing = items.filter(({ ok }) => !ok).length
  const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
  // Advice only makes sense once there is something to look at.
  const hints = has(story.headline)
    ? hintsFor({
        headline: text(story.headline),
        summary: text(story.summary),
        seoTitle: text(story.seoTitle),
        body: story.body,
        relatedStories: story.relatedStories,
        sources: story.sources,
        photoWidth: photo?.width ?? null,
      })
    : []
  return (
    <section className="it-check" aria-label={t('प्रकाशन से पहले')}>
      <h3>
        {t('प्रकाशन से पहले')}
        <span className={missing ? 'it-check__no' : 'it-check__yes'}>
          {missing ? `${missing} ${t('बाकी')}` : t('सब तैयार')}
        </span>
      </h3>
      <ul>
        {items.map(({ label, ok, field, tab }) => (
          <li key={label}>
            <button type="button" onClick={() => goTo(field, tab)}>
              <span
                className={`it-icon it-icon--${ok ? 'done' : 'missing'} ${ok ? 'it-check__yes' : 'it-check__no'}`}
                aria-hidden="true"
              />
              {language === 'en' ? sayOne(label) : label}
              <span className="it-hidden">: {t(ok ? 'हो गया' : 'बाकी')}</span>
            </button>
          </li>
        ))}
      </ul>
      {hints.length > 0 && (
        <>
          <h4>{t('सुझाव (ज़रूरी नहीं)')}</h4>
          <ul className="it-hints">
            {hints.map(({ text: hint, field, tab }) => (
              <li key={field}>
                <button type="button" onClick={() => goTo(field, tab)}>
                  {t(hint)}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function hasWords(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasWords)
  if (!value || typeof value !== 'object') return false
  const node = value as { type?: string; text?: string; root?: unknown; children?: unknown }
  if (node.type === 'text') return Boolean(node.text?.trim())
  if (node.type === 'block') return true
  return hasWords(node.root ?? node.children)
}

/** Good headlines fit on a phone. The limit itself is checked when saving. */
const BEST = 90
export function HeadlineCounter() {
  const t = useWords()
  const { value } = useField<string>({ path: 'headline' })
  const length = value?.length ?? 0
  return (
    <p className={`it-counter ${length > BEST ? 'it-counter--long' : ''}`} aria-live="off">
      {length} {t('अक्षर')}
      {length > BEST && ` · ${t('फ़ोन पर छोटी हेडलाइन बेहतर दिखती है')}`}
    </p>
  )
}

/** How the story will look in Google and in WhatsApp. Changes while typing. */
export function SharePreview() {
  const t = useWords()
  const story = useFormFields(([fields]) => {
    const text = (name: string) => String(fields[name]?.value ?? '').trim()
    return {
      title: text('seoTitle') || text('headline'),
      description: text('seoDescription') || text('summary'),
      slug: text('slug'),
      language: text('language'),
      photo: idOf(fields.leadImage?.value),
    }
  })
  const [image, setImage] = useState<string | null>(null)
  useEffect(() => {
    if (!story.photo) return
    const stop = new AbortController()
    fetch(`/api/media/${story.photo}?depth=0`, { signal: stop.signal })
      .then((answer) => (answer.ok ? answer.json() : null))
      .then((data) => setImage(data?.sizes?.webp480?.url ?? null))
      .catch(() => null)
    return () => stop.abort()
  }, [story.photo])
  const title = story.title || t('हेडलाइन')
  const description = story.description || t('सारांश')
  const place = `ismatimes.com › ${story.language === 'en' ? 'en › ' : ''}${story.slug || '…'}`
  return (
    <div className="it-share">
      <figure>
        <figcaption>{t('Google में ऐसा दिखेगा')}</figcaption>
        <div className="it-share__google">
          <small>{place}</small>
          <strong>{title.length > 65 ? `${title.slice(0, 62)}…` : title}</strong>
          <p>{description.length > 160 ? `${description.slice(0, 157)}…` : description}</p>
        </div>
      </figure>
      <figure>
        <figcaption>{t('WhatsApp में ऐसा दिखेगा')}</figcaption>
        <div className="it-share__whatsapp">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {image && story.photo && <img src={image} alt="" />}
          <strong>{title}</strong>
          <p>{description}</p>
          <small>ismatimes.com</small>
        </div>
      </figure>
    </div>
  )
}
