import Image from 'next/image'

import { adminLanguage, say } from '../../admin/words'

type Props = { i18n?: { language?: string } }

/** The login page: the logo as it is, and a greeting. */
export function Logo({ i18n }: Props) {
  return (
    <div className="it-login">
      <Image src="/brand/logo-192.webp" alt="ISMA TIMES" width={116} height={120} unoptimized />
      <p>{say('न्यूज़रूम में आपका स्वागत है', adminLanguage(i18n?.language))}</p>
    </div>
  )
}

export function Icon() {
  return <Image src="/brand/icon.png" alt="" width={24} height={24} unoptimized />
}

export function NavTop() {
  return (
    // A plain link works for every part of the panel.
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a href="/admin" className="it-nav-top">
      <Image src="/brand/icon.png" alt="" width={32} height={32} unoptimized />
      <span>ISMA TIMES</span>
    </a>
  )
}
