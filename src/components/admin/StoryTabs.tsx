import type { Payload, TypedUser } from 'payload'

import { atLeast } from '../../access/roles'
import { adminLanguage, say } from '../../admin/words'
import { ORIGIN_IDS, ORIGINS } from '../../incoming/origins'
import { StoryTabsBar } from './StoryTabsBar'

type Props = { payload: Payload; user?: TypedUser | null; i18n: { language: string } }

/** Above the list of stories: one tab for each status, and a choice of section. */
export async function StoryTabs({ payload, user, i18n }: Props) {
  if (!user) return null
  const language = adminLanguage(i18n.language)
  const t = (text: string) => say(text, language)
  const isDesk = atLeast(user, 'sub_editor')
  const [{ docs }, settings] = await Promise.all([
    payload.find({ collection: 'sections', sort: 'order', pagination: false, depth: 0 }),
    payload.findGlobal({ slug: 'site-settings', depth: 0 }),
  ])
  const words = {
    added: t('नए ड्राफ़्ट'),
    some: t('नहीं आ सकीं, अगली बार फिर कोशिश होगी'),
    failed: t('सर्वर से जवाब नहीं आया। फिर कोशिश करें।'),
  }
  // A source that is switched off is not offered.
  const sources = ORIGIN_IDS.filter((id) => settings[ORIGINS[id].setting]).map((id) => ({
    id,
    name: ORIGINS[id].name,
  }))
  return (
    <StoryTabsBar
      user={user.id}
      label={t('स्थिति')}
      tabs={[
        { filter: 'all', label: t('सभी') },
        { filter: 'mine', label: t('मेरे ड्राफ़्ट') },
        { filter: 'draft', label: t('ड्राफ़्ट') },
        // Nobody wrote these, so reporters cannot open them.
        ...(isDesk
          ? [
              { filter: 'pib' as const, label: t('PIB से आई') },
              { filter: 'free' as const, label: t('मुफ़्त स्रोतों से आई') },
            ]
          : []),
        { filter: 'in_review', label: t('समीक्षा') },
        { filter: 'scheduled', label: t('शेड्यूल') },
        { filter: 'published', label: t('प्रकाशित') },
      ]}
      bring={
        isDesk
          ? {
              pib: {
                sources: [{ path: 'pib' }],
                words: {
                  ...words,
                  button: t('PIB की नई विज्ञप्तियाँ अभी लाएँ'),
                  busy: t('PIB से ला रहे हैं… एक मिनट तक लग सकता है'),
                  none: t('कोई नई विज्ञप्ति नहीं है।'),
                },
              },
              free: {
                sources: sources.map(({ id, name }) => ({ path: `bring/${id}`, name })),
                words: {
                  ...words,
                  button: t('नई खबरें अभी लाएँ'),
                  busy: t('ला रहे हैं… दो मिनट तक लग सकते हैं'),
                  none: t('कोई नई खबर नहीं है, या आज की सारी खबरें आ चुकी हैं।'),
                },
              },
            }
          : undefined
      }
      sources={sources}
      sourceLabel={t('स्रोत')}
      allSources={t('सभी स्रोत')}
      sectionLabel={say('सेक्शन', language)}
      allSections={t('सभी सेक्शन')}
      sections={docs.map(({ id, name, nameEnglish }) => ({
        id: String(id),
        name: language === 'hi' ? name : nameEnglish,
      }))}
    />
  )
}
