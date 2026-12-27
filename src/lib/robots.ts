import type { Metadata } from 'next'

import { env } from '@/env'

/** Only the live site may appear in search engines. */
export const robots: Metadata['robots'] =
  env.APP_ENV === 'production' ? undefined : { index: false, follow: false }
