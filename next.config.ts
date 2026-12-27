import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const nextConfig: NextConfig = {
  // Public pages end in "/", /admin and /api do not. src/proxy.ts applies that rule.
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  experimental: {
    // Without this the Hindi font rules are merged into the stylesheet of English pages, which then
    // download 100 KB of Hindi fonts they do not use. A test in home.spec.ts guards it.
    cssChunking: { type: 'graph', requestCost: 0 },
  },
  turbopack: {
    root: path.dirname(fileURLToPath(import.meta.url)),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
