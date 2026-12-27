import type { Payload, TypedUser } from 'payload'

import { adminLanguage, say } from '../../admin/words'
import { StoryTabsBar } from './StoryTabsBar'

type Props = { payload: Payload; user?: TypedUser | null; i18n: { language: string } }

/** Above the list of stories: one tab for each status, and a choice of section. */
export async function StoryTabs({ payload, user, i18n }: Props) {
  if (!user) return null
  const language = adminLanguage(i18n.language)
  const t = (text: string) => say(text, language)
  const { docs } = await payload.find({
    collection: 'sections',
    sort: 'order',
    pagination: false,
    depth: 0,
  })
  return (
    <StoryTabsBar
      user={user.id}
      label={t('स्थिति')}
      tabs={[
        { filter: 'all', label: t('सभी') },
        { filter: 'mine', label: t('मेरे ड्राफ़्ट') },
        { filter: 'draft', label: t('ड्राफ़्ट') },
        { filter: 'in_review', label: t('समीक्षा') },
        { filter: 'scheduled', label: t('शेड्यूल') },
        { filter: 'published', label: t('प्रकाशित') },
      ]}
      sectionLabel={say('सेक्शन', language)}
      allSections={t('सभी सेक्शन')}
      sections={docs.map(({ id, name, nameEnglish }) => ({
        id: String(id),
        name: language === 'hi' ? name : nameEnglish,
      }))}
    />
  )
}
