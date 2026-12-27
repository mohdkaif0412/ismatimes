import type { Page } from './payload-types'

type Seed = {
  slug: Page['slug']
  title: string
  language: 'hi' | 'en'
  ready: boolean
  text: string
}

/**
 * The first text of the fixed pages. "## " starts a heading and "- " a list line.
 *
 * ready: only facts the publisher gave us, so it is published at once.
 * Everything else is saved as a draft: readers of the live site cannot open it until an editor has
 * filled in every [NEEDS INPUT], checked the text and pressed publish.
 */
export const PAGE_SEEDS: Seed[] = [
  {
    slug: 'about-us',
    title: 'About ISMA TIMES',
    language: 'en',
    ready: true,
    // The publisher's own text from the old website. Only spelling was corrected.
    text: `The ISMA TIMES is a bilingual (Hindi and English) weekly newspaper registered with Registrar Newspaper of India in 2000. The Founders of ISMA TIMES were Late Shri Professor Puran Chand Gururani and Late Prof. Shri Subash Chandra and now running by an experienced team with the motto to spread humanity, peace and brotherhood globally.
The ISMA TIMES is not only a paper to spread and raise the national and international issues but a mouthpiece of common people by raising the international issues in front of UN bodies. We welcome all like-minded people to become part of ISMA TIMES. We are totally against any type of war, violence, atrocities, crimes on any human in any part of the world.
We welcome like-minded people to come forward and raise the voice with us against hunger, poverty, crime, atrocities, wars, diseases, natural calamities, corruption, inequality, adulteration, etc. We welcome everyone who wish to work for sake of humanity, peace, development.
## Founder members
- Late Shri Prof. P. C. Gururani
- Late Shri Prof. Subash Chandra
- Mr. Mohammad Ismail
## Notice
ISMA-Times does not guarantee, directly or indirectly, the quality or efficacy of any product or services described in the advertisements or other material which is commercial in nature in this Newspaper. Furthermore, ISMA-Times assumes no responsibility for the consequences attributable to inaccuracies or errors in the printing of any published material from the news agencies or articles contributed by readers. It is not necessary to agree with the views published in this Newspaper. All disputes to be settled in Delhi Courts only.`,
  },
  {
    slug: 'team',
    title: 'हमारी टीम',
    language: 'hi',
    ready: true,
    text: `## Mohammad Ismail
Publisher-cum-Editor
## Farhan Siddiqui
Executive Editor
## Mohammad Parvez
Managing Editor`,
  },
  {
    slug: 'contact-us',
    title: 'संपर्क करें',
    language: 'hi',
    ready: true,
    text: `खबर की सूचना, सुझाव, शिकायत या गलती बताने के लिए हमें लिखें। नीचे का फ़ॉर्म भर सकते हैं, या ईमेल और फ़ोन से संपर्क कर सकते हैं।`,
  },
  {
    slug: 'advertise',
    title: 'विज्ञापन दें',
    language: 'hi',
    ready: true,
    text: `ISMA TIMES की वेबसाइट पर अपने संस्थान, दुकान, स्कूल या कार्यक्रम का विज्ञापन दें। हर विज्ञापन पर साफ़ "विज्ञापन" लिखा रहता है, और पैसे लेकर छपी सामग्री पर सबसे ऊपर "प्रायोजित" लिखा होता है। विज्ञापन देने से हमारी खबरों पर कोई असर नहीं पड़ता।`,
  },
  {
    slug: 'editorial-policy',
    title: 'संपादकीय नीति',
    language: 'hi',
    ready: false,
    text: `यह पेज बताता है कि ISMA TIMES में खबरें कैसे चुनी, जाँची और छापी जाती हैं।
## खबर कैसे छपती है
- हर खबर छपने से पहले संपादक जाँचते हैं। रिपोर्टर अपनी खबर खुद नहीं छाप सकते।
- अपराध, अदालत, सांप्रदायिक मामलों, नाबालिगों और चुनाव की खबरों पर एक दूसरे व्यक्ति की मंज़ूरी भी ज़रूरी है।
- ऐसी खबरों में कम से कम एक नामित स्रोत और संबंधित पक्ष का जवाब होना चाहिए। जवाब न मिले तो खबर में लिखा जाता है कि जवाब माँगा गया।
- पीड़ितों और नाबालिगों की पहचान नहीं छापी जाती।
## खबर, विचार और विज्ञापन अलग हैं
- विचार, प्रेस विज्ञप्ति और प्रायोजित सामग्री पर सबसे ऊपर साफ़ लिखा होता है कि वह क्या है।
- विज्ञापन देने वाले हमारी खबरें तय नहीं करते।
## आर्टिफ़िशियल इंटेलिजेंस (AI)
[NEEDS INPUT] क्या न्यूज़रूम AI का इस्तेमाल करता है, और कहाँ?
## इस नीति के लिए ज़िम्मेदार
[NEEDS INPUT] ज़िम्मेदार संपादक का नाम और नीति की तारीख।`,
  },
  {
    slug: 'corrections',
    title: 'सुधार नीति',
    language: 'hi',
    ready: false,
    text: `गलती होने पर हम उसे मानते हैं और खुलकर सुधारते हैं।
## गलती कैसे बताएँ
संपर्क पेज के फ़ॉर्म से लिखें। खबर का लिंक दें और बताएँ कि क्या गलत है। सही जानकारी का स्रोत भी भेज सकें तो अच्छा है।
## हम क्या करते हैं
- तथ्य की गलती ठीक करने पर खबर में "सुधार" नोट जोड़ा जाता है, जिसमें तारीख और बदलाव लिखा होता है। यह नोट बाद में हटाया नहीं जाता।
- वर्तनी की छोटी गलती बिना नोट के ठीक की जा सकती है।
- जो खबर हटाई जाती है, उसका रिकॉर्ड और कारण न्यूज़रूम में रहता है।
## कितने समय में
[NEEDS INPUT] आप कितने समय में जवाब देने का वादा करते हैं?
## शिकायत अधिकारी
[NEEDS INPUT] शिकायत अधिकारी का नाम और ईमेल। डिजिटल समाचार प्रकाशकों के लिए IT नियम 2021 में इसकी शर्त है। वकील से जाँच कराएँ।`,
  },
  {
    slug: 'fact-check-policy',
    title: 'फ़ैक्ट चेक नीति',
    language: 'hi',
    ready: false,
    text: `## हम क्या जाँचते हैं
- नाम, पद, जगह, तारीख और आँकड़े
- बयान किसने, कब और कहाँ दिया
- फ़ोटो और वीडियो कहाँ के हैं और कब के हैं
## कैसे जाँचते हैं
- पहले मूल स्रोत देखते हैं: दस्तावेज़, आदेश, अधिकारी या मौके पर मौजूद व्यक्ति।
- सोशल मीडिया की पोस्ट को अकेले सबूत नहीं मानते।
- जो बात पक्की नहीं है, उसे पक्का नहीं लिखते।
## अभी क्या तय करना है
[NEEDS INPUT] फ़ैक्ट चेक कौन करता है, और क्या दो स्रोत हर खबर में ज़रूरी हैं?`,
  },
  {
    slug: 'ownership',
    title: 'स्वामित्व और पैसा',
    language: 'hi',
    ready: false,
    text: `## अख़बार
ISMA TIMES हिंदी और अंग्रेज़ी का साप्ताहिक अख़बार है, जो 2000 से भारत के समाचार पत्र पंजीयक (RNI) के पास पंजीकृत है।
RNI पंजीकरण संख्या: [NEEDS INPUT]
## प्रकाशक
Mohammad Ismail, Publisher-cum-Editor
## संस्थापक
- स्व. प्रो. पूरन चंद गुरुरानी
- स्व. प्रो. सुभाष चंद्र
- मोहम्मद इस्माइल
## मालिक
[NEEDS INPUT] मालिक का नाम: व्यक्ति, कंपनी या ट्रस्ट, और पंजीकृत पता।
## कमाई कहाँ से होती है
[NEEDS INPUT] जो सच हो वही रखें: विज्ञापन, प्रायोजित सामग्री, पाठकों का सहयोग, अख़बार की बिक्री।`,
  },
  {
    slug: 'privacy-policy',
    title: 'निजता नीति',
    language: 'hi',
    ready: false,
    // Describes what this software really does. Change it whenever the software changes.
    text: `यह पेज बताता है कि ISMA TIMES की वेबसाइट आपकी कौन सी जानकारी लेती है और क्यों।
## बिना कुछ भरे वेबसाइट पढ़ने पर
- हम गिनते हैं कि किस खबर को कितनी बार पढ़ा गया, पाठक मोबाइल पर है या कंप्यूटर पर, और किस तरह की वेबसाइट से आया। यह सिर्फ़ कुल गिनती है। इसमें आपका नाम, IP पता या कोई पहचान सेव नहीं होती।
- बहुत ज़्यादा अनुरोध रोकने के लिए आपके IP पते का एक बदला हुआ रूप थोड़ी देर कंप्यूटर की मेमोरी में रहता है। वह सेव नहीं होता।
- अक्षरों का आकार बदलने पर आपकी पसंद आपके ही फ़ोन में रहती है।
## Google
- यह वेबसाइट Google Analytics से पाठकों की गिनती करती है और Google AdSense के विज्ञापन दिखाती है। Google इसके लिए कुकी का इस्तेमाल कर सकता है।
- विज्ञापन की पसंद आप adssettings.google.com पर बदल सकते हैं।
- वीडियो चलाने पर वह YouTube से आता है। चलाने से पहले YouTube को कुछ नहीं भेजा जाता।
## न्यूज़लेटर
हम आपका ईमेल, भाषा और सहमति का समय रखते हैं। पुष्टि के बिना न्यूज़लेटर शुरू नहीं होता, और पुष्टि न करने पर ईमेल 7 दिन बाद मिट जाता है। हर ईमेल में बंद करने का लिंक होता है।
## संपर्क फ़ॉर्म
हम आपका नाम, ईमेल, विषय और संदेश रखते हैं, ताकि जवाब दे सकें।
[NEEDS INPUT] संदेश कितने समय तक रखे जाएँगे?
## आपके अधिकार
आप अपनी जानकारी की कॉपी माँग सकते हैं या उसे मिटाने को कह सकते हैं। संपर्क पेज से लिखें।
## जानकारी के लिए ज़िम्मेदार
[NEEDS INPUT] ज़िम्मेदार व्यक्ति का नाम और ईमेल, और इस नीति की तारीख। छापने से पहले वकील से जाँच कराएँ।`,
  },
  {
    slug: 'terms',
    title: 'नियम और शर्तें',
    language: 'hi',
    ready: false,
    text: `## सामग्री का इस्तेमाल
- वेबसाइट की खबरें, फ़ोटो और वीडियो ISMA TIMES या उनके मूल मालिकों के हैं।
- आप खबर का लिंक खुलकर शेयर कर सकते हैं। पूरी खबर या फ़ोटो कहीं और छापने से पहले लिखित अनुमति लें।
## विज्ञापन और दूसरी वेबसाइटें
विज्ञापन में बताए गए सामान या सेवा की गारंटी ISMA TIMES नहीं देता। दूसरी वेबसाइटों की सामग्री के लिए वे खुद ज़िम्मेदार हैं।
## विवाद
सभी विवादों का निपटारा सिर्फ़ दिल्ली की अदालतों में होगा।
## अभी क्या तय करना है
[NEEDS INPUT] नीति की तारीख। छापने से पहले वकील से जाँच कराएँ।`,
  },
]

const text = (value: string) => ({
  type: 'text',
  text: value,
  format: 0,
  style: '',
  mode: 'normal',
  detail: 0,
  version: 1,
})
const block = (type: string, children: object[], extra: object = {}) => ({
  type,
  children,
  format: '',
  indent: 0,
  version: 1,
  direction: 'ltr',
  ...extra,
})

export function pageBody(source: string): Page['body'] {
  const children: { type: string; children: object[] }[] = []
  for (const line of source.split('\n').filter(Boolean)) {
    if (line.startsWith('## ')) {
      children.push(block('heading', [text(line.slice(3))], { tag: 'h2' }))
    } else if (line.startsWith('- ')) {
      const open = children.at(-1)
      const list =
        open?.type === 'list'
          ? open
          : block('list', [], { listType: 'bullet', tag: 'ul', start: 1 })
      if (list !== open) children.push(list)
      list.children.push(
        block('listitem', [text(line.slice(2))], { value: list.children.length + 1 }),
      )
    } else children.push(block('paragraph', [text(line)]))
  }
  return { root: block('root', children) } as unknown as Page['body']
}
