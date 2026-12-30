import Link from 'next/link'
import type { Payload, TypedUser, Where } from 'payload'
import { Suspense } from 'react'

import { atLeast, roleOf } from '../../access/roles'
import {
  axisSteps,
  change,
  PERIODS,
  readPeriod,
  readReadership,
  type Count,
} from '../../admin/analytics'
import { NEW_STORY, STORIES, storyList } from '../../admin/links'
import { countStories } from '../../admin/count'
import { adminLanguage, say, sayOne, type AdminLanguage } from '../../admin/words'
import { idOf } from '../../lib/relation'
import { fullDate, shortTime, startOfDayInIndia } from '../../lib/time'
import type { Article } from '../../payload-types'
import { needsPhoto, STAGE_LABELS, stageOf } from '../../workflow/rules'
import { BackupNote } from './BackupNote'
import { readThumb, Thumb } from './cells'
import { GuideInvite } from './GuideCards'
import { readGuideProgress } from './GuidePage'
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
  const { greeted } = await readGuideProgress(payload, user)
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
          {atLeast(user, 'editor') && (
            <Link className="it-button it-button--quiet" href="/admin/globals/breaking-news">
              <span className="it-icon it-icon--breaking-news" aria-hidden="true" />
              {t('ब्रेकिंग न्यूज़ लगाएँ')}
            </Link>
          )}
          <Link className="it-button it-button--quiet" href="/admin/collections/media/create">
            <span className="it-icon it-icon--media" aria-hidden="true" />
            {t('फ़ोटो जोड़ें')}
          </Link>
          <Link className="it-button" href={NEW_STORY}>
            <span className="it-icon it-icon--plus" aria-hidden="true" />
            {t('नई खबर लिखें')}
          </Link>
        </div>
      </header>
      {!greeted && (
        <GuideInvite
          words={{
            title: t('यहाँ नए हैं?'),
            text: t('एक छोटी गाइड दिखाएगी कि कौन सी चीज़ कहाँ है।'),
            yes: t('गाइड शुरू करें'),
            no: t('अभी नहीं'),
          }}
        />
      )}
      <Desk {...{ payload, user, language, t }} />
      {atLeast(user, 'sub_editor') && (
        <Numbers {...{ payload, user, language, t }} period={readPeriod(searchParams?.days)} />
      )}
      {atLeast(user, 'admin') && (
        <Suspense>
          <BackupNote language={language} />
        </Suspense>
      )}
    </div>
  )
}

type Part = { payload: Payload; user: TypedUser; language: AdminLanguage; t: Words }

async function Numbers({ payload, user, language, t, period }: Part & { period: 7 | 30 | 90 }) {
  const count = (collection: 'articles' | 'subscribers', where: Where) =>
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

  const [reading, published, publishedBefore, subscribers, { docs: sections }] = await Promise.all([
    readReadership(payload, period),
    publishedBetween(start),
    publishedBetween(new Date(start.getTime() - period * DAY), start),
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
    ai: t('AI टूल (ChatGPT, Gemini आदि)'),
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
      <h2 id="readers" className="it-dash__heading">
        {t('पाठक')}
      </h2>
      <nav className="it-periods" aria-label={t('पिछले दिन')}>
        {PERIODS.map((value) => (
          <a
            key={value}
            href={`/admin?days=${value}#readers`}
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
          <p className="it-note">
            {t('कई AI टूल अपना पता नहीं बताते। इसलिए AI की असली संख्या इससे ज़्यादा हो सकती है।')}
          </p>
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
      <span className={`it-icon it-icon--${icon}`} aria-hidden="true" />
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

type Task = { text: string; href: string; count?: number; isUrgent?: boolean }

/** First what this person has to do, then the state of the stories. The numbers of readers follow. */
async function Desk({ payload, user, language, t }: Part) {
  const isDesk = atLeast(user, 'sub_editor')
  const isEditor = atLeast(user, 'editor')
  const own: Where = { createdBy: { equals: user.id } }
  const today: Where = {
    firstPublishedAt: { greater_than_equal: startOfDayInIndia().toISOString() },
  }
  const count = (where: Where) => countStories(payload, user, where)
  /** Drafts from PIB and UN News arrive all day. Until somebody works on one, it is nobody's task. */
  const touched: Where = {
    or: [
      { workflow: { not_equals: 'draft' } },
      { createdBy: { exists: true } },
      { lastEditedBy: { exists: true } },
    ],
  }
  const inWork: Where = { workflow: { in: ['draft', 'in_review', 'scheduled'] } }

  const [
    drafts,
    waiting,
    scheduled,
    published,
    returned,
    sensitive,
    messages,
    noPhoto,
    breaking,
    recent,
  ] = await Promise.all([
    count({ and: [{ workflow: { equals: 'draft' } }, own] }),
    count({ workflow: { equals: 'in_review' } }),
    count({ workflow: { equals: 'scheduled' } }),
    count({ and: [{ workflow: { in: LIVE } }, today] }),
    count({ and: [{ workflow: { equals: 'draft' } }, own, { workflowNote: { exists: true } }] }),
    isEditor
      ? count({
          and: [
            { workflow: { in: ['in_review', 'scheduled'] } },
            { sensitiveKinds: { exists: true } },
            { approvedBy: { exists: false } },
          ],
        })
      : 0,
    isEditor
      ? payload
          .count({
            collection: 'contact-messages',
            where: { handled: { not_equals: true } },
            overrideAccess: false,
            user,
          })
          .then(({ totalDocs }) => totalDocs)
      : 0,
    payload.find({
      collection: 'articles',
      draft: true,
      where: {
        and: [
          inWork,
          touched,
          ...(isDesk ? [] : [own]),
          { headline: { exists: true } },
          {
            or: [
              { leadImage: { exists: false } },
              { summary: { exists: false } },
              { section: { exists: false } },
            ],
          },
        ],
      },
      sort: '-updatedAt',
      limit: 30,
      depth: 0,
      overrideAccess: false,
      user,
    }),
    isEditor ? payload.findGlobal({ slug: 'breaking-news', depth: 0 }) : null,
    payload.find({
      collection: 'articles',
      draft: true,
      where: isDesk ? touched : own,
      sort: '-updatedAt',
      limit: 8,
      depth: 0,
      overrideAccess: false,
      user,
    }),
  ])

  const isBreaking =
    breaking?.enabled && breaking.expiresAt && new Date(breaking.expiresAt) > new Date()
  const tasks: Task[] = [
    ...(returned
      ? [
          {
            text: 'संपादक की टिप्पणी देखकर ठीक करें',
            href: storyList('mine', { user: user.id }),
            count: returned,
            isUrgent: true,
          },
        ]
      : []),
    ...(isDesk && waiting
      ? [{ text: 'खबरें जाँचें: रिपोर्टर इंतज़ार कर रहे हैं', href: storyList('in_review'), count: waiting, isUrgent: true }] // prettier-ignore
      : []),
    ...(sensitive
      ? [{ text: 'संवेदनशील खबरों को मंज़ूरी दें', href: storyList('in_review'), count: sensitive, isUrgent: true }] // prettier-ignore
      : []),
    ...(messages
      ? [{ text: 'पाठकों के नए संदेश पढ़ें', href: '/admin/collections/contact-messages', count: messages }] // prettier-ignore
      : []),
    ...(drafts
      ? [{ text: 'अपने ड्राफ़्ट पूरे करें', href: storyList('mine', { user: user.id }), count: drafts }] // prettier-ignore
      : []),
    ...(isBreaking
      ? [{ text: 'ब्रेकिंग न्यूज़ की पट्टी चालू है: देखें कि अब भी सही है', href: '/admin/globals/breaking-news' }] // prettier-ignore
      : []),
  ]
  const lacksPhoto = (story: Article) => !idOf(story.leadImage) && needsPhoto(story)
  const unfinished = (noPhoto.docs as Article[])
    .filter((story) => lacksPhoto(story) || !story.summary || !idOf(story.section))
    .slice(0, 5)
  const photos = await Promise.all(
    recent.docs.map((story) => readThumb(payload, idOf(story.leadImage))),
  )

  return (
    <>
      <div className="it-tiles">
        <Tile
          icon="draft"
          label={t('मेरे ड्राफ़्ट')}
          value={drafts}
          href={storyList('mine', { user: user.id })}
        />
        <Tile
          icon="review"
          label={t(isDesk ? 'समीक्षा का इंतज़ार' : 'समीक्षा में मेरी खबरें')}
          value={waiting}
          href={storyList('in_review')}
        />
        <Tile icon="scheduled" label={t('शेड्यूल')} value={scheduled} href={storyList('scheduled')} />
        <Tile
          icon="published"
          label={t('आज प्रकाशित')}
          value={published}
          href={storyList('published')}
        />
      </div>

      <div className="it-grid">
        <section className="it-card">
          <h2>{t('हाल की खबरें')}</h2>
          {recent.docs.length === 0 && (
            <p className="it-empty">{t('अभी कोई खबर नहीं। "नई खबर लिखें" से शुरू करें।')}</p>
          )}
          <ul className="it-recent">
            {(recent.docs as Article[]).map((story, index) => (
              <li key={story.id}>
                <Thumb src={photos[index]} />
                <a href={`${STORIES}/${story.id}`}>{story.headline || t('बिना हेडलाइन')}</a>
                <strong className={`stage stage--${stageOf(story)}`}>
                  {t(STAGE_LABELS[stageOf(story)])}
                </strong>
                <small>{shortTime(story.updatedAt, language)}</small>
              </li>
            ))}
          </ul>
        </section>
        <div className="it-stack">
          <section className="it-card">
            <h2>{t('आपको क्या करना है')}</h2>
            {tasks.length === 0 && <p className="it-empty">{t('अभी कुछ बाकी नहीं है।')}</p>}
            <ul className="it-tasks">
              {tasks.map(({ text, href, count: many, isUrgent }) => (
                <li key={text}>
                  <a href={href} className={isUrgent ? 'it-tasks__urgent' : undefined}>
                    <span>{t(text)}</span>
                    {many !== undefined && <b>{many}</b>}
                  </a>
                </li>
              ))}
            </ul>
          </section>
          {unfinished.length > 0 && (
            <section className="it-card it-card--warn">
              <h2>{t('जानकारी अधूरी है')}</h2>
              <ul className="it-tasks">
                {unfinished.map((story) => (
                  <li key={story.id}>
                    <a href={`${STORIES}/${story.id}`}>
                      <span>
                        {story.headline}
                        <small>
                          {[
                            lacksPhoto(story) && t('मुख्य फ़ोटो'),
                            !story.summary && t('सारांश'),
                            !idOf(story.section) && (language === 'en' ? sayOne('सेक्शन') : 'सेक्शन'),
                          ]
                            .filter(Boolean)
                            .join(', ')}{' '}
                          {t('बाकी')}
                        </small>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  )
}
