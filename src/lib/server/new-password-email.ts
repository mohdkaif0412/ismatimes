import { env } from '../../env'

export const NEW_PASSWORD_SUBJECT = 'ISMA TIMES: नया पासवर्ड / New password'

/** In both languages, because the server does not know which one this person reads. */
export function newPasswordEmail(token: string): string {
  const link = `${env.SITE_URL}/admin/new-password/${token}`
  return `<p>नया पासवर्ड बनाने के लिए यह लिंक खोलें। लिंक एक घंटे तक चलता है।<br>
Open this link to choose a new password. It works for one hour.</p>
<p><a href="${link}">${link}</a></p>
<p>आपने नहीं माँगा? तो कुछ न करें, आपका पासवर्ड वही रहेगा।<br>
Not you? Then do nothing. Your password stays the same.</p>`
}
