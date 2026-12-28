import { nodemailerAdapter } from '@payloadcms/email-nodemailer'

import { env } from '../../env'
import { MAIL_LIMITS } from './time-limits'

export const hasMail = Boolean(env.SMTP_HOST)
/** On your own computer emails are printed in the terminal, so forms can be tried there too. */
export const canSendMail = hasMail || env.APP_ENV === 'development'

export const mailAdapter = hasMail
  ? nodemailerAdapter({
      defaultFromAddress: env.MAIL_FROM!,
      defaultFromName: 'ISMA TIMES',
      // A mail server that is down must not stop the website from starting.
      skipVerify: true,
      transportOptions: {
        host: env.SMTP_HOST,
        port: Number(env.SMTP_PORT),
        secure: Number(env.SMTP_PORT) === 465,
        requireTLS: Number(env.SMTP_PORT) !== 465,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
        ...MAIL_LIMITS,
      },
    })
  : undefined

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`)

/** A plain email with our name on top. "body" must already be safe HTML. */
export const mailHtml = (body: string, footer = '') =>
  `<!doctype html><html><body style="margin:0;background:#f6f4ef;color:#141414;font:16px/1.7 'Noto Sans Devanagari',Arial,sans-serif">
<div style="max-width:600px;margin:0 auto;background:#fff;border-top:4px solid #9f2b2c;padding:24px">
<p style="font:600 22px/1.3 Georgia,serif;margin:0 0 20px">ISMA TIMES</p>${body}
${footer && `<p style="margin:32px 0 0;padding-top:16px;border-top:1px solid #dedad2;font-size:13px;color:#57534c">${footer}</p>`}
</div></body></html>`
