import { say, type AdminLanguage } from '../../admin/words'
import { backupProblem, megabytes, readBackups } from '../../lib/server/backups'
import { keep } from '../../lib/server/keep'
import { within } from '../../lib/server/time-limits'
import { shortTime } from '../../lib/time'

/** One quiet line for admins: when the newest backup was made. Nothing without cloud storage. */
export async function BackupNote({ language }: { language: AdminLanguage }) {
  const t = (text: string) => say(text, language)
  let backups
  try {
    backups = await keep('backups', 300, () => within(4000, readBackups()))
  } catch {
    return <p className="it-note">{t('बैकअप की जानकारी अभी नहीं मिली।')}</p>
  }
  if (!backups) return null
  const [newest] = backups
  const isBad = backupProblem(backups, new Date()) !== null
  return (
    <p className="it-note" role={isBad ? 'alert' : undefined}>
      {t('सबसे नया बैकअप')}:{' '}
      {newest
        ? `${shortTime(newest.time.toISOString(), language)}, ${megabytes(newest.bytes)}`
        : t('कोई नहीं')}
      {isBad && <strong> {t('बैकअप में गड़बड़ है। डेवलपर को बताएँ।')}</strong>}
    </p>
  )
}
