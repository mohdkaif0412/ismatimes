import { adminLanguage, say } from '../../admin/words'

type Props = { i18n?: { language?: string } }

const Tile = ({ className }: { className: string }) => (
  <span className={`it-tile-logo ${className}`}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/brand/symbol.webp" alt="" width={92} height={242} />
  </span>
)

/** The login page: symbol, name and a greeting. */
export function Logo({ i18n }: Props) {
  return (
    <div className="it-login">
      <Tile className="it-tile-logo--large" />
      <strong>ISMA TIMES</strong>
      <p>{say('न्यूज़रूम में आपका स्वागत है', adminLanguage(i18n?.language))}</p>
    </div>
  )
}

export const Icon = () => <Tile className="it-tile-logo--small" />
