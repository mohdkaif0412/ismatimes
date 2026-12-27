import { describe, expect, it } from 'vitest'

import { findByline, nameKey, repeatedNames } from '@/import/byline'
import { bodyText, convertBody, plainText } from '@/import/convert'
import { toCsv } from '@/import/csv'
import { suggestPlace } from '@/import/place'

type Loose = { type: string; tag?: string; fields?: Record<string, unknown>; children?: Loose[] }
const convert = (html: string, lead?: number) => {
  const { body, notes } = convertBody(html, (id) => (id === 404 ? null : id + 1000), lead)
  return { nodes: (body?.root.children ?? []) as unknown as Loose[], notes, text: bodyText(body) }
}
const kinds = (nodes: Loose[]) =>
  nodes.map((node) => node.fields?.blockType ?? node.tag ?? node.type)

describe('old stories in the new format', () => {
  it('keeps headings, bold, lists, line breaks and links', () => {
    const { nodes, text, notes } = convert(
      `<h1>एक</h1><h4>दो</h4><p>यह <strong>मोटा <em>शब्द</em></strong><br>नई लाइन&nbsp;</p>
       <ul><li>क<ul><li>ख</li></ul></li></ul><p><a href="https://example.com/a">लिंक</a></p><hr><p> &nbsp; </p>`,
    )
    expect(kinds(nodes)).toEqual(['h2', 'h3', 'paragraph', 'ul', 'paragraph'])
    expect(text).toBe('एक\nदो\nयह मोटा शब्द\nनई लाइन\nक\nख\nलिंक')
    expect(notes).toEqual([])
    const formats = nodes[2].children!.map((node) => (node as { format?: number }).format)
    expect(formats).toEqual([0, 1, 3, undefined, 0])
    expect(nodes[4].children![0].fields).toMatchObject({ url: 'https://example.com/a' })
  })

  it('turns photos, galleries, videos, tweets, tables and quotes into blocks', () => {
    const { nodes, notes } = convert(
      `<p><img class="wp-image-1" style="width: 150px;" src="a.jpg">लेखक</p>
       <figure class="wp-block-image"><img class="wp-image-2" src="b.jpg"><figcaption>कैप्शन</figcaption></figure>
       <figure class="wp-block-gallery"><figure><img data-id="3"></figure><figure><img data-id="4"></figure></figure>
       <figure class="wp-block-embed"><div><iframe src="https://www.youtube.com/embed/hnsGA4ZH690?feature=oembed"></iframe></div></figure>
       <figure class="wp-block-embed"><div><blockquote class="twitter-tweet"><p>hi <a href="https://t.co/x">x</a></p><a href="https://twitter.com/a/status/12?ref=1">d</a></blockquote><script src="x.js"></script></div></figure>
       <figure class="wp-block-table"><table><thead><tr><th>नाम</th><th>उम्र</th></tr></thead><tbody><tr><td>क</td><td>19</td></tr></tbody></table></figure>
       <blockquote class="wp-block-quote"><p>कथन</p><cite>वक्ता</cite></blockquote>`,
    )
    expect(kinds(nodes)).toEqual([
      'image', 'paragraph', 'image', 'gallery', 'embed', 'embed', 'table', 'quote',
    ]) // prettier-ignore
    expect(nodes[0].fields).toMatchObject({ image: 1001, small: true })
    expect(nodes[2].fields).toMatchObject({ image: 1002, caption: 'कैप्शन', small: false })
    expect(nodes[3].fields).toMatchObject({ images: [1003, 1004] })
    expect(nodes[5].fields).toMatchObject({ url: 'https://x.com/a/status/12' })
    expect(nodes[6].fields).toMatchObject({ rows: 'नाम\tउम्र\nक\t19', hasHeader: true })
    expect(nodes[7].fields).toMatchObject({ text: 'कथन', speaker: 'वक्ता' })
    expect(notes).toEqual([])
  })

  it('drops scripts and dangerous links, but keeps their words', () => {
    const { nodes, text } = convert(
      `<p onclick="x()"><a href="javascript:alert(1)">दबाएँ</a><script>alert(2)</script></p>`,
    )
    expect(text).toBe('दबाएँ')
    expect(JSON.stringify(nodes)).not.toMatch(/javascript|alert|onclick/)
  })

  it('does not show the main photo twice, and reports a missing photo', () => {
    const html = '<p>क</p><figure><img class="wp-image-7" src="7.jpg"></figure>'
    expect(kinds(convert(html, 7).nodes)).toEqual(['paragraph'])
    expect(convert('<p><img class="wp-image-404" src="x.jpg"></p>').notes[0]).toContain('PROBLEM')
  })

  it('reads headline characters correctly', () => {
    expect(plainText('J&amp;K &#8216;एक&#8217;')).toBe('J&K ‘एक’')
  })
})

describe('suggestions for approval', () => {
  it.each([
    ['रिपोर्ट : विश्वनाथ आनंद.', ['विश्वनाथ आनंद']],
    ['रिपोर्ट:अजय कुमार पाण्डेय / अनिल कुमार विश्वकर्मा.', ['अजय कुमार पाण्डेय', 'अनिल कुमार विश्वकर्मा']],
    ['रिपोर्ट : अजय कुमार पाण्डेय के साथ दिनेश कुमार पंडित.', ['अजय कुमार पाण्डेय', 'दिनेश कुमार पंडित']],
    ['Report : Mansoor Qadir, J&K.', ['Mansoor Qadir']],
    ['By Najmuddin A. Farooqi.', ['Najmuddin A. Farooqi']],
    ['संवाददाता: औरंगाबाद से अजय कुमार पाण्डेय, औरंगाबाद (बिहार)', ['अजय कुमार पाण्डेय']],
  ])('finds the name in "%s"', (line, names) => {
    expect(findByline(['कुछ खबर', line])?.names).toEqual(names)
  })

  it.each([
    'By 2027 the plan will be ready',
    'रिपोर्ट में कहा गया कि सब ठीक है और काम जारी रहेगा',
    'संवाददाता ने पूछा',
  ])('does not take a sentence for a name: %s', (line) => expect(findByline([line])).toBeNull())

  it('groups the spellings of one person, but not two people', () => {
    expect(nameKey('अजय कुमार पांडेय.')).toBe(nameKey('Ajay Kumar Pandey'))
    expect(nameKey('गजनफर इकबाल')).toBe(nameKey('ग़ज़नफ़र इक़बाल'))
    expect(nameKey('Dr. A. K. Merchant*')).toBe(nameKey('A K Merchant'))
    expect(nameKey('अनिल कुमार')).not.toBe(nameKey('अजय कुमार'))
    expect(nameKey('इस्मा टाइम्स न्यूज़ डेस्क')).toBe('desk')
    const known = repeatedNames([['Ram Puniyani.'], ['Ram Puniyani'], ['x', 'Prof. Ram Puniyani.']])
    expect(findByline(['Ram Puniyani.', 'text'], known)?.names).toEqual(['Ram Puniyani'])
  })

  it('suggests a place only with a clear sign', () => {
    expect(suggestPlace('नई सड़क', 'गया: ( बिहार ) आज')).toMatchObject({ district: 'gaya' })
    expect(suggestPlace('काम पूरा हो गया है', 'दिल्ली में काम किया गया।')).toBeNull()
    expect(suggestPlace('Snow in Srinagar', '')).toMatchObject({ section: 'jammu-kashmir' })
    expect(suggestPlace('औरंगाबाद में बैठक', 'महाराष्ट्र के औरंगाबाद में')).not.toMatchObject({
      section: 'jammu-kashmir',
    })
  })

  it('writes lists that Excel can open and that cannot run formulas', () => {
    expect(toCsv(['a'], [['=HYPERLINK("x")'], ['हिंदी, "क"']])).toBe(
      '\uFEFF"a"\r\n"\'=HYPERLINK(""x"")"\r\n"हिंदी, ""क"""\r\n',
    )
  })
})
