'use client'

import { useForm, useFormFields, useRowLabel, useTranslation } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { adminLanguage, say } from '../../admin/words'
import { HOME_BLOCKS } from '../../globals/home-blocks'
import { idOf, idsOf } from '../../lib/relation'

type Row = { kind?: string; section?: unknown; picks?: unknown; hidden?: boolean }
type Name = { id: number; name: string; nameEnglish: string }

let asked: Promise<Name[]> | null = null
/** All rows share one question to the server. */
function useSections() {
  const [names, setNames] = useState<Name[]>([])
  useEffect(() => {
    asked ??= fetch('/api/sections?limit=100&depth=0')
      .then((answer) => (answer.ok ? answer.json() : { docs: [] }))
      .then(({ docs }) => docs)
      .catch(() => (asked = null) ?? [])
    void asked.then(setNames)
  }, [])
  return names
}

/** The heading of one block: a small drawing, its name, and a switch. */
export function BlockLabel() {
  const { path, rowNumber } = useRowLabel<Row>()
  const { dispatchFields, setModified } = useForm()
  const language = adminLanguage(useTranslation().i18n.language)
  const t = (text: string) => say(text, language)
  const sections = useSections()
  const row = useFormFields(([fields]): Row => ({
    kind: fields[`${path}.kind`]?.value as string,
    section: fields[`${path}.section`]?.value,
    picks: fields[`${path}.picks`]?.value,
    hidden: Boolean(fields[`${path}.hidden`]?.value),
  }))
  const section = sections.find(({ id }) => id === idOf(row.section))
  const name =
    row.kind === 'section' && section
      ? language === 'hi'
        ? section.name
        : section.nameEnglish
      : t(HOME_BLOCKS.find(({ value }) => value === row.kind)?.label ?? 'नया हिस्सा')
  const picks = idsOf(row.picks).length
  const isOn = !row.hidden
  return (
    <span className="it-block">
      <span
        className={`it-block__sketch it-block__sketch--${row.kind ?? 'new'}`}
        aria-hidden="true"
      />
      <strong>{name || `${t('हिस्सा')} ${(rowNumber ?? 0) + 1}`}</strong>
      <small>{picks ? `${picks} ${t('चुनी हुई')}` : t('अपने आप')}</small>
      <button
        type="button"
        role="switch"
        aria-checked={isOn}
        aria-label={`${name}: ${t('दिखाएँ')}`}
        className="it-switch-one"
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          dispatchFields({ type: 'UPDATE', path: `${path}.hidden`, value: isOn })
          setModified(true)
        }}
      />
    </span>
  )
}

/** Opens the homepage as it would look now, before anything is saved. */
export function HomePreview() {
  const { getData } = useForm()
  const language = adminLanguage(useTranslation().i18n.language)
  return (
    <button
      type="button"
      className="it-button it-button--quiet"
      onClick={() => {
        const home = getData() as {
          lead?: unknown
          leadRelated?: unknown
          secondary?: unknown
          blocks?: Row[]
        }
        const small = {
          lead: idOf(home.lead),
          leadRelated: idsOf(home.leadRelated),
          secondary: idsOf(home.secondary),
          blocks: (home.blocks ?? []).map((row) => ({
            kind: row.kind,
            section: idOf(row.section),
            picks: idsOf(row.picks),
            hidden: Boolean(row.hidden),
          })),
        }
        window.open(`/preview/home/?home=${encodeURIComponent(JSON.stringify(small))}`, '_blank')
      }}
    >
      <span className="it-icon it-icon--views" aria-hidden="true" />
      {say('सेव करने से पहले देखें', language)}
    </button>
  )
}
