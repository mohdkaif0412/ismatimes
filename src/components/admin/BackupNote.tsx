import { say, type AdminLanguage } from '../../admin/words'
import { backupProblem, megabytes, readBackup } from '../../lib/server/backups'
import { keep } from '../../lib/server/keep'
import { within } from '../../lib/server/time-limits'
import { shortTime } from '../../lib/time'

/** One quiet line for admins: when the newest backup was made. Nothing without cloud storage. */
export async function BackupNote({ language }: { language: AdminLanguage }) {
  const t = (text: string) => say(text, language)
  let backup
  try {
    backup = await keep('backup', 300, () => within(4000, readBackup()))
  } catch {
    return <p className="it-note">{t('बैकअप की जानकारी अभी नहीं मिली।')}</p>
  }
  if (!backup) return null
  const isBad = backupProblem(backup, new Date()) !== null
  return (
    <p className="it-note" role={isBad ? 'alert' : undefined}>
      {t('सबसे नया बैकअप')}:{' '}
      {backup === 'none'
        ? t('कोई नहीं')
        : `${shortTime(backup.time.toISOString(), language)}, ${megabytes(backup.bytes)}`}
      {isBad && <strong> {t('बैकअप में गड़बड़ है। डेवलपर को बताएँ।')}</strong>}
    </p>
  )
}
