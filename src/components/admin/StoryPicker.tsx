'use client'

import { useField, useTranslation } from '@payloadcms/ui'
import type { RelationshipFieldClientComponent } from 'payload'
import { useCallback, useEffect, useId, useRef, useState } from 'react'

import { adminLanguage, say } from '../../admin/words'
import { idOf, idsOf } from '../../lib/relation'
import { shortTime } from '../../lib/time'

type Story = {
  id: number
  headline: string
  firstPublishedAt?: string | null
  section?: { name: string; nameEnglish: string } | null
  leadImage?: { sizes?: { webp480?: { url?: string | null } } } | null
}
const FIELDS =
  'depth=1&select[headline]=true&select[firstPublishedAt]=true&select[section]=true&select[leadImage]=true'

async function ask(query: string, signal?: AbortSignal): Promise<Story[]> {
  const answer = await fetch(`/api/articles?${FIELDS}&${query}`, { signal })
  return answer.ok ? (await answer.json()).docs : []
}

/** Chooses published stories by their photo. Order is changed by dragging or with the arrows. */
export const StoryPicker: RelationshipFieldClientComponent = ({ field, path, readOnly }) => {
  const { i18n } = useTranslation()
  const language = adminLanguage(i18n.language)
  const t = (text: string) => say(text, language)
  const hasMany = 'hasMany' in field && Boolean(field.hasMany)
  const most = hasMany ? ('maxRows' in field && field.maxRows) || 8 : 1
  const { value, setValue, showError, errorMessage } = useField<unknown>({ path })
  const ids = hasMany ? idsOf(value) : [idOf(value)].filter((id) => id !== null)
  const key = ids.join(',')

  const [known, setKnown] = useState<Record<number, Story>>({})
  const [found, setFound] = useState<Story[]>([])
  const [text, setText] = useState('')
  const [dragged, setDragged] = useState<number | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const remember = useCallback(
    (stories: Story[]) =>
      setKnown((old) => ({
        ...old,
        ...Object.fromEntries(stories.map((item) => [item.id, item])),
      })),
    [],
  )

  useEffect(() => {
    if (!key) return
    const query = key.split(',').map((id, index) => `where[id][in][${index}]=${id}`)
    ask(`limit=20&${query.join('&')}`).then(remember, () => null)
  }, [key, remember])

  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined)
  const running = useRef<AbortController>(undefined)
  useEffect(
    () => () => {
      clearTimeout(waiting.current)
      running.current?.abort()
    },
    [],
  )
  const search = (words: string) => {
    // Only the newest question counts. An older answer that comes late must not replace it.
    clearTimeout(waiting.current)
    running.current?.abort()
    const { signal } = (running.current = new AbortController())
    const match = words.trim() ? `&where[headline][like]=${encodeURIComponent(words.trim())}` : ''
    ask(`where[_status][equals]=published&sort=-firstPublishedAt&limit=18${match}`, signal).then(
      (stories) => {
        if (signal.aborted) return
        setFound(stories)
        remember(stories)
      },
      () => null,
    )
  }
  const save = (next: number[]) => setValue(hasMany ? next : (next[0] ?? null))
  const move = (from: number, to: number) => {
    if (to < 0 || to >= ids.length) return
    const next = [...ids]
    next.splice(to, 0, ...next.splice(from, 1))
    save(next)
  }
  const name = field.label as string | { en: string; hi: string } | undefined
  const label = typeof name === 'object' ? name[language] : (name ?? field.name)

  return (
    <div className="field-type it-picker" id={`field-${path.replace(/\./g, '__')}`}>
      <p className="it-picker__label" id={titleId}>
        {label}
        {hasMany && (
          <small>
            {ids.length} / {most}
          </small>
        )}
      </p>
      <ol aria-labelledby={titleId}>
        {ids.map((id, index) => {
          const story = known[id]
          return (
            <li
              key={id}
              draggable={!readOnly && ids.length > 1}
              data-dragged={dragged === index || undefined}
              onDragStart={(event) => {
                event.stopPropagation()
                setDragged(index)
              }}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault()
                event.stopPropagation()
                if (dragged !== null) move(dragged, index)
                setDragged(null)
              }}
              onDragEnd={() => setDragged(null)}
            >
              <Tile story={story} language={language} />
              {!readOnly && (
                <span className="it-picker__tools">
                  {ids.length > 1 && (
                    <>
                      <Tool icon="up" label={t('ऊपर')} onClick={() => move(index, index - 1)} />
                      <Tool icon="down" label={t('नीचे')} onClick={() => move(index, index + 1)} />
                    </>
                  )}
                  <Tool
                    icon="close"
                    label={t('यहाँ से हटाएँ')}
                    onClick={() => save(ids.filter((item) => item !== id))}
                  />
                </span>
              )}
            </li>
          )
        })}
      </ol>
      {ids.length === 0 && (
        <p className="it-picker__auto">{t('कुछ नहीं चुना: सबसे नई खबर अपने आप आएगी।')}</p>
      )}
      {showError && errorMessage && <p className="it-missing">{errorMessage}</p>}
      {!readOnly && (ids.length < most || !hasMany) && (
        <button
          type="button"
          className="it-button it-button--quiet"
          onClick={() => {
            setText('')
            search('')
            dialog.current?.showModal()
          }}
        >
          <span className="it-icon it-icon--plus" aria-hidden="true" />
          {t(ids.length && !hasMany ? 'दूसरी खबर चुनें' : 'खबर चुनें')}
        </button>
      )}
      <dialog
        ref={dialog}
        className="it-dialog"
        aria-label={t('खबर चुनें')}
        onClick={(event) => event.target === dialog.current && dialog.current?.close()}
      >
        <div className="it-dialog__top">
          <input
            type="search"
            value={text}
            placeholder={t('हेडलाइन से खोजें')}
            aria-label={t('हेडलाइन से खोजें')}
            onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
            onChange={(event) => {
              const words = event.target.value
              setText(words)
              clearTimeout(waiting.current)
              waiting.current = setTimeout(() => search(words), 250)
            }}
          />
          <button
            type="button"
            className="it-round"
            aria-label={t('बंद करें')}
            onClick={() => dialog.current?.close()}
          >
            <span className="it-icon it-icon--close" aria-hidden="true" />
          </button>
        </div>
        <ul>
          {found.map((story) => (
            <li key={story.id}>
              <button
                type="button"
                disabled={ids.includes(story.id)}
                onClick={() => {
                  save(hasMany ? [...ids, story.id].slice(0, most) : [story.id])
                  if (!hasMany || ids.length + 1 >= most) dialog.current?.close()
                }}
              >
                <Tile story={story} language={language} />
              </button>
            </li>
          ))}
        </ul>
        {found.length === 0 && <p className="it-picker__auto">{t('कोई खबर नहीं मिली।')}</p>}
      </dialog>
    </div>
  )
}

const Tool = ({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick}>
    <span className={`it-icon it-icon--${icon}`} aria-hidden="true" />
  </button>
)

function Tile({ story, language }: { story?: Story; language: 'hi' | 'en' }) {
  const image = story?.leadImage?.sizes?.webp480?.url
  return (
    <span className="it-picker__tile">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="it-thumb" loading="lazy" />
      ) : (
        <span className="it-thumb it-thumb--none" aria-hidden="true" />
      )}
      <span>
        <strong>{story?.headline ?? '…'}</strong>
        <small>
          {[
            language === 'hi' ? story?.section?.name : story?.section?.nameEnglish,
            shortTime(story?.firstPublishedAt, language),
          ]
            .filter(Boolean)
            .join(' · ')}
        </small>
      </span>
    </span>
  )
}
