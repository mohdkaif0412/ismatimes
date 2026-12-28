import { DefaultTemplate } from '@payloadcms/next/templates'
import type { AdminViewServerProps, Payload, TypedUser } from 'payload'

import { ROLE_LABELS, roleOf } from '../../access/roles'
import { GUIDE_KEY, guidesFor, inLanguage, type GuideProgress } from '../../admin/guides'
import { adminLanguage, say } from '../../admin/words'
import { GuideCards } from './GuideCards'

export async function readGuideProgress(payload: Payload, user: TypedUser): Promise<GuideProgress> {
  const { docs } = await payload.find({
    collection: 'payload-preferences',
    where: {
      and: [
        { key: { equals: GUIDE_KEY } },
        { 'user.value': { equals: user.id } },
        { 'user.relationTo': { equals: 'users' } },
      ],
    },
    limit: 1,
    depth: 0,
  })
  return (docs[0]?.value as GuideProgress | undefined) ?? {}
}

/** "Onboarding guide" in the menu: every guide that fits the role of this person. */
export async function GuidePage({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  const { payload, user, i18n } = req
  const role = roleOf(user)
  if (!user || !role) return null
  const language = adminLanguage(i18n.language)
  const t = (text: string) => say(text, language)
  const { done = [] } = await readGuideProgress(payload, user)
  return (
    <DefaultTemplate
      {...{ i18n, locale, params, payload, permissions, searchParams, visibleEntities }}
      user={user}
      // The buttons at the top: view website, colours, language.
      viewActions={payload.config.admin.components?.actions}
    >
      <div className="it-dash">
        <header className="it-dash__top">
          <div>
            <p>
              {t('आपकी भूमिका')}: {t(ROLE_LABELS[role])}
            </p>
            <h1>{t('ऑनबोर्डिंग गाइड')}</h1>
            <p>{t('कोई काम चुनें। गाइड असली पेज पर एक-एक कदम दिखाएगी। कुछ छपेगा या बदलेगा नहीं।')}</p>
          </div>
        </header>
        <GuideCards
          start={t('शुरू करें')}
          again={t('फिर देखें')}
          cards={guidesFor(user).map(({ id, icon, title, about, steps }) => ({
            id,
            icon,
            title: inLanguage(title, language),
            about: inLanguage(about, language),
            steps: `${steps.length} ${t('कदम')}`,
            done: done.includes(id) ? t('देख ली') : '',
          }))}
        />
      </div>
    </DefaultTemplate>
  )
}
