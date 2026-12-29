import { z } from 'zod'

/** An empty line in .env means "not set". */
const optional = z
  .string()
  .optional()
  .transform((value) => value || undefined)

const S3_NAMES = [
  'S3_ENDPOINT',
  'S3_REGION',
  'S3_BUCKET',
  'S3_ACCESS_KEY_ID',
  'S3_SECRET_ACCESS_KEY',
] as const

const MAIL_NAMES = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM'] as const
const CLOUDFLARE_NAMES = ['CLOUDFLARE_ZONE_ID', 'CLOUDFLARE_API_TOKEN'] as const

const schema = z
  .object({
    APP_ENV: z.enum(['development', 'staging', 'production']),
    SITE_URL: z
      .url({ protocol: /^https?$/ })
      .refine((value) => !value.endsWith('/'), 'must not end with a slash'),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\/.+/, 'must start with postgres://'),
    PAYLOAD_SECRET: z.string().min(32, 'must have at least 32 characters'),
    /** Only while the main key is being changed: the earlier one. See docs/DEPLOY.md. */
    PAYLOAD_SECRET_BEFORE: optional.refine(
      (value) => !value || value.length >= 32,
      'must have at least 32 characters',
    ),
    /** Photos on this computer. Used only while there is no S3 storage. */
    UPLOAD_DIR: z.string().min(1).default('uploads'),
    S3_ENDPOINT: optional,
    S3_REGION: optional,
    S3_BUCKET: optional,
    S3_ACCESS_KEY_ID: optional,
    S3_SECRET_ACCESS_KEY: optional,
    SMTP_HOST: optional,
    SMTP_PORT: optional.refine((value) => !value || /^\d{2,5}$/.test(value), 'must be a number'),
    SMTP_USER: optional,
    SMTP_PASS: optional,
    MAIL_FROM: optional.refine((value) => !value || /^\S+@\S+$/.test(value), 'must be an email'),
    /** Gets an email when something breaks on the server. */
    ALERT_EMAIL: optional,
    CLOUDFLARE_ZONE_ID: optional,
    CLOUDFLARE_API_TOKEN: optional,
    /** Tells Bing and others about new and changed stories. Works only on the live site. */
    INDEXNOW_KEY: optional.refine(
      (value) => !value || /^[A-Za-z0-9-]{8,128}$/.test(value),
      'must have 8 to 128 letters, numbers or dashes',
    ),
  })
  .refine((env) => env.APP_ENV === 'development' || env.SITE_URL.startsWith('https://'), {
    path: ['SITE_URL'],
    message: 'must use https in staging and production',
  })
  .superRefine((env, context) => {
    // Photo storage: all five settings or none. On a real server it is required.
    const missing = S3_NAMES.filter((name) => !env[name])
    const isRequired = env.APP_ENV !== 'development' || missing.length < S3_NAMES.length
    if (isRequired) {
      for (const name of missing) context.addIssue({ code: 'custom', path: [name], message: '' })
    }
    // Email and Cloudflare are optional, but half a setup would fail silently later.
    for (const names of [MAIL_NAMES, CLOUDFLARE_NAMES]) {
      const empty = names.filter((name) => !env[name])
      if (empty.length === names.length) continue
      for (const name of empty) context.addIssue({ code: 'custom', path: [name], message: '' })
    }
  })

export type Env = z.infer<typeof schema>

/** Reads the settings, or throws one message that lists every problem. Never prints values. */
export function readEnv(source: Record<string, string | undefined>): Env {
  const result = schema.safeParse(source)
  if (result.success) return result.data

  const problems = result.error.issues.map((issue) => {
    const name = issue.path.join('.')
    return `  - ${name}: ${source[name] ? issue.message : 'is missing'}`
  })
  throw new Error(`The site cannot start. Fix these settings in .env:\n${problems.join('\n')}`)
}

export const env = readEnv(process.env)
