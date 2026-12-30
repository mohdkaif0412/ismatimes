'use client'

import { Link } from '@payloadcms/ui'
import { useRouter, useSearchParams } from 'next/navigation'

import { readStoryList, storyList, type StoryFilter } from '../../admin/links'
import type { Origin } from '../../incoming/origins'
import { BringButton } from './BringButton'

export function StoryTabsBar({
  user,
  label,
  tabs,
  sectionLabel,
  allSections,
  sections,
  bring,
  sources,
  sourceLabel,
  allSources,
}: {
  user: number | string
  label: string
  tabs: { filter: StoryFilter; label: string }[]
  sectionLabel: string
  allSections: string
  sections: { id: string; name: string }[]
  /** The buttons of the tabs whose stories come from others. Only for people who may bring them. */
  bring?: Partial<Record<StoryFilter, React.ComponentProps<typeof BringButton>>>
  /** The free sources that are switched on. */
  sources: { id: Origin; name: string }[]
  sourceLabel: string
  allSources: string
}) {
  const router = useRouter()
  const query = useSearchParams()
  const { filter: now, section, source } = readStoryList(new URLSearchParams(query.toString()))
  const search = query.get('search') ?? ''
  const button = now && bring?.[now]
  // With one source chosen, the button brings only that one.
  const wanted = button?.sources.filter(({ path }) => !source || path === `bring/${source}`)
  return (
    <div className="it-tabs">
      <nav aria-label={label}>
        {tabs.map(({ filter, label: name }) => (
          <Link
            key={filter}
            href={storyList(filter, { user, section, search })}
            prefetch={false}
            aria-current={filter === now ? 'page' : undefined}
          >
            {name}
          </Link>
        ))}
      </nav>
      <select
        aria-label={sectionLabel}
        value={section}
        onChange={(event) =>
          router.push(
            storyList(now ?? 'all', { user, section: event.target.value, search, source }),
          )
        }
      >
        <option value="">{allSections}</option>
        {sections.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      {/* With a key, so that the message of one tab does not stay on the other. */}
      {now === 'free' && (
        <select
          className="it-tabs__source"
          aria-label={sourceLabel}
          value={source}
          onChange={(event) =>
            router.push(
              storyList('free', { section, search, source: event.target.value as Origin | '' }),
            )
          }
        >
          <option value="">{allSources}</option>
          {sources.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      )}
      {button && wanted && wanted.length > 0 && (
        <BringButton key={`${now} ${source}`} sources={wanted} words={button.words} />
      )}
    </div>
  )
}
