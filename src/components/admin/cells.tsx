import type { DefaultServerCellComponentProps, PayloadRequest } from 'payload'

import { STORIES } from '../../admin/links'
import { adminLanguage, say } from '../../admin/words'
import { articlePath } from '../../lib/paths'
import { idOf } from '../../lib/relation'
import type { Article } from '../../payload-types'
import { publishProblems } from '../../workflow/article-hooks'
import { STAGE_LABELS, stageOf } from '../../workflow/rules'

type Cell = DefaultServerCellComponentProps
type ListCell = Cell & { req?: PayloadRequest }

const PARTS: Record<string, string> = {
  headline: 'हेडलाइन',
  summary: 'सारांश',
  body: 'पूरी खबर',
  label: 'लेबल',
  authors: 'रिपोर्टर',
  section: 'सेक्शन',
  leadImage: 'मुख्य फ़ोटो',
  district: 'ज़िला',
  language: 'भाषा',
  translation: 'अनुवाद',
}

/** What stops this story from being published, by the same rules that the server uses. */
async function missingIn(id: number, payload: Cell['payload'], req?: PayloadRequest) {
  const story = await payload.findByID({
    collection: 'articles',
    id,
    draft: true,
    depth: 0,
    disableErrors: true,
    req,
  })
  if (!story) return []
  const problems = await publishProblems(story as Article, payload, req as PayloadRequest)
  const names = problems.map(({ path }) =>
    path === 'headline' && story.headline?.trim()
      ? 'नई हेडलाइन'
      : (PARTS[path] ?? 'संवेदनशील जाँच सूची'),
  )
  return [...new Set(names)]
}

/** A small photo, the headline, and what people do most: edit, preview, view on the site. */
export async function HeadlineCell({ rowData, payload, i18n, req }: ListCell) {
  const t = (text: string) => say(text, adminLanguage(i18n.language))
  const { id, headline, slug, language, leadImage } = rowData as Record<string, never>
  const stage = stageOf(rowData)
  const isLive = stage === 'published' || stage === 'corrected'
  const isWaiting = stage === 'draft' || stage === 'in_review' || stage === 'scheduled'
  const [photo, missing] = await Promise.all([
    readThumb(payload, idOf(leadImage)),
    isWaiting ? missingIn(id, payload, req) : null,
  ])
  return (
    <div className="it-story-cell">
      <Thumb src={photo} />
      <div>
        <a href={`${STORIES}/${id}`} className="it-story-cell__title">
          {headline || t('बिना हेडलाइन')}
        </a>
        <p>
          <a href={`${STORIES}/${id}`}>{t('बदलें')}</a>
          <a href={`/preview/${id}/`} target="_blank" rel="noreferrer">
            {t('प्रीव्यू')}
          </a>
          {isLive && slug && (
            <a href={articlePath({ slug, language })} target="_blank" rel="noreferrer">
              {t('वेबसाइट पर देखें')}
            </a>
          )}
        </p>
        {missing && (
          <small className={missing.length ? 'it-story-cell__todo' : 'it-story-cell__ready'}>
            {missing.length
              ? `${t('अभी बाकी है')}: ${missing.map(t).join(', ')}`
              : t('छपने के लिए तैयार')}
          </small>
        )}
      </div>
    </div>
  )
}

export const Thumb = ({ src }: { src: string | null }) =>
  src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={84} height={56} loading="lazy" className="it-thumb" />
  ) : (
    <span className="it-thumb it-thumb--none" aria-hidden="true" />
  )

export async function readThumb(payload: Cell['payload'], id: number | null) {
  if (!id) return null
  const { rows } = await payload.db.pool.query<{ url: string | null }>(
    'select sizes_webp480_url as url from media where id = $1',
    [id],
  )
  const url = rows[0]?.url
  return url ? (URL.canParse(url) ? new URL(url).pathname : url) : null
}

export function StageCell({ rowData, i18n }: Cell) {
  const stage = stageOf(rowData)
  return (
    <strong className={`stage stage--${stage}`}>
      {say(STAGE_LABELS[stage], adminLanguage(i18n.language))}
    </strong>
  )
}

/** For photos: the text, or a clear warning that it is missing. */
export function NeededCell({ cellData, field, i18n }: Cell) {
  const name = 'name' in field ? field.name : ''
  if (typeof cellData === 'string' && cellData.trim()) return <span>{cellData}</span>
  return (
    <span className="it-missing">
      {say(name === 'credit' ? 'क्रेडिट नहीं लिखा' : 'विवरण नहीं लिखा', adminLanguage(i18n.language))}
    </span>
  )
}
