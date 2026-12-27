import { describe, expect, it } from 'vitest'

import { parseEmbed } from '@/lib/embeds'
import { cleanPath } from '@/lib/paths'
import { cleanSlug, slugFromHeadline, slugProblem } from '@/lib/slug'
import { startOfDayInIndia } from '@/lib/time'
import { transliterate } from '@/lib/transliterate'

describe('Hindi in Roman letters', () => {
  it.each([
    ['बिहार चुनाव', 'bihar chunav'],
    ['सरकार', 'sarkar'],
    ['पटना', 'patna'],
    ['औरंगाबाद', 'aurangabad'],
    ['गया', 'gaya'],
    ['हिन्दी', 'hindi'],
    ['हिंदी', 'hindi'],
    ['ज़मीन', 'zamin'],
    ['लड़का', 'larka'],
    ['मुंबई', 'mumbai'],
    ['२०२६ में', '2026 men'],
    ['Delhi news', 'Delhi news'],
  ])('%s -> %s', (hindi, roman) => expect(transliterate(hindi)).toBe(roman))

  it('treats both ways of typing a nukta letter the same', () => {
    expect(transliterate('\u095B\u092E\u0940\u0928')).toBe(
      transliterate('\u091C\u093C\u092E\u0940\u0928'),
    )
  })
})

describe('story addresses', () => {
  it('makes a short readable address', () => {
    expect(slugFromHeadline('बिहार चुनाव: गया में मतदान!')).toBe('bihar-chunav-gaya-men-matdan')
    expect(slugFromHeadline("PM's visit to Patna")).toBe('pms-visit-to-patna')
    expect(slugFromHeadline('शब्द '.repeat(60)).length).toBeLessThanOrEqual(80)
    expect(slugFromHeadline('!!!')).toBe('')
  })

  it('keeps old Hindi and number-only addresses', () => {
    expect(cleanSlug(encodeURIComponent('गया-की-खबर'))).toBe('गया-की-खबर')
    expect(cleanSlug('2025')).toBe('2025')
    expect(slugProblem('2025')).toBeNull()
  })

  it('cannot take the address of a fixed page', () => {
    for (const word of ['admin', 'api', 'en', 'category', 'search', 'about-us', 'preview']) {
      expect(slugProblem(word), word).not.toBeNull()
    }
  })

  it('uses one spelling for each path', () => {
    expect(cleanPath('गया')).toBe('/गया/')
    expect(cleanPath(encodeURI('/गया/'))).toBe('/गया/')
    expect(cleanPath('//evil.com//x')).toBe('/evil.com/x/')
    expect(cleanPath('/wp-content/uploads/a.jpg')).toBe('/wp-content/uploads/a.jpg')
  })
})

describe('embeds', () => {
  it.each([
    ['https://youtu.be/dQw4w9WgXcQ?si=abc', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
    [
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=5',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    ],
    ['https://www.youtube.com/shorts/dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
    ['https://twitter.com/ismatimes/status/123456?s=20', 'https://x.com/ismatimes/status/123456'],
    [
      'https://www.instagram.com/reel/AbCdEfGh12/?igsh=x',
      'https://www.instagram.com/reel/AbCdEfGh12/',
    ],
    [
      'https://www.facebook.com/ismatimes/posts/123',
      'https://www.facebook.com/ismatimes/posts/123',
    ],
  ])('accepts %s', (link, clean) => expect(parseEmbed(link)?.url).toBe(clean))

  it.each([
    'http://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ',
    'https://evil.com/?u=https://youtube.com/watch?v=dQw4w9WgXcQ',
    'https://user@youtube.com/watch?v=dQw4w9WgXcQ',
    'javascript:alert(1)',
    '<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>',
    'https://www.youtube.com/',
    'https://tiktok.com/@a/video/1',
    null,
  ])('refuses %s', (link) => expect(parseEmbed(link)).toBeNull())
})

it('the day starts at midnight in India', () => {
  expect(startOfDayInIndia(new Date('2026-12-26T19:00:00Z')).toISOString()).toBe(
    '2026-12-26T18:30:00.000Z',
  )
  expect(startOfDayInIndia(new Date('2026-12-26T18:00:00Z')).toISOString()).toBe(
    '2026-12-25T18:30:00.000Z',
  )
})
