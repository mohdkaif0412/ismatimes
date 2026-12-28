export type Embed = {
  platform: 'youtube' | 'x' | 'instagram' | 'facebook'
  id: string
  url: string
}

/** Accepts links from four websites only, and rebuilds the link so nothing extra passes through. */
export function parseEmbed(value: unknown): Embed | null {
  if (typeof value !== 'string' || !URL.canParse(value.trim())) return null
  const url = new URL(value.trim())
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null
  const host = url.hostname.replace(/^(www|m|mobile|web)\./, '')
  const path = url.pathname

  if (host === 'youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com') {
    const id =
      host === 'youtu.be'
        ? path.slice(1)
        : (path.match(/^\/(?:shorts|live|embed)\/([^/]+)\/?$/)?.[1] ??
          (path === '/watch' ? url.searchParams.get('v') : null))
    if (!id || !/^[\w-]{11}$/.test(id)) return null
    return { platform: 'youtube', id, url: `https://www.youtube.com/watch?v=${id}` }
  }
  if (host === 'x.com' || host === 'twitter.com') {
    const match = path.match(/^\/(\w{1,15})\/status\/(\d{1,20})(?:\/|$)/)
    return (
      match && { platform: 'x', id: match[2], url: `https://x.com/${match[1]}/status/${match[2]}` }
    )
  }
  if (host === 'instagram.com') {
    const match = path.match(/^\/(?:[\w.]+\/)?(p|reel|tv)\/([\w-]{5,40})\/?$/)
    return (
      match && {
        platform: 'instagram',
        id: match[2],
        url: `https://www.instagram.com/${match[1]}/${match[2]}/`,
      }
    )
  }
  if (host === 'facebook.com') {
    const page = path.match(/^\/([\w.-]+)\/(posts|videos)\/(?:[^/]+\/)?([\w.]+)\/?$/)
    if (page) {
      return {
        platform: 'facebook',
        id: page[3],
        url: `https://www.facebook.com/${page[1]}/${page[2]}/${page[3]}`,
      }
    }
    const reel = path.match(/^\/reel\/(\d+)\/?$/)
    const id = reel?.[1] ?? (/^\/watch\/?$/.test(path) ? url.searchParams.get('v') : null)
    if (!id || !/^\d+$/.test(id)) return null
    return {
      platform: 'facebook',
      id,
      url: reel ? `https://www.facebook.com/reel/${id}` : `https://www.facebook.com/watch/?v=${id}`,
    }
  }
  return null
}

/** The first YouTube video in a story, so that video lists can find it quickly. */
export function firstVideo(
  body: { root: { children: unknown[] } } | null | undefined,
): { id: string; upright: boolean } | null {
  for (const node of body?.root.children ?? []) {
    const fields = (node as { fields?: { blockType?: string; url?: unknown; upright?: unknown } })
      .fields
    const embed = fields?.blockType === 'embed' ? parseEmbed(fields.url) : null
    if (embed?.platform === 'youtube') return { id: embed.id, upright: isUpright(fields!) }
  }
  return null
}

/** An editor's tick, or a link to YouTube Shorts, where every video is upright. */
export const isUpright = ({ url, upright }: Record<string, unknown>) =>
  Boolean(upright) || (typeof url === 'string' && /youtube\.com\/shorts\//.test(url))
