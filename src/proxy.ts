import { NextResponse, type NextRequest } from 'next/server'

/** Sends public pages without a final slash to the address with one: /about-us -> /about-us/ */
export function proxy(request: NextRequest) {
  const url = new URL(request.url)
  if (url.pathname.endsWith('/')) return NextResponse.next()

  // Changing only the path keeps the visitor on this site, even for odd paths like //example.com
  url.pathname = `${url.pathname}/`
  return NextResponse.redirect(url, 308)
}

export const config = {
  // Skips the newsroom, API, health check, Next.js files, and anything with a file ending.
  matcher: ['/((?!(?:admin|api|healthz|_next|\\.well-known)(?:/|$)|.*\\.[A-Za-z0-9]+$).*)'],
}
