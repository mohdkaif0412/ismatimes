/** Google's own list for Tag Manager and Analytics, plus the hosts its ads come from. */
const GOOGLE_SCRIPTS =
  'https://*.googletagmanager.com https://*.google-analytics.com https://*.googlesyndication.com https://*.googletagservices.com https://*.doubleclick.net https://*.google.com https://*.gstatic.com https://*.adtrafficquality.google'
const GOOGLE_FRAMES =
  'https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.googletagmanager.com https://*.adtrafficquality.google'

type Options = { isLiveSite: boolean; isDev: boolean; area: 'public' | 'newsroom' }

/**
 * Which outside addresses a page may use. Pages are made in advance, so scripts written inside the
 * page cannot carry a one-time code. That is why 'unsafe-inline' is needed. Imported text can still
 * not add a script: stories are stored as data, never as HTML.
 */
export function contentPolicy({ isLiveSite, isDev, area }: Options): string {
  const google = isLiveSite && area === 'public'
  const rules: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': [
      "'self'",
      "'unsafe-inline'",
      ...(isDev ? ["'unsafe-eval'"] : []),
      ...(google ? [GOOGLE_SCRIPTS] : []),
    ],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', ...(google ? ['https:'] : [])],
    'font-src': ["'self'", 'data:'],
    'connect-src': [
      "'self'",
      ...(isDev ? ['ws:'] : []),
      ...(google ? [GOOGLE_SCRIPTS, 'https://*.g.doubleclick.net'] : []),
    ],
    'frame-src': ["'self'", 'https://www.youtube-nocookie.com', ...(google ? [GOOGLE_FRAMES] : [])],
    'worker-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'self'"],
    ...(isLiveSite && { 'upgrade-insecure-requests': [] }),
  }
  return Object.entries(rules)
    .map(([name, values]) => [name, ...values].join(' '))
    .join('; ')
}

export const securityHeaders = (options: Options) => [
  { key: 'Content-Security-Policy', value: contentPolicy(options) },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  ...(options.isLiveSite
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
    : []),
]
