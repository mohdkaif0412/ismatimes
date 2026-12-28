import type { Drawing, Shape } from './pictures'
import { BIHAR_TEXTS } from './texts/bihar'
import { ENGLISH_TEXTS } from './texts/english'
import { MORE_TEXTS } from './texts/more'
import { PLACE_TEXTS } from './texts/places'

/**
 * Sample stories that show what the design can do. Every headline starts with "नमूना" (or "Sample"),
 * the places and people do not exist, and nothing here can be mistaken for news.
 */
export type Part = string | { h2: string } | { list: string[] } | { block: Record<string, unknown> }
export type Writer = 'one' | 'two' | 'three' | 'four' | 'desk'
export type TopicKey = 'one' | 'two' | 'three' | 'four'
export type Sample = {
  key: string
  language?: 'hi' | 'en'
  label:
    | 'live'
    | 'ground_report'
    | 'opinion'
    | 'explainer'
    | 'sponsored'
    | 'news'
    | 'exclusive'
    | 'press_release'
  section: string
  district?: string
  headline: string
  summary: string | null
  /** Null: a story without a main photo, as many old ones are. */
  drawing: Drawing | null
  shape?: Shape
  palette: number
  authors: Writer[]
  /** All are a few days old, so that real stories stay at the top. */
  hoursAgo: number
  topics?: TopicKey[]
  sources?: { name: string; url?: string }[]
  corrections?: string[]
  isUpdated?: boolean
  /** The key of the same story in the other language. Set on one side only. */
  translationOf?: string
  /**
   * In a block, "photo" becomes a drawn picture, "tall photo" and "small photo" the special ones,
   * "sample document" the PDF, and "story:key" the sample story with that key.
   */
  body: (minutesAgo: (minutes: number) => string) => Part[]
}

/** A video from the paper's own channel, with the owner's yes. With null no story carries one. */
export const SAMPLE_VIDEO: string | null = 'https://www.youtube.com/watch?v=U_xp6Sxruj8'

const FILLER = [
  'यह सिर्फ़ नमूने का पैराग्राफ़ है। इसे इसलिए लिखा गया है कि आप देख सकें कि असली खबर छपने पर पेज कैसा दिखेगा, अक्षर कितने बड़े होंगे और लाइनों के बीच कितनी जगह रहेगी।',
  'इस पैराग्राफ़ में कोई जानकारी नहीं है। जब आपके रिपोर्टर असली खबर लिखेंगे, तब यहाँ उनकी रिपोर्ट होगी: क्या हुआ, कहाँ हुआ, किसने बताया और आगे क्या होगा।',
  'लंबी खबर को छोटे पैराग्राफ़ में बाँटने से फ़ोन पर पढ़ना आसान होता है। दो या तीन वाक्यों के बाद नया पैराग्राफ़ शुरू करना अच्छा रहता है।',
  'खबर के बीच में फ़ोटो, कथन, तालिका या घटनाक्रम जोड़े जा सकते हैं। संपादक इन्हें admin में एक बटन से लगाते हैं, इसके लिए किसी कोड की ज़रूरत नहीं है।',
]

const FIRST_SAMPLES: Sample[] = [
  {
    key: 'live',
    label: 'live',
    section: 'india',
    headline: 'नमूना: लाइव अपडेट का पेज ऐसा दिखेगा',
    summary: 'यह नमूना है, असली खबर नहीं। चुनाव या बड़े कार्यक्रम के दिन नई बात सबसे ऊपर जुड़ती जाएगी।',
    drawing: 'city',
    palette: 0,
    authors: ['desk'],
    hoursAgo: 75,
    topics: ['one'],
    isUpdated: true,
    body: (ago) => [
      FILLER[0],
      {
        block: {
          blockType: 'liveUpdate',
          time: ago(170),
          title: 'नमूना अपडेट 1: लाइव कवरेज शुरू',
          text: 'पहला अपडेट सबसे नीचे रहता है।',
          isKey: true,
        },
      },
      {
        block: {
          blockType: 'liveUpdate',
          time: ago(120),
          title: 'नमूना अपडेट 2: फ़ोटो के साथ',
          text: 'हर अपडेट में एक फ़ोटो भी लगाई जा सकती है।',
          image: 'photo',
        },
      },
      {
        block: {
          blockType: 'liveUpdate',
          time: ago(65),
          title: 'नमूना अपडेट 3: ज़रूरी बात ऊपर के बॉक्स में भी दिखेगी',
          text: 'संपादक "मुख्य अपडेट" चुनें तो वह ऊपर की सूची में जुड़ जाता है।',
          isKey: true,
        },
      },
      {
        block: {
          blockType: 'liveUpdate',
          time: ago(12),
          title: 'नमूना अपडेट 4: सबसे नया अपडेट सबसे ऊपर',
          text: 'खुला हुआ पेज हर मिनट अपने आप नई बातें दिखाता है।',
        },
      },
    ],
  },
  {
    key: 'ground-report',
    label: 'ground_report',
    section: 'articles',
    headline: 'नमूना: ग्राउंड रिपोर्ट में फ़ोटो, कथन, तालिका और घटनाक्रम',
    summary: 'यह नमूना है, असली खबर नहीं। इस एक पेज पर वे सारे हिस्से हैं जो रिपोर्टर अपनी खबर में लगा सकते हैं।',
    drawing: 'river',
    palette: 1,
    authors: ['one'],
    hoursAgo: 77,
    topics: ['one'],
    sources: [
      { name: 'नमूना स्रोत: सरकारी दस्तावेज़ का नाम यहाँ आएगा' },
      { name: 'नमूना स्रोत: जिनसे बात हुई, उनका नाम और पद' },
    ],
    corrections: ['नमूना सुधार: छपी खबर में गलती ठीक करने पर यहाँ साफ़ लिखा जाएगा कि क्या बदला।'],
    body: () => [
      FILLER[0],
      FILLER[1],
      { h2: 'बीच का शीर्षक ऐसा दिखता है' },
      FILLER[2],
      {
        block: {
          blockType: 'quote',
          text: 'किसी की कही हुई ज़रूरी बात इस तरह बड़ी और अलग दिखती है।',
          speaker: 'नमूना नाम',
          speakerRole: 'पद या परिचय',
        },
      },
      FILLER[3],
      { list: ['सूची की पहली बात', 'सूची की दूसरी बात', 'सूची की तीसरी बात'] },
      {
        block: {
          blockType: 'factBox',
          title: 'एक नज़र में',
          facts: [
            { text: 'ज़रूरी आँकड़े और तथ्य इस बॉक्स में आते हैं।' },
            { text: 'जल्दी में पढ़ने वाले पाठक पहले इसे ही देखते हैं।' },
          ],
        },
      },
      FILLER[1],
      { block: { blockType: 'gallery', images: ['photo', 'photo', 'photo'] } },
      {
        block: {
          blockType: 'timeline',
          title: 'कब क्या हुआ',
          events: [
            { when: 'पहला दिन', text: 'घटना की शुरुआत यहाँ लिखी जाएगी।' },
            { when: 'तीसरा दिन', text: 'बीच की ज़रूरी बात।' },
            { when: 'आज', text: 'अभी की स्थिति।' },
          ],
        },
      },
      {
        block: {
          blockType: 'table',
          caption: 'नमूना तालिका: आँकड़े असली नहीं हैं',
          rows: 'जगह\tपहले\tअब\nनमूना गाँव 1\t10\t20\nनमूना गाँव 2\t15\t25\nनमूना गाँव 3\t12\t18',
          hasHeader: true,
        },
      },
      FILLER[2],
    ],
  },
  {
    key: 'explainer',
    label: 'explainer',
    section: 'india',
    headline: 'नमूना: एक्सप्लेनर में मुश्किल विषय आसान सवाल-जवाब में',
    summary:
      'यह नमूना है, असली खबर नहीं। नमूना गाँव में 1 जनवरी 2020 को क्या बदला, किसने बदला और किस पर असर हुआ।',
    drawing: 'page',
    palette: 4,
    authors: ['two'],
    hoursAgo: 80,
    topics: ['one'],
    sources: [{ name: 'नमूना स्रोत: आदेश का नाम, दफ़्तर और तारीख यहाँ आएगी' }],
    body: (ago) => [
      'नमूना जवाब: पहले पैराग्राफ़ में ही सीधा जवाब आता है। पाठक को पूरी बात एक बार में समझ आ जाए, इसलिए यहाँ कौन, क्या, कहाँ और कब लिखा जाता है।',
      {
        block: {
          blockType: 'factBox',
          title: 'मुख्य बातें',
          facts: [
            { text: 'नमूना बात 1: सबसे ज़रूरी तथ्य, एक वाक्य में।' },
            { text: 'नमूना बात 2: किस पर असर होगा।' },
            { text: 'नमूना बात 3: आगे कौन सी तारीख ज़रूरी है।' },
          ],
        },
      },
      { h2: 'पृष्ठभूमि: यह बात कहाँ से शुरू हुई' },
      FILLER[1],
      FILLER[2],
      {
        block: {
          blockType: 'timeline',
          title: 'अब तक क्या हुआ',
          events: [
            { when: '1 जनवरी 2020', text: 'नमूना घटना: पहला कदम।' },
            { when: '15 फ़रवरी 2020', text: 'नमूना घटना: दूसरा कदम।' },
          ],
        },
      },
      {
        block: {
          blockType: 'confirmed',
          asOf: ago(60),
          confirmed: [{ text: 'नमूना: यह बात दस्तावेज़ में लिखी है।' }],
          unconfirmed: [{ text: 'नमूना: यह दावा एक पक्ष का है, जाँच बाकी है।' }],
        },
      },
      {
        block: {
          blockType: 'questions',
          items: [
            {
              question: 'नमूना सवाल: यह बदलाव कब से लागू है?',
              answer: 'नमूना जवाब: 1 जनवरी 2020 से। यह तारीख सिर्फ़ उदाहरण है।',
            },
            {
              question: 'नमूना सवाल: इसका असर किस पर होगा?',
              answer: 'नमूना जवाब: नमूना गाँव के लोगों पर। असली खबर में यहाँ असली जानकारी होगी।',
            },
          ],
        },
      },
    ],
  },
  ...(
    [
      ['opinion-1', 'नमूना: विचार वाले लेख में लेखक का नाम और चेहरा पहले', 'one', 2, 82],
      ['opinion-2', 'नमूना: दूसरा लेख, दूसरे लेखक की राय', 'two', 3, 92],
    ] as const
  ).map(([key, headline, author, palette, hoursAgo]): Sample => ({
    key,
    label: 'opinion',
    section: 'opinion',
    headline,
    summary: 'यह नमूना है। असली लेख आने पर इसे हटा दें।',
    drawing: 'hills',
    palette,
    authors: [author],
    hoursAgo,
    body: () => FILLER,
  })),
  ...(
    [
      ['sponsored-1', 'नमूना: किसी स्कूल का प्रायोजित लेख यहाँ दिखेगा', 'page', 1],
      ['sponsored-2', 'नमूना: किसी अस्पताल का प्रायोजित लेख यहाँ दिखेगा', 'city', 4],
      ['sponsored-3', 'नमूना: किसी दुकान का प्रायोजित लेख यहाँ दिखेगा', 'hills', 3],
      ['sponsored-4', 'नमूना: किसी संस्था का प्रायोजित लेख यहाँ दिखेगा', 'river', 2],
    ] as const
  ).map(([key, headline, drawing, palette], index): Sample => ({
    key,
    label: 'sponsored',
    section: 'press-release',
    headline,
    summary: 'यह नमूना है। पैसे लेकर छपी सामग्री पर हमेशा "प्रायोजित" लिखा रहता है।',
    drawing,
    palette,
    authors: ['desk'],
    hoursAgo: 100 + index,
    body: () => FILLER.slice(0, 3),
  })),
]

type Plan = [
  key: string,
  section: string,
  options?: Partial<Sample> & { after?: number; add?: Block[]; upright?: boolean },
]
type Block = Record<string, unknown>

const PLANS: Plan[] = [
  // Bihar, with every district
  ['school-library', 'bihar', { district: 'aurangabad', topics: ['one', 'two'] }],
  ['pond-cleaning', 'bihar', { district: 'aurangabad', label: 'ground_report', topics: ['one'] }],
  [
    'bus-timings',
    'bihar',
    {
      district: 'aurangabad',
      corrections: ['नमूना सुधार: पहले बस का समय गलत लिखा था। अब सही समय लिख दिया गया है।'],
    },
  ],
  ['seed-fair', 'bihar', { district: 'aurangabad' }],
  ['handpump-repair', 'bihar', { district: 'gaya' }],
  ['weaver-market', 'bihar', { district: 'gaya', label: 'exclusive' }],
  ['night-school', 'bihar', { district: 'gaya', topics: ['one', 'two'] }],
  ['bridge-paint', 'bihar', { district: 'gaya' }],
  ['reading-room', 'bihar', { district: 'patna', topics: ['two'] }],
  ['footpath-trees', 'bihar', { district: 'patna' }],
  ['boat-race', 'bihar', { district: 'patna', topics: ['four'] }],
  ['museum-day', 'bihar', { district: 'patna', hoursAgo: 400 * 24 }],
  ['potter-wheel', 'bihar', { district: 'arwal' }],
  ['solar-lamps', 'bihar', { district: 'arwal' }],
  ['girls-football', 'bihar', { district: 'arwal', topics: ['four'] }],
  ['road-repair', 'bihar', { district: 'arwal' }],
  ['rain-forecast', 'bihar', { isUpdated: true }],
  ['mango-orchard', 'bihar'],
  ['folk-songs', 'bihar', { authors: ['one', 'two', 'three'] }],
  [
    'milk-cooperative',
    'bihar',
    { add: [{ blockType: 'relatedStory', article: 'story:seed-fair' }] },
  ],
  ['old-letters', 'bihar', { drawing: null }],
  ['weekly-market', 'bihar', { summary: null }],

  ['metro-art', 'delhi-ncr'],
  ['terrace-garden', 'delhi-ncr'],
  ['book-fair', 'delhi-ncr'],
  [
    'water-tank',
    'delhi-ncr',
    {
      sources: [{ name: 'नमूना स्रोत: कॉलोनी की बैठक का काल्पनिक रजिस्टर' }],
      add: [{ blockType: 'document', file: 'sample document' }],
    },
  ],
  ['cycle-lane', 'delhi-ncr', { label: 'exclusive' }],
  [
    'street-food',
    'delhi-ncr',
    { add: [{ blockType: 'gallery', images: ['photo', 'tall photo', 'photo', 'photo'] }] },
  ],

  ['apple-harvest', 'jammu-kashmir', { label: 'ground_report' }],
  ['snow-road', 'jammu-kashmir'],
  ['wood-carving', 'jammu-kashmir'],
  [
    'lake-boats',
    'jammu-kashmir',
    { add: [{ blockType: 'gallery', images: ['photo', 'tall photo', 'photo'] }] },
  ],
  ['saffron-field', 'jammu-kashmir'],
  ['winter-school', 'jammu-kashmir'],

  ['train-canteen', 'india'],
  [
    'wildlife-count',
    'india',
    {
      add: [
        {
          blockType: 'table',
          caption: 'नमूना तालिका: बहुत चौड़ी तालिका फ़ोन पर भी पढ़ी जा सके',
          rows: `जगह\t${Array.from({ length: 11 }, (_, i) => `साल ${i + 1}`).join('\t')}\n${[
            'पहली झील',
            'दूसरी झील',
            'घास का मैदान',
            'नदी का किनारा',
          ]
            .map((name, row) =>
              [name, ...Array.from({ length: 11 }, (_, i) => 120 + row * 45 + i * 13)].join('\t'),
            )
            .join('\n')}`,
          hasHeader: true,
        },
      ],
    },
  ],
  ['postal-van', 'india', { shape: 'small' }],
  [
    'sea-beach',
    'india',
    { add: [{ blockType: 'gallery', images: ['photo', 'tall photo', 'photo'] }] },
  ],

  ['island-ferry', 'world'],
  ['desert-train', 'world'],
  ['lighthouse', 'world', { shape: 'tall' }],
  [
    'kite-day',
    'world',
    { add: [{ blockType: 'gallery', images: ['photo', 'tall photo', 'photo'] }] },
  ],
  [
    'mountain-bakery',
    'world',
    {
      add: [{ blockType: 'image', image: 'small photo', caption: 'नमूना: छोटी फ़ोटो', small: true }],
    },
  ],
  ['river-museum', 'world'],

  ['calligraphy-class', 'muslim-world', { topics: ['three'] }],
  ['carpet-school', 'muslim-world', { topics: ['three'] }],
  ['oasis-library', 'muslim-world'],
  [
    'spice-market',
    'muslim-world',
    { add: [{ blockType: 'gallery', images: ['photo', 'tall photo', 'photo'] }] },
  ],
  ['old-observatory', 'muslim-world'],
  ['football-cup', 'muslim-world', { topics: ['four'] }],

  ['reading-habit', 'opinion', { label: 'opinion', authors: ['one'] }],
  ['village-pond', 'opinion', { label: 'opinion', authors: ['two'] }],
  ['phone-children', 'opinion', { label: 'opinion', authors: ['three'] }],
  ['slow-news', 'opinion', { label: 'opinion', authors: ['four'] }],

  ['making-kite', 'video'],
  ['clay-toys', 'video'],
  ['river-morning', 'video'],

  ['grandmother-recipe', 'articles'],
  ['letter-writing', 'articles'],

  ['tree-drive', 'press-release', { label: 'press_release', authors: ['four'] }],
  ['computer-course', 'press-release', { label: 'press_release', authors: ['four'] }],
  ['health-walk', 'press-release', { label: 'press_release', authors: ['four'] }],

  ['village-kabaddi', 'sports', { upright: true }],
  [
    'marathon',
    'sports',
    {
      add: [
        {
          blockType: 'embed',
          // The paper's own account, and a post number that does not exist.
          url: 'https://x.com/ismatimes/status/1',
          caption: 'नमूना: सोशल मीडिया पोस्ट का लिंक ऐसा दिखेगा। इसके पीछे कोई असली पोस्ट नहीं है।',
        },
      ],
    },
  ],
  ['chess-class', 'sports', { upright: true }],

  ['weather-app', 'tech', { upright: true }],
  ['school-robot', 'tech', { upright: true }],
  ['radio-club', 'tech'],

  ['en-pond-cleaning', 'bihar', { district: 'aurangabad', translationOf: 'pond-cleaning' }],
  ['en-apple-harvest', 'jammu-kashmir', { translationOf: 'apple-harvest' }],
  ['en-tea-garden', 'india', { label: 'exclusive' }],
  [
    'en-night-market',
    'delhi-ncr',
    { add: [{ blockType: 'gallery', images: ['photo', 'tall photo', 'photo'] }] },
  ],
  ['en-mountain-radio', 'world'],
  [
    'en-toy-lab',
    'tech',
    { add: [{ blockType: 'gallery', images: ['photo', 'tall photo', 'photo'] }] },
  ],
  [
    'en-craft-fair',
    'muslim-world',
    { add: [{ blockType: 'gallery', images: ['photo', 'tall photo', 'photo'] }] },
  ],
  ['en-lake-school', 'world', { label: 'ground_report' }],
  ['en-reading-essay', 'opinion', { label: 'opinion', authors: ['one'] }],
]

const TEXTS = { ...BIHAR_TEXTS, ...PLACE_TEXTS, ...MORE_TEXTS, ...ENGLISH_TEXTS }
const DRAWINGS: Drawing[] = ['hills', 'river', 'city', 'page']
const WRITERS: Writer[] = ['one', 'two', 'three', 'four']

/** The parts of a text. Extra blocks come after the third part, where a reporter would put them. */
function partsOf(key: string, add: Block[], after = 3): Part[] {
  const parts: Part[] = []
  for (const line of TEXTS[key].text.split('\n')) {
    const last = parts.at(-1)
    if (line.startsWith('## ')) parts.push({ h2: line.slice(3) })
    else if (!line.startsWith('- ')) parts.push(line)
    else if (last && typeof last === 'object' && 'list' in last) last.list.push(line.slice(2))
    else parts.push({ list: [line.slice(2)] })
  }
  parts.splice(after, 0, ...add.map((block) => ({ block })))
  return parts
}

function fromText(
  [key, section, { add = [], after, upright, ...options } = {}]: Plan,
  index: number,
): Sample {
  if (!TEXTS[key]) throw new Error(`No sample text for "${key}"`)
  const { headline, summary } = TEXTS[key]
  const isEnglish = key.startsWith('en-')
  const blocks = [...add]
  // Every third story also has a photo in the text.
  if (index % 3 === 0) blocks.push({ blockType: 'image', image: 'photo' })
  if ((section === 'video' || upright) && SAMPLE_VIDEO) {
    const caption = upright ? 'नमूना: खड़ा वीडियो ऐसा दिखेगा' : 'नमूना: वीडियो ऐसा दिखेगा'
    blocks.push({ blockType: 'embed', url: SAMPLE_VIDEO, caption, ...(upright && { upright }) })
  }
  return {
    key,
    language: isEnglish ? 'en' : 'hi',
    label: 'news',
    section,
    headline,
    summary,
    drawing: DRAWINGS[index % DRAWINGS.length],
    palette: Math.floor(index / 4) % 5,
    authors: [WRITERS[index % WRITERS.length]],
    // From four days to about a month ago, evenly.
    hoursAgo: 104 + index * 8,
    ...options,
    body: () => partsOf(key, blocks, after),
  }
}

export const SAMPLES: Sample[] = [...FIRST_SAMPLES, ...PLANS.map(fromText)]

/** One story for every step in the newsroom. Readers see none of them. */
export const DESK_STEPS = ['draft', 'review', 'back', 'scheduled', 'sensitive', 'removed'] as const
export const deskStory = (step: (typeof DESK_STEPS)[number]) => {
  const { headline, summary } = TEXTS[`desk-${step}`]
  return { headline, summary, parts: partsOf(`desk-${step}`, []) }
}
