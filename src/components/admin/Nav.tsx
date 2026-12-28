import type { Payload, TypedUser } from 'payload'

import { atLeast, roleOf } from '../../access/roles'
import { countStories } from '../../admin/count'
import { NEW_STORY, storyList } from '../../admin/links'
import { adminLanguage, say } from '../../admin/words'
import { NavFrame, type NavGroup, type NavItem } from './NavFrame'

type Props = {
  payload: Payload
  user?: TypedUser | null
  i18n: { language: string }
  visibleEntities: { collections: string[]; globals: string[] }
}

/** The menu at the side, in the order of the daily work. Everybody sees only what they may use. */
export async function Nav({ payload, user, i18n, visibleEntities }: Props) {
  if (!user || !roleOf(user)) return null
  const language = adminLanguage(i18n.language)
  const t = (text: string) => say(text, language)
  const isDesk = atLeast(user, 'sub_editor')
  const waiting = await countStories(payload, user, { workflow: { equals: 'in_review' } })

  const list = (slug: string, label: string, icon = slug): NavItem[] =>
    visibleEntities.collections.includes(slug)
      ? [{ id: `nav-${slug}`, label: t(label), href: `/admin/collections/${slug}`, icon }]
      : []
  const page = (slug: string, label: string, icon = slug): NavItem[] =>
    visibleEntities.globals.includes(slug)
      ? [{ id: `nav-global-${slug}`, label: t(label), href: `/admin/globals/${slug}`, icon }]
      : []

  const groups: NavGroup[] = [
    {
      label: t('खबरें'),
      items: [
        { id: 'nav-articles', label: t('सभी खबरें'), href: storyList('all'), icon: 'articles' },
        {
          id: 'nav-mine',
          label: t('मेरे ड्राफ़्ट'),
          href: storyList('mine', { user: user.id }),
          icon: 'draft',
        },
        {
          id: 'nav-review',
          label: t(isDesk ? 'समीक्षा के लिए' : 'समीक्षा में भेजी हुई'),
          href: storyList('in_review'),
          icon: 'review',
          count: waiting,
        },
        { id: 'nav-scheduled', label: t('शेड्यूल'), href: storyList('scheduled'), icon: 'scheduled' },
        {
          id: 'nav-published',
          label: t('प्रकाशित'),
          href: storyList('published'),
          icon: 'published',
        },
      ],
    },
    {
      label: t('वेबसाइट'),
      items: [
        ...page('homepage', 'होमपेज'),
        ...page('breaking-news', 'ब्रेकिंग न्यूज़'),
        ...page('menu', 'मेन्यू'),
        ...page('footer', 'फ़ुटर'),
        ...list('pages', 'पेज'),
      ],
    },
    { label: t('मीडिया'), items: [...list('media', 'फ़ोटो'), ...list('documents', 'दस्तावेज़ (PDF)')] },
    {
      label: t('व्यवस्था'),
      items: [
        ...list('sections', 'सेक्शन'),
        ...list('districts', 'ज़िले'),
        ...list('topics', 'विषय'),
        ...list('authors', 'रिपोर्टर और लेखक'),
      ],
    },
    {
      label: t('पाठक'),
      items: [
        ...list('contact-messages', 'पाठकों के संदेश'),
        ...list('newsletters', 'न्यूज़लेटर'),
        ...list('subscribers', 'न्यूज़लेटर पाठक'),
      ],
    },
    {
      label: t('सेटिंग्स'),
      items: [
        ...list('users', 'यूज़र'),
        ...list('redirects', 'रीडायरेक्ट'),
        ...list('ads', 'विज्ञापन'),
        ...list('ad-slots', 'Google विज्ञापन'),
        ...page('reader-support', 'पाठकों का सहयोग'),
        ...page('site-settings', 'साइट सेटिंग्स'),
        ...list('audit-log', 'गतिविधि'),
      ],
    },
  ]
  return (
    <NavFrame
      home={{ id: 'nav-dashboard', label: t('डैशबोर्ड'), href: '/admin', icon: 'dashboard' }}
      guide={{ id: 'nav-guide', label: t('ऑनबोर्डिंग गाइड'), href: '/admin/guide', icon: 'guide' }}
      groups={groups.filter(({ items }) => items.length)}
      write={{ label: t('नई खबर लिखें'), href: NEW_STORY }}
      account={{ name: user.name, label: t('मेरा अकाउंट') }}
      logout={t('लॉगआउट')}
      close={t('मेन्यू बंद करें')}
    />
  )
}
