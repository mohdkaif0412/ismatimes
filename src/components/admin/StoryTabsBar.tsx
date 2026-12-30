'use client'

import { Link } from '@payloadcms/ui'
import { useRouter, useSearchParams } from 'next/navigation'

import { readStoryList, storyList, type StoryFilter } from '../../admin/links'
import { BringButton } from './BringButton'

export function StoryTabsBar({
  user,
  label,
  tabs,
  sectionLabel,
  allSections,
  sections,
  bring,
}: {
  user: number | string
  label: string
  tabs: { filter: StoryFilter; label: string }[]
  sectionLabel: string
  allSections: string
  sections: { id: string; name: string }[]
  /** The buttons of the tabs whose stories come from others. Only for people who may bring them. */
  bring?: Partial<Record<StoryFilter, React.ComponentProps<typeof BringButton>>>
}) {
  const router = useRouter()
  const query = useSearchParams()
  const { filter: now, section } = readStoryList(new URLSearchParams(query.toString()))
  const search = query.get('search') ?? ''
  const button = now && bring?.[now]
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
          router.push(storyList(now ?? 'all', { user, section: event.target.value, search }))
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
      {button && <BringButton key={button.path} {...button} />}
    </div>
  )
}
