import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const nextConfig: NextConfig = {
  // Public pages end in "/", /admin and /api do not. src/proxy.ts applies that rule.
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  turbopack: {
    root: path.dirname(fileURLToPath(import.meta.url)),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
