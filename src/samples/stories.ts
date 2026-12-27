import type { Drawing } from './pictures'

/**
 * Sample stories that show what the design can do. Every headline starts with "नमूना", the places
 * and people do not exist, and nothing here can be mistaken for news.
 */
type Part = string | { h2: string } | { list: string[] } | { block: Record<string, unknown> }
export type Sample = {
  key: string
  label: 'live' | 'ground_report' | 'opinion' | 'explainer' | 'sponsored' | 'news'
  section: string
  headline: string
  summary: string
  drawing: Drawing
  palette: number
  author: 'one' | 'two' | 'desk'
  /** All are a few days old, so that real stories stay at the top. */
  hoursAgo: number
  topics?: boolean
  sources?: { name: string; url?: string }[]
  corrections?: string[]
  isUpdated?: boolean
  /** "photo" in a block is replaced with a drawn picture. */
  body: (minutesAgo: (minutes: number) => string) => Part[]
}

const FILLER = [
  'यह सिर्फ़ नमूने का पैराग्राफ़ है। इसे इसलिए लिखा गया है कि आप देख सकें कि असली खबर छपने पर पेज कैसा दिखेगा, अक्षर कितने बड़े होंगे और लाइनों के बीच कितनी जगह रहेगी।',
  'इस पैराग्राफ़ में कोई जानकारी नहीं है। जब आपके रिपोर्टर असली खबर लिखेंगे, तब यहाँ उनकी रिपोर्ट होगी: क्या हुआ, कहाँ हुआ, किसने बताया और आगे क्या होगा।',
  'लंबी खबर को छोटे पैराग्राफ़ में बाँटने से फ़ोन पर पढ़ना आसान होता है। दो या तीन वाक्यों के बाद नया पैराग्राफ़ शुरू करना अच्छा रहता है।',
  'खबर के बीच में फ़ोटो, कथन, तालिका या घटनाक्रम जोड़े जा सकते हैं। संपादक इन्हें admin में एक बटन से लगाते हैं, इसके लिए किसी कोड की ज़रूरत नहीं है।',
]

export const SAMPLES: Sample[] = [
  {
    key: 'live',
    label: 'live',
    section: 'india',
    headline: 'नमूना: लाइव अपडेट का पेज ऐसा दिखेगा',
    summary: 'यह नमूना है, असली खबर नहीं। चुनाव या बड़े कार्यक्रम के दिन नई बात सबसे ऊपर जुड़ती जाएगी।',
    drawing: 'city',
    palette: 0,
    author: 'desk',
    hoursAgo: 75,
    topics: true,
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
    author: 'one',
    hoursAgo: 77,
    topics: true,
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
    summary: 'यह नमूना है, असली खबर नहीं। हर शीर्षक एक सवाल है और उसके नीचे छोटा जवाब।',
    drawing: 'page',
    palette: 4,
    author: 'two',
    hoursAgo: 80,
    body: () => [
      FILLER[0],
      { h2: 'पहला सवाल: यह विषय क्या है?' },
      FILLER[1],
      { h2: 'दूसरा सवाल: इसका असर किस पर होगा?' },
      FILLER[2],
      { h2: 'तीसरा सवाल: आगे क्या होगा?' },
      FILLER[3],
      FILLER[1],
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
    author,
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
    author: 'desk',
    hoursAgo: 100 + index,
    body: () => FILLER.slice(0, 3),
  })),
]
