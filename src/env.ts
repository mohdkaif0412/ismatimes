import { z } from 'zod'

const schema = z
  .object({
    APP_ENV: z.enum(['development', 'staging', 'production']),
    SITE_URL: z
      .url({ protocol: /^https?$/ })
      .refine((value) => !value.endsWith('/'), 'must not end with a slash'),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\/.+/, 'must start with postgres://'),
    PAYLOAD_SECRET: z.string().min(32, 'must have at least 32 characters'),
  })
  .refine((env) => env.APP_ENV === 'development' || env.SITE_URL.startsWith('https://'), {
    path: ['SITE_URL'],
    message: 'must use https in staging and production',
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
