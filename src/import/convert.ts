import { randomBytes } from 'node:crypto'
import { parseFragment, type DefaultTreeAdapterMap } from 'parse5'

import { parseEmbed } from '../lib/embeds'
import type { Article } from '../payload-types'

type Node = DefaultTreeAdapterMap['childNode']
type Element = DefaultTreeAdapterMap['element']
type Body = NonNullable<Article['body']>
type Out = { type: string; version: number; [key: string]: unknown }

const BOLD = 1
const ITALIC = 2
const SUPERSCRIPT = 64
/** Small writer portraits were 150px wide on the old site. */
const SMALL_WIDTH = 300

const isElement = (node: Node): node is Element => 'tagName' in node
const attr = (el: Element, name: string) => el.attrs.find((a) => a.name === name)?.value ?? ''
const hasClass = (el: Element, name: string) => attr(el, 'class').split(/\s+/).includes(name)
const tidy = (text: string) => text.replace(/\s+/g, ' ')

function* walk(nodes: Node[]): Generator<Element> {
  for (const node of nodes) {
    if (!isElement(node)) continue
    yield node
    yield* walk(node.childNodes)
  }
}
const find = (nodes: Node[], tag: string) => [...walk(nodes)].find((el) => el.tagName === tag)

/** Not text that a reader sees as part of the story: scripts, and tweets that X shows itself. */
const isSilent = (el: Element) =>
  ['script', 'style', 'iframe', 'noscript'].includes(el.tagName) || hasClass(el, 'twitter-tweet')

/** The text a reader sees. <br> and the end of a paragraph become a new line. */
function textOf(nodes: Node[]): string {
  let text = ''
  for (const node of nodes) {
    if ('value' in node) text += node.value.replace(/\s+/g, ' ')
    else if (isElement(node) && !isSilent(node)) {
      if (node.tagName === 'br') text += '\n'
      else if (/^(td|th)$/.test(node.tagName)) text += `${textOf(node.childNodes)}\t`
      else if (/^(p|h\d|li|div|figure|figcaption|tr|pre|blockquote)$/.test(node.tagName))
        text += `\n${textOf(node.childNodes)}\n`
      else text += textOf(node.childNodes)
    }
  }
  return text
}
const parse = (html: string) => parseFragment(html).childNodes

export const linesOf = (html: string) =>
  textOf(parse(html))
    .split('\n')
    .map((line) => tidy(line).trim())
    .filter(Boolean)
export const plainText = (html: string) => linesOf(html).join(' ')

/** The WordPress number of the photo in an <img>. */
export function photoId(img: Element): number | null {
  const match = `${attr(img, 'class')} data-id-${attr(img, 'data-id')}`.match(
    /(?:wp-image|data-id)-(\d+)/,
  )
  return match ? Number(match[1]) : null
}
export const photoIds = (html: string) =>
  [...walk(parse(html))].filter((el) => el.tagName === 'img').map(photoId)

const base = { version: 1, format: '', indent: 0, direction: 'ltr' }
const textNode = (text: string, format: number): Out => ({
  type: 'text',
  version: 1,
  text,
  format,
  style: '',
  mode: 'normal',
  detail: 0,
})
const block = (blockType: string, fields: object): Out => ({
  type: 'block',
  version: 2,
  format: '',
  fields: { id: randomBytes(12).toString('hex'), blockType, blockName: '', ...fields },
})
const paragraph = (children: Out[]): Out => ({
  type: 'paragraph',
  ...base,
  textFormat: 0,
  textStyle: '',
  children,
})

function safeLink(href: string): string | null {
  if (!URL.canParse(href.trim())) return null
  const url = new URL(href.trim())
  return ['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol) ? url.href : null
}

/** Removes spaces and empty lines at both ends. */
function trimEnds(nodes: Out[]): Out[] {
  const list = [...nodes]
  for (const end of ['start', 'end'] as const) {
    for (;;) {
      const index = end === 'start' ? 0 : list.length - 1
      const node = list[index]
      if (!node) break
      if (node.type === 'text') {
        const text = node.text as string
        const cut = end === 'start' ? text.trimStart() : text.trimEnd()
        if (cut) {
          list[index] = { ...node, text: cut }
          break
        }
      } else if (node.type !== 'linebreak') break
      list.splice(index, 1)
    }
  }
  return list
}

export type Converted = { body: Body | null; notes: string[] }

/**
 * Turns an old WordPress story into our own format, without changing a word.
 * photo() gives our own number for a WordPress photo, or null if it could not be copied.
 */
export function convertBody(
  html: string,
  photo: (oldId: number) => number | null,
  leadPhoto?: number,
): Converted {
  const notes: string[] = []
  const out: Out[] = []

  const imageBlock = (img: Element, caption = ''): Out | null => {
    const oldId = photoId(img)
    if (oldId !== null && oldId === leadPhoto && !caption) {
      notes.push('Main photo was repeated in the text: shown once')
      return null
    }
    const image = oldId === null ? null : photo(oldId)
    if (image === null) {
      notes.push(`PROBLEM: photo not copied: ${attr(img, 'src')}`)
      return null
    }
    const shown = Number(attr(img, 'style').match(/(?:^|;)\s*width:\s*(\d+)px/)?.[1] ?? Infinity)
    return block('image', { image, ...(caption && { caption }), small: shown <= SMALL_WIDTH })
  }

  /** Splits a line into text and photos, because our photos stand between paragraphs. */
  function inline(nodes: Node[], format = 0): { text: Out[]; images: Out[] }[] {
    const parts: { text: Out[]; images: Out[] }[] = [{ text: [], images: [] }]
    const current = () => parts[parts.length - 1]
    for (const node of nodes) {
      if ('value' in node) {
        const text = tidy(node.value)
        if (text) current().text.push(textNode(text, format))
        continue
      }
      if (!isElement(node) || isSilent(node)) continue
      const { tagName, childNodes } = node
      if (tagName === 'br') current().text.push({ type: 'linebreak', version: 1 })
      else if (tagName === 'img') {
        const image = imageBlock(node)
        if (image) current().images.push(image)
        parts.push({ text: [], images: [] })
      } else {
        const next =
          format |
          (tagName === 'strong' || tagName === 'b' ? BOLD : 0) |
          (tagName === 'em' || tagName === 'i' ? ITALIC : 0) |
          (tagName === 'sup' ? SUPERSCRIPT : 0)
        const url = tagName === 'a' ? safeLink(attr(node, 'href')) : null
        for (const [index, part] of inline(childNodes, next).entries()) {
          if (index > 0) parts.push({ text: [], images: [] })
          const linked = url && part.text.some((item) => item.type === 'text')
          current().text.push(
            ...(linked
              ? [
                  {
                    type: 'link',
                    ...base,
                    version: 3,
                    id: randomBytes(12).toString('hex'),
                    fields: { linkType: 'custom', url, newTab: false },
                    children: part.text,
                  },
                ]
              : part.text),
          )
          current().images.push(...part.images)
        }
      }
    }
    return parts
  }

  const textBlock = (nodes: Node[], wrap: (children: Out[]) => Out, format = 0) => {
    for (const { text, images } of inline(nodes, format)) {
      const children = trimEnds(text)
      if (children.length) out.push(wrap(children))
      out.push(...images)
    }
  }

  function list(el: Element, late: Out[]): Out {
    const items: Out[] = []
    const add = (children: Out[]) =>
      items.push({ type: 'listitem', ...base, value: items.length + 1, children })
    for (const li of el.childNodes) {
      if (!isElement(li)) continue
      const isList = (node: Node) => isElement(node) && /^(ul|ol)$/.test(node.tagName)
      const parts = inline(li.childNodes.filter((node) => !isList(node)))
      const text = trimEnds(parts.flatMap((part) => part.text))
      if (text.length) add(text)
      late.push(...parts.flatMap((part) => part.images))
      for (const nested of li.childNodes) {
        if (isElement(nested) && isList(nested)) add([list(nested, late)])
      }
    }
    const tag = el.tagName
    return {
      type: 'list',
      ...base,
      tag,
      listType: tag === 'ol' ? 'number' : 'bullet',
      start: Number(attr(el, 'start')) || 1,
      children: items,
    }
  }

  function figure(el: Element) {
    const inside = el.childNodes
    const captionEl = find(inside, 'figcaption')
    const caption = captionEl ? tidy(textOf(captionEl.childNodes)).trim() : ''

    if (hasClass(el, 'wp-block-gallery')) {
      const figures = [...walk(inside)].filter((item) => item.tagName === 'figure')
      const images = [...walk(inside)].filter((item) => item.tagName === 'img')
      const ids = images.map((img) => photo(photoId(img) ?? -1)).filter((id) => id !== null)
      if (ids.length !== images.length) notes.push('PROBLEM: a gallery photo was not copied')
      if (caption || ids.length < 2) figures.forEach(figure)
      else out.push(block('gallery', { images: ids }))
      return
    }
    const table = find(inside, 'table')
    if (table) {
      const rows = [...walk(table.childNodes)].filter((item) => item.tagName === 'tr')
      const cells = rows.map((row) =>
        row.childNodes.filter(isElement).map((cell) => tidy(textOf(cell.childNodes)).trim()),
      )
      const hasHeader = rows[0]?.childNodes.filter(isElement).every((cell) => cell.tagName === 'th')
      if (cells.length) {
        out.push(
          block('table', {
            ...(caption && { caption }),
            rows: cells.map((row) => row.join('\t')).join('\n'),
            hasHeader: Boolean(hasHeader),
          }),
        )
      }
      return
    }
    const iframe = find(inside, 'iframe')
    const tweet = [...walk(inside)].find((item) => hasClass(item, 'twitter-tweet'))
    if (iframe || tweet) {
      const links = tweet ? [...walk(tweet.childNodes)].filter((item) => item.tagName === 'a') : []
      const address = iframe ? attr(iframe, 'src') : attr(links[links.length - 1], 'href')
      const embed = parseEmbed(address)
      if (embed) out.push(block('embed', { url: embed.url, ...(caption && { caption }) }))
      else notes.push(`PROBLEM: embed not supported: ${address}`)
      return
    }
    const img = find(inside, 'img')
    if (img) {
      const image = imageBlock(img, caption)
      if (image) out.push(image)
      const link = find(inside, 'a')
      if (link && !captionEl) notes.push(`Link on a photo was dropped: ${attr(link, 'href')}`)
      return
    }
    // An address that WordPress could not turn into an embed is shown as a plain link.
    const text = tidy(textOf(inside)).trim()
    if (!text) {
      if (hasClass(el, 'wp-block-video')) notes.push('Empty video box was dropped')
      return
    }
    const url = safeLink(text)
    const children = [textNode(text, 0)]
    out.push(
      paragraph(
        url
          ? [
              {
                type: 'link',
                ...base,
                version: 3,
                id: randomBytes(12).toString('hex'),
                fields: { linkType: 'custom', url, newTab: false },
                children,
              },
            ]
          : children,
      ),
    )
  }

  function blocks(nodes: Node[]) {
    let loose: Node[] = []
    const flush = () => {
      if (loose.length) textBlock(loose, paragraph)
      loose = []
    }
    for (const node of nodes) {
      if (!isElement(node)) {
        if ('value' in node && node.value.trim()) loose.push(node)
        continue
      }
      const { tagName, childNodes } = node
      const heading = tagName.match(/^h([1-6])$/)
      if (/^(a|b|strong|em|i|span|br|sup|mark|img|code)$/.test(tagName)) {
        loose.push(node)
        continue
      }
      flush()
      if (isSilent(node) || tagName === 'hr') continue
      if (heading) {
        const tag = Number(heading[1]) <= 2 ? 'h2' : 'h3'
        textBlock(childNodes, (children) => ({ type: 'heading', ...base, tag, children }))
      } else if (tagName === 'p' || tagName === 'pre') textBlock(childNodes, paragraph)
      else if (tagName === 'ul' || tagName === 'ol') {
        const late: Out[] = []
        const made = list(node, late)
        if ((made.children as Out[]).length) out.push(made)
        out.push(...late)
      } else if (tagName === 'figure') figure(node)
      else if (
        tagName === 'blockquote' &&
        !childNodes.some((c) => isElement(c) && /^h\d$/.test(c.tagName))
      ) {
        const cite = find(childNodes, 'cite')
        const speaker = cite ? tidy(textOf(cite.childNodes)).trim() : ''
        const lines = textOf(childNodes.filter((child) => child !== cite)).split('\n')
        const text = lines
          .map((line) => tidy(line).trim())
          .filter(Boolean)
          .join('\n')
        if (text) out.push(block('quote', { text, ...(speaker && { speaker }) }))
      } else blocks(childNodes)
    }
    flush()
  }

  blocks(parse(html))
  if (!out.length) return { body: null, notes }
  const body = { root: { type: 'root', ...base, children: out } } as unknown as Body

  // Compare every letter with the original. Only spaces may differ.
  const letters = (text: string) => text.replace(/\s+/g, '')
  if (letters(textOf(parse(html))) !== letters(bodyText(body))) {
    notes.push('PROBLEM: the text is not exactly the same as on the old site')
  }
  return { body, notes }
}

/** All words in one of our own stories, in reading order. */
export function bodyText(body: Article['body']): string {
  const read = (node: Out): string => {
    if (node.type === 'text') return node.text as string
    if (node.type === 'linebreak') return '\n'
    if (node.type === 'block') {
      const fields = node.fields as Record<string, string | undefined>
      return `${fields.text ?? ''}\n${fields.rows ?? ''}\n${fields.speaker ?? ''}\n${fields.caption ?? ''}\n`
    }
    const inside = ((node.children as Out[]) ?? []).map(read).join('')
    return /^(paragraph|heading|listitem)$/.test(node.type) ? `${inside}\n` : inside
  }
  return body
    ? read(body.root as unknown as Out)
        .replace(/\n{2,}/g, '\n')
        .trim()
    : ''
}

export const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length
