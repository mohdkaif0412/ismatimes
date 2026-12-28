import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { securityHeaders } from './src/lib/security-headers'

const nextConfig: NextConfig = {
  // Public pages end in "/", /admin and /api do not. src/proxy.ts applies that rule.
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  // A copy older than a minute may be shown for four more minutes while a new one is made.
  expireTime: 300,
  // The public proof file for IndexNow, for example /0123abcd.txt
  rewrites: async () => [
    { source: '/:key([A-Za-z0-9-]{8,128}).txt', destination: '/api/indexnow-key/:key' },
  ],
  headers: async () => {
    const site = {
      isLiveSite: process.env.APP_ENV === 'production',
      isDev: process.env.NODE_ENV === 'development',
    }
    return [
      { source: '/:path*', headers: securityHeaders({ ...site, area: 'public' }) },
      {
        source: '/admin/:path*',
        headers: [
          ...securityHeaders({ ...site, area: 'newsroom' }),
          { key: 'X-Robots-Tag', value: 'noindex' },
        ],
      },
      // The browser asks for these every time, so a mistake in them can always be corrected.
      ...['/sw.js', '/offline.html', '/manifest.webmanifest'].map((source) => ({
        source,
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      })),
      {
        source: '/brand/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }],
      },
    ]
  },
  experimental: {
    // Without this the Hindi font rules are merged into the stylesheet of English pages, which then
    // download 100 KB of Hindi fonts they do not use. A test in home.spec.ts guards it.
    cssChunking: { type: 'graph', requestCost: 0 },
  },
  turbopack: {
    root: path.dirname(fileURLToPath(import.meta.url)),
  },
}

const config = withPayload(nextConfig, { devBundleServerPackages: false })

export default {
  ...config,
  // Payload sends Critical-CH with every page. On a first visit Chrome then asks for the page twice,
  // which costs readers on slow phones half a second. Only the panel uses that header.
  headers: async () =>
    ((await config.headers?.()) ?? []).map((rule) =>
      rule.headers.some(({ key }) => key === 'Critical-CH')
        ? { ...rule, source: '/admin/:path*' }
        : rule,
    ),
} satisfies NextConfig
