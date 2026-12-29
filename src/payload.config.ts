import { postgresAdapter } from '@payloadcms/db-postgres'
import { s3Storage } from '@payloadcms/storage-s3'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildConfig, defaultLoggerOptions } from 'payload'
import { en } from 'payload/i18n/en'
import sharp from 'sharp'

import { atLeast } from './access/roles'
import { bilingualCollections, bilingualGlobals, translateErrors } from './admin/bilingual'
import { hindiEditor, hindiPanel } from './admin/hindi'
import { Ads, AdSlots } from './collections/Ads'
import { Articles } from './collections/Articles'
import { Authors } from './collections/Authors'
import { Documents, Media } from './collections/Files'
import { AuditLog, ContactMessages, Pages, Redirects, Subscribers } from './collections/Operations'
import { OldSite } from './collections/OldSite'
import { Newsletters } from './collections/Newsletters'
import { SecondSteps } from './collections/SecondSteps'
import { Districts, Sections, Topics } from './collections/Taxonomy'
import { Users } from './collections/Users'
import { env } from './env'
import { storyEditor } from './fields/editor'
import { BreakingNews, Footer, Homepage, Menu, ReaderSupport, SiteSettings } from './globals'
import { log } from './lib/server/log'
import { mailAdapter } from './lib/server/mail'
import { withoutValues } from './lib/server/no-values'
import { databaseLimits } from './lib/server/time-limits'
import { secondStepEndpoints } from './workflow/two-step-login'
import { NEWSROOM_QUEUE, publishScheduledTask } from './workflow/publish-scheduled'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const adminOnly = ({ req }: { req: { user?: unknown } }) => atLeast(req.user as never, 'admin')

export default buildConfig({
  serverURL: env.SITE_URL,
  logger: {
    options: {
      hooks: {
        // No search words, names or emails in the log, also when a question to the database fails.
        // On a server its lines look like all others. See src/lib/server/log.ts.
        logMethod(things, write, number) {
          const all = things as unknown[]
          const errorOf = (thing: unknown) =>
            thing instanceof Error ? thing : (thing as { err?: unknown } | null)?.err
          for (const thing of all) withoutValues(errorOf(thing))
          if (process.env.NODE_ENV === 'production') {
            const words = all.flatMap((thing) =>
              typeof thing === 'string' ? thing : ((thing as { msg?: string } | null)?.msg ?? []),
            )
            const level = number >= 50 ? 'error' : number >= 40 ? 'warn' : 'info'
            return log(level, 'newsroom', words.join(' '), {
              error: all.map(errorOf).find(Boolean),
            })
          }
          write.apply(this, things)
        },
      },
    },
    destination: defaultLoggerOptions,
  },
  secret: env.PAYLOAD_SECRET,
  admin: {
    user: Users.slug,
    // Light until a person presses the theme button. See proxy.ts.
    theme: 'all',
    dateFormat: 'd MMM yyyy, h:mm a',
    // The default would send a fingerprint of each email to gravatar.com.
    avatar: 'default',
    importMap: { baseDir: dirname },
    meta: {
      titleSuffix: ' | ISMA TIMES',
      icons: [{ rel: 'icon', type: 'image/png', url: '/brand/icon.png' }],
    },
    components: {
      actions: ['/components/admin/HeaderActions#HeaderActions'],
      afterLogin: ['/components/admin/HeaderActions#LanguageSwitch'],
      graphics: { Logo: '/components/admin/Brand#Logo', Icon: '/components/admin/Brand#Icon' },
      providers: [
        '/components/admin/GuideTour#GuideProvider',
        '/components/admin/PasswordEye#PasswordEyes',
      ],
      Nav: '/components/admin/Nav#Nav',
      views: {
        dashboard: { Component: '/components/admin/Dashboard#Dashboard' },
        guide: { Component: '/components/admin/GuidePage#GuidePage', path: '/guide' },
        login: { Component: '/components/admin/TwoStepLogin#LoginPage', path: '/login' },
        // Payload does not let us change its own "/reset" page, which has no room for the code.
        newPassword: {
          Component: '/components/admin/TwoStepLogin#ResetPage',
          path: '/new-password',
        },
      },
    },
  },
  collections: bilingualCollections([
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
    SecondSteps,
  ]),
  endpoints: secondStepEndpoints,
  bin: [
    { key: 'old-site', scriptPath: path.resolve(dirname, 'import/run.ts') },
    { key: 'approved-lists', scriptPath: path.resolve(dirname, 'import/approved.ts') },
    { key: 'compare-sites', scriptPath: path.resolve(dirname, 'import/compare.ts') },
    { key: 'search-list', scriptPath: path.resolve(dirname, 'site/search-list.ts') },
    { key: 'photo-shapes', scriptPath: path.resolve(dirname, 'import/photo-shapes.ts') },
    { key: 'policy-pages', scriptPath: path.resolve(dirname, 'import/policy-pages.ts') },
    {
      key: 'second-step-reset',
      scriptPath: path.resolve(dirname, 'workflow/second-step-reset.ts'),
    },
    { key: 'sample-data', scriptPath: path.resolve(dirname, 'samples/run.ts') },
  ],
  globals: bilingualGlobals([Homepage, BreakingNews, Menu, Footer, ReaderSupport, SiteSettings]),
  // English unless a person chooses Hindi. See proxy.ts.
  i18n: {
    fallbackLanguage: 'en',
    supportedLanguages: { en, hi: hindiPanel } as never,
    translations: { hi: hindiEditor, en: { version: { publishChanges: 'Publish' } } } as never,
  },
  hooks: { afterError: [translateErrors] },
  editor: storyEditor,
  ...(mailAdapter && { email: mailAdapter }),
  db: postgresAdapter({
    pool: {
      connectionString: env.DATABASE_URL,
      ...databaseLimits(process.env.NEXT_RUNTIME, process.env.NEXT_PHASE),
    },
    migrationDir: path.resolve(dirname, 'migrations'),
    // Database changes happen only through migration files, on every computer.
    push: false,
  }),
  upload: { limits: { fileSize: 20 * 1024 * 1024 }, abortOnLimit: true },
  plugins: [
    s3Storage({
      enabled: Boolean(env.S3_BUCKET),
      // Keeps the database the same with and without cloud storage.
      alwaysInsertFields: true,
      bucket: env.S3_BUCKET ?? '',
      // Files are always served through the site, so originals stay private.
      collections: { media: true, documents: true },
      config: {
        endpoint: env.S3_ENDPOINT,
        region: env.S3_REGION,
        forcePathStyle: true,
        credentials: {
          accessKeyId: env.S3_ACCESS_KEY_ID ?? '',
          secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? '',
        },
      },
    }),
  ],
  jobs: {
    tasks: [publishScheduledTask],
    // Checks three times a minute. Works only in the running website, not in scripts or tests.
    autoRun: [{ cron: '*/20 * * * * *', queue: NEWSROOM_QUEUE }],
    access: { run: adminOnly, queue: adminOnly, cancel: adminOnly },
  },
  // The site does not use GraphQL, so it stays closed.
  graphQL: { disable: true },
  // Stories hold photos, writers and sections. Nothing of ours reads deeper than this.
  maxDepth: 2,
  telemetry: false,
  // Refused logins and incomplete forms are everyday events, not server errors.
  loggingLevels: { APIError: 'info', ValidationError: 'info' },
  // Tests cause many errors on purpose.
  ...(process.env.NODE_ENV === 'test' && { logger: { options: { level: 'silent' } } }),
  sharp,
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
})
