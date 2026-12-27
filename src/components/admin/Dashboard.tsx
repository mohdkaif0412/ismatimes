import type { Payload, TypedUser, Where } from 'payload'

import { atLeast, roleOf } from '../../access/roles'
import { shortTime, startOfDayInIndia } from '../../lib/time'
import type { Article } from '../../payload-types'

type List = {
  title: string
  empty: string
  where: Where
  time: 'updatedAt' | 'publishAt' | 'firstPublishedAt'
  sort: string
}

/** What needs attention now: my drafts, waiting for review, scheduled, published today. */
export async function Dashboard({ payload, user }: { payload: Payload; user?: TypedUser | null }) {
  if (!user || !roleOf(user)) return null

  const lists: List[] = [
    {
      title: 'मेरे ड्राफ़्ट',
      empty: 'कोई ड्राफ़्ट नहीं।',
      where: { and: [{ workflow: { equals: 'draft' } }, { createdBy: { equals: user.id } }] },
      time: 'updatedAt',
      sort: '-updatedAt',
    },
    {
      title: atLeast(user, 'sub_editor') ? 'जाँच का इंतज़ार' : 'मेरी खबरें जो जाँच में हैं',
      empty: 'जाँच के लिए कोई खबर नहीं।',
      where: { workflow: { equals: 'in_review' } },
      time: 'updatedAt',
      // The story that has waited longest comes first.
      sort: 'updatedAt',
    },
    {
      title: 'तय समय पर छपेंगी',
      empty: 'कोई खबर तय नहीं है।',
      where: { workflow: { equals: 'scheduled' } },
      time: 'publishAt',
      sort: 'publishAt',
    },
    {
      title: 'आज छपी खबरें',
      empty: 'आज अभी कोई खबर नहीं छपी।',
      where: {
        and: [
          { workflow: { in: ['published', 'corrected'] } },
          { firstPublishedAt: { greater_than_equal: startOfDayInIndia().toISOString() } },
        ],
      },
      time: 'firstPublishedAt',
      sort: '-firstPublishedAt',
    },
  ]

  const results = await Promise.all(
    lists.map(({ where, sort }) =>
      payload.find({
        collection: 'articles',
        draft: true,
        where,
        sort,
        limit: 8,
        depth: 0,
        overrideAccess: false,
        user,
      }),
    ),
  )

  return (
    <div
      style={{
        display: 'grid',
        gap: 'calc(var(--base) * 1.5)',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
        margin: 'calc(var(--base) * 1.5) 0 calc(var(--base) * 2)',
      }}
    >
      {lists.map((list, index) => (
        <section key={list.title} style={{ borderTop: '2px solid var(--theme-elevation-800)' }}>
          <h2 style={{ fontSize: 18, lineHeight: 1.5, margin: '10px 0' }}>
            {list.title} ({results[index].totalDocs})
          </h2>
          {results[index].docs.length === 0 && <p style={{ margin: 0 }}>{list.empty}</p>}
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {(results[index].docs as Article[]).map((story) => (
              <li
                key={story.id}
                style={{ borderTop: '1px solid var(--theme-elevation-100)', padding: '8px 0' }}
              >
                <a href={`/admin/collections/articles/${story.id}`} style={{ lineHeight: 1.5 }}>
                  {story.headline || 'बिना हेडलाइन'}
                </a>
                <div style={{ color: 'var(--theme-elevation-600)', fontSize: 13 }}>
                  {shortTime(story[list.time])}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
