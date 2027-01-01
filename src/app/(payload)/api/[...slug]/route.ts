/* THIS FILE WAS GENERATED AUTOMATICALLY BY PAYLOAD. */
/* DO NOT MODIFY IT BECAUSE IT COULD BE REWRITTEN AT ANY TIME. */
import config from '@payload-config'
import '@payloadcms/next/css'
import {
  REST_DELETE,
  REST_GET,
  REST_OPTIONS,
  REST_PATCH,
  REST_POST,
  REST_PUT,
} from '@payloadcms/next/routes'

export const GET = REST_GET(config)
export const POST = REST_POST(config)
export const DELETE = REST_DELETE(config)
export const PATCH = REST_PATCH(config)
export const PUT = REST_PUT(config)
export const OPTIONS = REST_OPTIONS(config)

/**
 * Link previews and link checkers first ask whether a photo exists, without downloading it.
 * Payload has no answer for that and says 404, so the answer of GET is used, without its content.
 */
export const HEAD: typeof GET = async (request, context) => {
  const { body, status, headers } = await GET(
    new Request(request.url, { headers: request.headers, signal: request.signal }),
    context,
  )
  await body?.cancel()
  return new Response(null, { status, headers })
}
