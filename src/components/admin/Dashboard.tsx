import Link from 'next/link'
import type { Payload, TypedUser, Where } from 'payload'

import { atLeast, roleOf } from '../../access/roles'
import {
  axisSteps,
  change,
  PERIODS,
  readPeriod,
  readReadership,
  type Count,
} from '../../admin/analytics'
import { adminLanguage, say, type AdminLanguage } from '../../admin/words'
import { fullDate, shortTime, startOfDayInIndia } from '../../lib/time'
import type { Article } from '../../payload-types'
import { ViewsChart } from './ViewsChart'

type Props = {
  payload: Payload
  user?: TypedUser | null
  i18n: { language: string }
  searchParams?: Record<string, string | string[] | undefined>
}
type Words = (text: string) => string

const LIVE = ['published', 'corrected']
const DAY = 86_400_000
const number = (value: number) => value.toLocaleString('en-IN')

/** The first page of the newsroom: how the site is read, and what needs attention now. */
export async function Dashboard({ payload, user, i18n, searchParams }: Props) {
  if (!user || !roleOf(user)) return null
  const language = adminLanguage(i18n.language)
  const t: Words = (text) => say(text, language)
  return (
    <div className="it-dash">
      <header className="it-dash__top">
        <div>
          <p>{fullDate(new Date(), language)}</p>
          <h1>
            {t('नमस्ते')}, {user.name}
          </h1>
        </div>
        <div className="it-dash__buttons">
          <Link className="it-button it-button--quiet" href="/admin/collections/media/create">
            {t('फ़ोटो जोड़ें')}
          </Link>
          <Link className="it-button" href="/admin/collections/articles/create">
            {t('नई खबर लिखें')}
          </Link>
        </div>
      </header>
      {atLeast(user, 'sub_editor') && (
        <Numbers {...{ payload, user, language, t }} period={readPeriod(searchParams?.days)} />
      )}
      <Desk {...{ payload, user, language, t }} />
    </div>
  )
}

type Part = { payload: Payload; user: TypedUser; language: AdminLanguage; t: Words }

async function Numbers({ payload, user, language, t, period }: Part & { period: 7 | 30 | 90 }) {
  const count = (collection: 'articles' | 'contact-messages' | 'subscribers', where: Where) =>
    payload.count({ collection, where, overrideAccess: false, user }).then((r) => r.totalDocs)
  const start = new Date(startOfDayInIndia().getTime() - (period - 1) * DAY)
  const publishedBetween = (from: Date, to?: Date) =>
    count('articles', {
      and: [
        { workflow: { in: LIVE } },
        { firstPublishedAt: { greater_than_equal: from.toISOString() } },
        ...(to ? [{ firstPublishedAt: { less_than: to.toISOString() } }] : []),
      ],
    })

  const [reading, published, publishedBefore, waiting, messages, subscribers, { docs: sections }] =
    await Promise.all([
      readReadership(payload, period),
      publishedBetween(start),
      publishedBetween(new Date(start.getTime() - period * DAY), start),
      count('articles', { workflow: { equals: 'in_review' } }),
      atLeast(user, 'editor')
        ? count('contact-messages', { handled: { not_equals: true } })
        : Promise.resolve(null),
      atLeast(user, 'admin')
        ? count('subscribers', { status: { equals: 'active' } })
        : Promise.resolve(null),
      payload.find({ collection: 'sections', pagination: false, depth: 0 }),
    ])

  const sectionName = (slug: string) => {
    const section = sections.find((item) => item.slug === slug)
    return (language === 'en' ? section?.nameEnglish : section?.name) ?? slug
  }
  const names: Record<string, string> = {
    google: 'Google',
    whatsapp: 'WhatsApp',
    facebook: 'Facebook',
    instagram: 'Instagram',
    x: 'X',
    youtube: 'YouTube',
    direct: t('सीधे या अनजान'),
    other: t('दूसरी वेबसाइटें'),
    phone: t('फ़ोन'),
    computer: t('कंप्यूटर'),
  }
  const day = new Intl.DateTimeFormat(language === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
  const days = reading.days.map(({ day: date, views }) => ({
    label: day.format(new Date(date)),
    views,
  }))

  return (
    <>
      <nav className="it-periods" aria-label={t('पिछले दिन')}>
        {PERIODS.map((value) => (
          <a
            key={value}
            href={`/admin?days=${value}`}
            aria-current={value === period ? 'true' : undefined}
          >
            {t(`${value} दिन`)}
          </a>
        ))}
      </nav>

      <div className="it-tiles">
        <Tile icon="views" label={t('पढ़ा गया')} value={reading.total}>
          <Delta now={reading.total} before={reading.before} t={t} />
        </Tile>
        <Tile icon="today" label={t('आज पढ़ा गया')} value={reading.days.at(-1)?.views ?? 0} />
        <Tile icon="stories" label={t('छपी खबरें')} value={published}>
          <Delta now={published} before={publishedBefore} t={t} />
        </Tile>
        <Tile
          icon="waiting"
          label={t('जाँच का इंतज़ार')}
          value={waiting}
          href="/admin/collections/articles?where[or][0][and][0][workflow][equals]=in_review"
        />
        {messages !== null && (
          <Tile
            icon="messages"
            label={t('नए संदेश')}
            value={messages}
            href="/admin/collections/contact-messages"
          />
        )}
        {subscribers !== null && (
          <Tile
            icon="subscribers"
            label={t('न्यूज़लेटर पाठक')}
            value={subscribers}
            href="/admin/collections/subscribers"
          />
        )}
      </div>

      <div className="it-grid">
        <section className="it-card it-card--wide">
          <h2>{t('हर दिन कितनी बार पढ़ा गया')}</h2>
          {reading.total === 0 ? (
            <Empty t={t} />
          ) : (
            <>
              <ViewsChart
                days={days}
                steps={axisSteps(Math.max(...days.map(({ views }) => views)))}
                title={t('हर दिन कितनी बार पढ़ा गया')}
                unit={t('पढ़ा गया').toLowerCase()}
              />
              <details>
                <summary>{t('आँकड़े तालिका में देखें')}</summary>
                <div className="it-table">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">{t('दिन')}</th>
                        <th scope="col">{t('पढ़ा गया')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...days].reverse().map(({ label, views }) => (
                        <tr key={label}>
                          <td>{label}</td>
                          <td>{number(views)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </>
          )}
        </section>
        <section className="it-card">
          <h2>{t('पाठक कहाँ से आए')}</h2>
          <Bars rows={reading.sources} name={(key) => names[key] ?? key} t={t} />
          <h2>{t('किस पर पढ़ा')}</h2>
          <Bars rows={reading.devices} name={(key) => names[key] ?? key} t={t} />
        </section>
        <section className="it-card it-card--wide">
          <h2>{t('सबसे ज़्यादा पढ़ी गई खबरें')}</h2>
          {reading.top.length === 0 && <Empty t={t} />}
          <ol className="it-top">
            {reading.top.map((story) => (
              <li key={story.id}>
                <a href={`/admin/collections/articles/${story.id}`}>{story.headline}</a>
                <span>{story.section && sectionName(story.section)}</span>
                <strong>{number(story.views)}</strong>
              </li>
            ))}
          </ol>
        </section>
        <section className="it-card">
          <h2>{t('सेक्शन के हिसाब से')}</h2>
          <Bars rows={reading.sections} name={sectionName} t={t} />
        </section>
      </div>
      <p className="it-note">
        {t('आपकी अपनी गिनती: बिना cookie, बिना नाम। मशीनें और लॉगिन किए हुए साथी नहीं गिने जाते।')}
      </p>
    </>
  )
}

const Empty = ({ t }: { t: Words }) => (
  <p className="it-empty">{t('अभी कोई गिनती नहीं। पाठक पेज खोलेंगे तो यहाँ सच्चे आँकड़े दिखेंगे।')}</p>
)

type TileProps = {
  icon: string
  label: string
  value: number
  href?: string
  children?: React.ReactNode
}

function Tile({ icon, label, value, href, children }: TileProps) {
  const inside = (
    <>
      <span className={`it-tile__icon it-tile__icon--${icon}`} aria-hidden="true" />
      <span className="it-tile__label">{label}</span>
      <strong>{number(value)}</strong>
      {children}
    </>
  )
  return href ? (
    <a className="it-tile" href={href}>
      {inside}
    </a>
  ) : (
    <div className="it-tile">{inside}</div>
  )
}

function Delta({ now, before, t }: { now: number; before: number | null; t: Words }) {
  const percent = change(now, before)
  if (percent === null) return <small>{t('पिछली अवधि से तुलना अभी नहीं')}</small>
  if (percent === 0) return <small>{t('पिछली अवधि जितना')}</small>
  return (
    <small className={percent > 0 ? 'it-up' : 'it-down'}>
      <b>
        {percent > 0 ? '▲' : '▼'} {Math.abs(percent)}%
      </b>{' '}
      {t('पिछली अवधि से')}
    </small>
  )
}

function Bars({ rows, name, t }: { rows: Count[]; name: (key: string) => string; t: Words }) {
  if (!rows.length) return <Empty t={t} />
  const total = rows.reduce((sum, { views }) => sum + views, 0)
  const most = Math.max(...rows.map(({ views }) => views))
  return (
    <ul className="it-bars">
      {rows.map(({ name: key, views }) => (
        <li key={key} title={`${name(key)}: ${Math.round((views / total) * 100)}%`}>
          <span>{name(key)}</span>
          <strong>{number(views)}</strong>
          <i style={{ width: `${Math.max(1, (views / most) * 100)}%` }} />
        </li>
      ))}
    </ul>
  )
}

type List = {
  title: string
  empty: string
  where: Where
  time: 'updatedAt' | 'publishAt' | 'firstPublishedAt'
  sort: string
}

/** What needs attention now: my drafts, waiting for review, scheduled, published today. */
async function Desk({ payload, user, language, t }: Part) {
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
          { workflow: { in: LIVE } },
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
        limit: 6,
        depth: 0,
        overrideAccess: false,
        user,
      }),
    ),
  )

  return (
    <>
      <h2 className="it-dash__heading">{t('न्यूज़रूम आज')}</h2>
      <div className="it-desk">
        {lists.map((list, index) => (
          <section key={list.title} className="it-card">
            <h3>
              {t(list.title)} <span className="it-count">{results[index].totalDocs}</span>
            </h3>
            {results[index].docs.length === 0 && <p className="it-empty">{t(list.empty)}</p>}
            <ul>
              {(results[index].docs as Article[]).map((story) => (
                <li key={story.id}>
                  <a href={`/admin/collections/articles/${story.id}`}>
                    {story.headline || t('बिना हेडलाइन')}
                  </a>
                  <small>{shortTime(story[list.time], language)}</small>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
