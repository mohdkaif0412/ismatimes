import { NextResponse, type NextRequest } from 'next/server'

const LANGUAGE_COOKIE = 'payload-lng'
const THEME_COOKIE = 'payload-theme'

/** The newsroom starts in English, whatever the browser's language, until a person chooses. */
function newsroom(request: NextRequest) {
  const keep = { path: '/', maxAge: 365 * 86_400, sameSite: 'lax' } as const
  const hasLanguage = request.cookies.has(LANGUAGE_COOKIE)
  const headers = new Headers(request.headers)
  if (!hasLanguage) headers.set('accept-language', 'en')
  // Light colours too, also on a computer that is set to dark.
  const hasTheme = request.cookies.has(THEME_COOKIE)
  if (!hasTheme) {
    const cookies = headers.get('cookie')
    headers.set('cookie', `${cookies ? `${cookies}; ` : ''}${THEME_COOKIE}=light`)
  }
  const response = NextResponse.next({ request: { headers } })
  if (!hasLanguage) response.cookies.set(LANGUAGE_COOKIE, 'en', keep)
  if (!hasTheme) response.cookies.set(THEME_COOKIE, 'light', keep)
  return response
}

/** Sends public pages without a final slash to the address with one: /about-us -> /about-us/ */
export function proxy(request: NextRequest) {
  const url = new URL(request.url)
  if (/^\/admin(\/|$)/.test(url.pathname)) return newsroom(request)
  if (url.pathname.endsWith('/')) return NextResponse.next()

  // Changing only the path keeps the visitor on this site, even for odd paths like //example.com
  url.pathname = `${url.pathname}/`
  return NextResponse.redirect(url, 308)
}

export const config = {
  // The first one skips the newsroom, API, health check, Next.js files, and anything with a file ending.
  matcher: [
    '/((?!(?:admin|api|healthz|_next|\\.well-known)(?:/|$)|.*\\.[A-Za-z0-9]+$).*)',
    '/admin/:path*',
  ],
}
