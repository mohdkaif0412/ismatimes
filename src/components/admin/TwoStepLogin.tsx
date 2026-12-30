import { RenderServerComponent } from '@payloadcms/ui/elements/RenderServerComponent'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import { getSafeRedirect } from 'payload/shared'

import { adminLanguage } from '../../admin/words'
import { Logo } from './Brand'
import { LanguageSwitch } from './HeaderActions'
import { TwoStepForm } from './TwoStepForm'

/** The login page of the panel, with room for the code of the authenticator app. */
export function LoginPage({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req } = initPageResult
  const { afterLogin } = req.payload.config.admin.components
  const next = getSafeRedirect({
    fallbackTo: '/admin',
    redirectTo: (searchParams?.redirect as string) ?? '',
  })
  if (req.user) redirect(next)
  return (
    <main className="it-login-page">
      <div className="login__brand">
        <Logo i18n={req.i18n} />
      </div>
      <TwoStepForm next={next} language={adminLanguage(req.i18n.language)} />
      {RenderServerComponent({
        Component: afterLogin,
        importMap: req.payload.importMap,
        serverProps: { i18n: req.i18n, params, payload: req.payload, searchParams },
      })}
    </main>
  )
}

/** The page behind the link in a "new password" email. It asks for the code too. */
export function ResetPage({ initPageResult, params }: AdminViewServerProps) {
  const { req } = initPageResult
  if (req.user) redirect('/admin/account')
  const segments = (params?.segments ?? []) as string[]
  // Payload puts its frame only around its own pages, so this page brings the same one.
  return (
    <section className="login template-minimal template-minimal--width-normal">
      <div className="template-minimal__wrap">
        <main className="it-login-page">
          <div className="login__brand">
            <Logo i18n={req.i18n} />
          </div>
          <TwoStepForm
            next="/admin"
            token={segments[1] ?? ''}
            language={adminLanguage(req.i18n.language)}
          />
          <LanguageSwitch />
        </main>
      </div>
    </section>
  )
}
