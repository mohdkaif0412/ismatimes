import { RichText, type JSXConvertersFunction } from '@payloadcms/richtext-lexical/react'
import Link from 'next/link'

import { bodyBlocks } from '@/blocks'
import { parseEmbed } from '@/lib/embeds'
import type { Article, Document, Media } from '@/payload-types'
import { toCard } from '@/site/cards'
import { tableRows, toShot, type BodyNode, type Shot } from '@/site/story'
import { TEXT, type Language } from '@/site/text'
import { AlsoRead } from './AlsoRead'
import { Photo } from './Photo'
import { VideoPlayer } from './VideoPlayer'

const STORY_SIZES = '(width >= 48rem) 680px, 100vw'

/** A photo in its own shape, with who took it. */
export function Figure({
  shot,
  first,
  sizes = STORY_SIZES,
}: {
  shot: Shot
  first?: boolean
  sizes?: string
}) {
  return (
    <figure>
      <Photo picture={shot.picture} shape="own" sizes={sizes} first={first} />
      <Caption {...shot} />
    </figure>
  )
}

export function Caption({ caption, credit }: { caption: string; credit: string }) {
  if (!caption && !credit) return null
  return (
    <figcaption className="text-small text-soft mt-2">
      {caption} {credit && <span className="text-ink whitespace-nowrap">© {credit}</span>}
    </figcaption>
  )
}

type Fields = Record<string, unknown> & { blockType: string }
const text = (value: unknown) => (typeof value === 'string' ? value : '')
const list = <T,>(value: unknown) => (Array.isArray(value) ? (value as T[]) : [])

function StoryBlock({ fields, language }: { fields: Fields; language: Language }) {
  const t = TEXT[language]
  switch (fields.blockType) {
    case 'image': {
      const shot = toShot(fields.image as Media, text(fields.caption))
      if (!shot) return null
      if (!fields.small) return <Figure shot={shot} />
      return (
        <figure className="w-40">
          <Photo picture={shot.picture} shape="own" sizes="160px" />
          <Caption {...shot} />
        </figure>
      )
    }
    case 'gallery':
      return (
        <ul className="grid grid-cols-2 gap-3">
          {list<Media>(fields.images).map((image, index) => {
            const shot = toShot(image)
            return (
              shot && (
                <li key={index} className={index === 0 ? 'col-span-2' : ''}>
                  <figure>
                    <Photo
                      picture={shot.picture}
                      shape={index === 0 ? 'wide' : 'classic'}
                      sizes={index === 0 ? STORY_SIZES : '(width >= 48rem) 335px, 50vw'}
                      className="rounded-card"
                    />
                    <Caption {...shot} />
                  </figure>
                </li>
              )
            )
          })}
        </ul>
      )
    case 'quote':
      return (
        <figure className="border-line before:text-highlight relative border-y py-6 pl-14 before:absolute before:top-4 before:left-0 before:font-serif before:text-[5rem] before:leading-none before:font-bold before:content-['“']">
          <blockquote className="text-h3 font-serif font-bold whitespace-pre-line">
            {text(fields.text)}
          </blockquote>
          {text(fields.speaker) && (
            <figcaption className="text-ui mt-2">
              <span className="strong">{text(fields.speaker)}</span>
              {text(fields.speakerRole) && (
                <span className="text-soft">, {text(fields.speakerRole)}</span>
              )}
            </figcaption>
          )}
        </figure>
      )
    case 'factBox':
      return (
        <section className="border-line bg-paper rounded-card border-t-highlight border border-t-4 p-5 md:p-6">
          <h2 className="text-h3">{text(fields.title)}</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            {list<{ text: string }>(fields.facts).map((fact, index) => (
              <li key={index}>{fact.text}</li>
            ))}
          </ul>
        </section>
      )
    case 'timeline':
      return (
        <section>
          {text(fields.title) && <h2 className="text-h2 mb-4">{text(fields.title)}</h2>}
          <ol className="border-line ml-1.5 border-l-2">
            {list<{ when: string; text: string }>(fields.events).map((event, index) => (
              <li
                key={index}
                className="before:bg-highlight before:ring-page relative pb-5 pl-6 before:absolute before:top-2 before:-left-[7px] before:size-3 before:rounded-full before:ring-4 last:pb-0"
              >
                <p className="strong text-ui text-accent">{event.when}</p>
                <p>{event.text}</p>
              </li>
            ))}
          </ol>
        </section>
      )
    case 'table': {
      const rows = tableRows(text(fields.rows))
      const head = fields.hasHeader ? rows[0] : null
      const caption = text(fields.caption)
      return (
        // Wide tables scroll inside their own box, never the page.
        <div
          className="border-line rounded-card overflow-x-auto border"
          tabIndex={0}
          role="region"
          aria-label={caption || t.table}
        >
          <table className="text-ui w-full border-collapse text-left">
            {caption && (
              <caption className="strong border-line border-b p-3 text-left">{caption}</caption>
            )}
            {head && (
              <thead className="bg-brand text-white">
                <tr>
                  {head.map((cell, index) => (
                    <th key={index} scope="col" className="strong p-3">
                      {cell}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {(head ? rows.slice(1) : rows).map((row, index) => (
                <tr key={index} className="even:bg-paper">
                  {row.map((cell, column) => (
                    <td key={column} className="border-line border-t p-3 align-top">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    }
    case 'document': {
      const file = fields.file as Document | number | null
      if (!file || typeof file !== 'object' || !file.url) return null
      return (
        <a
          href={URL.canParse(file.url) ? new URL(file.url).pathname : file.url}
          className="border-line hover:border-accent rounded-card calm flex min-h-14 items-center justify-between gap-4 border p-4"
        >
          <span className="strong">{file.title}</span>
          <span className="text-accent text-ui shrink-0">
            PDF{file.filesize ? `, ${Math.max(1, Math.round(file.filesize / 1024))} KB` : ''}
          </span>
        </a>
      )
    }
    case 'embed': {
      const embed = parseEmbed(fields.url)
      if (!embed) return null
      const caption = text(fields.caption)
      if (embed.platform === 'youtube') {
        return (
          <figure>
            <VideoPlayer id={embed.id} title={caption || 'YouTube'} label={t.playVideo}>
              <span className="text-ui absolute inset-x-4 top-4">{caption || 'YouTube'}</span>
            </VideoPlayer>
            <Caption caption={caption} credit="" />
          </figure>
        )
      }
      // A plain link: the other website learns nothing about readers who do not press it.
      const names = { x: 'X', instagram: 'Instagram', facebook: 'Facebook' }
      return (
        <a
          href={embed.url}
          rel="noopener noreferrer"
          target="_blank"
          className="border-line hover:border-accent rounded-card calm block border p-5"
        >
          {caption && <span className="mb-1 block">{caption}</span>}
          <span className="text-accent strong text-ui">{t.seeOn(names[embed.platform])}</span>
        </a>
      )
    }
    case 'relatedStory': {
      const story = fields.article as Article | number | null
      if (!story || typeof story !== 'object' || story._status !== 'published') return null
      return <AlsoRead card={toCard(story, story.language)} language={story.language} />
    }
    default:
      return null
  }
}

const converters =
  (language: Language): JSXConvertersFunction =>
  ({ defaultConverters }) => ({
    ...defaultConverters,
    link: ({ node, nodesToJSX }) => {
      const children = nodesToJSX({ nodes: node.children })
      const { linkType, url, doc } = node.fields
      if (linkType === 'internal') {
        const story = doc?.value as Article | number | string | undefined
        // A link to a story that is no longer public becomes plain text.
        if (!story || typeof story !== 'object' || story._status !== 'published') return children
        return (
          <Link href={toCard(story, story.language).href} prefetch={false} className="link">
            {children}
          </Link>
        )
      }
      if (!url || !/^(https?:|mailto:|tel:|\/(?!\/))/i.test(url)) return children
      // Old links to this paper stay on the new site, whatever its domain is while testing.
      const own = url.match(/^https?:\/\/(?:www\.)?ismatimes\.com(\/.*)?$/i)
      return (
        <a href={own ? (own[1] ?? '/') : url} rel={own ? undefined : 'noopener'} className="link">
          {children}
        </a>
      )
    },
    blocks: Object.fromEntries(
      bodyBlocks.map(({ slug }) => [
        slug,
        ({ node }: { node: { fields: Fields } }) => (
          <div className="my-7">
            <StoryBlock fields={node.fields} language={language} />
          </div>
        ),
      ]),
    ),
  })

export function StoryBody({ nodes, language }: { nodes: BodyNode[]; language: Language }) {
  if (!nodes.length) return null
  const data = {
    root: { type: 'root', format: '', indent: 0, version: 1, direction: null, children: nodes },
  } as Parameters<typeof RichText>[0]['data']
  return <RichText className="story" data={data} converters={converters(language)} />
}
