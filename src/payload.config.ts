import { postgresAdapter } from '@payloadcms/db-postgres'
import { s3Storage } from '@payloadcms/storage-s3'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildConfig } from 'payload'
import sharp from 'sharp'

import { atLeast } from './access/roles'
import { Ads, AdSlots } from './collections/Ads'
import { Articles } from './collections/Articles'
import { Authors } from './collections/Authors'
import { Documents, Media } from './collections/Files'
import { AuditLog, ContactMessages, Pages, Redirects, Subscribers } from './collections/Operations'
import { OldSite } from './collections/OldSite'
import { Newsletters } from './collections/Newsletters'
import { Districts, Sections, Topics } from './collections/Taxonomy'
import { Users } from './collections/Users'
import { env } from './env'
import { storyEditor } from './fields/editor'
import { BreakingNews, Footer, Homepage, Menu, ReaderSupport, SiteSettings } from './globals'
import { mailAdapter } from './lib/server/mail'
import { NEWSROOM_QUEUE, publishScheduledTask } from './workflow/publish-scheduled'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const adminOnly = ({ req }: { req: { user?: unknown } }) => atLeast(req.user as never, 'admin')

export default buildConfig({
  serverURL: env.SITE_URL,
  secret: env.PAYLOAD_SECRET,
  admin: {
    user: Users.slug,
    theme: 'light',
    // The default would send a fingerprint of each email to gravatar.com.
    avatar: 'default',
    importMap: { baseDir: dirname },
    meta: { titleSuffix: ' | ISMA TIMES' },
    components: { beforeDashboard: ['/components/admin/Dashboard#Dashboard'] },
  },
  collections: [
    Articles,
    Authors,
    Sections,
    Districts,
    Topics,
    Media,
    Documents,
    Pages,
    Subscribers,
    Newsletters,
    ContactMessages,
    Users,
    Redirects,
    Ads,
    AdSlots,
    AuditLog,
    OldSite,
  ],
  bin: [
    { key: 'old-site', scriptPath: path.resolve(dirname, 'import/run.ts') },
    { key: 'search-list', scriptPath: path.resolve(dirname, 'site/search-list.ts') },
    { key: 'sample-data', scriptPath: path.resolve(dirname, 'samples/run.ts') },
  ],
  globals: [Homepage, BreakingNews, Menu, Footer, ReaderSupport, SiteSettings],
  editor: storyEditor,
  ...(mailAdapter && { email: mailAdapter }),
  db: postgresAdapter({
    pool: { connectionString: env.DATABASE_URL },
    migrationDir: path.resolve(dirname, 'migrations'),
    // Database changes happen only through migration files, on every computer.
    push: false,
  }),
  upload: { limits: { fileSize: 20 * 1024 * 1024 }, abortOnLimit: true },
  plugins: env.S3_BUCKET
    ? [
        s3Storage({
          bucket: env.S3_BUCKET,
          // Files are always served through the site, so originals stay private.
          collections: { media: true, documents: true },
          config: {
            endpoint: env.S3_ENDPOINT,
            region: env.S3_REGION,
            forcePathStyle: true,
            credentials: {
              accessKeyId: env.S3_ACCESS_KEY_ID!,
              secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
            },
          },
        }),
      ]
    : [],
  jobs: {
    tasks: [publishScheduledTask],
    // Checks three times a minute. Works only in the running website, not in scripts or tests.
    autoRun: [{ cron: '*/20 * * * * *', queue: NEWSROOM_QUEUE }],
    access: { run: adminOnly, queue: adminOnly, cancel: adminOnly },
  },
  // The site does not use GraphQL, so it stays closed.
  graphQL: { disable: true },
  telemetry: false,
  // Refused logins and incomplete forms are everyday events, not server errors.
  loggingLevels: { APIError: 'info', ValidationError: 'info' },
  // Tests cause many errors on purpose.
  ...(process.env.NODE_ENV === 'test' && { logger: { options: { level: 'silent' } } }),
  sharp,
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
})
