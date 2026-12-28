import { writeFileSync } from 'node:fs'

import { missingFacts } from '../src/lib/missing-facts'
import { POLICY_TEXTS } from '../src/policy-texts'
import { POLICY_TEXTS_ENGLISH } from '../src/policy-texts-english'

/**
 * corepack pnpm policy-review writes docs/policy-review.html: the six policy pages for the meeting
 * with the owner and the lawyer. The pages come from src/policy-texts.ts, so they are always the same.
 */

/** Every promise in the texts that is the owner's choice: page, our wording, what it means in daily work. */
const DECISIONS: [string, string, string][] = [
  [
    'संपादकीय, स्वामित्व',
    'विज्ञापन देने वाले, नेता या मालिक का कारोबार खबर तय नहीं करते। मालिक से जुड़ी खबर में रिश्ता लिखा जाता है।',
    'मालिक भी किसी खबर को रुकवा नहीं सकते। हर ऐसी खबर में एक लाइन जोड़नी होगी।',
  ],
  [
    'संपादकीय',
    'नाम छिपाकर दी गई जानकारी अपवाद है और संपादक को स्रोत का नाम पता होता है।',
    'रिपोर्टर को हर बार संपादक को स्रोत बताना होगा।',
  ],
  [
    'संपादकीय, फ़ैक्ट चेक',
    'आरोप छापने से पहले दूसरे पक्ष से जवाब माँगा जाता है।',
    'फ़ोन या मैसेज का समय लिखकर रखें। जवाब न मिले तो खबर में लिखें।',
  ],
  [
    'संपादकीय',
    'अदालत के फ़ैसले तक "आरोपी" लिखते हैं, "अपराधी" नहीं।',
    'हेडलाइन पर भी लागू। पुलिस के प्रेस नोट की भाषा बदलनी होगी।',
  ],
  [
    'संपादकीय, फ़ैक्ट चेक',
    'अपराध, अदालत, सांप्रदायिक, नाबालिग और चुनाव की खबर "संवेदनशील" चुनी जाती है और दूसरा व्यक्ति मंज़ूरी देता है।',
    'सॉफ़्टवेयर खुद नहीं पहचानता कि खबर संवेदनशील है। किसी को हर बार निशान लगाना होगा। संपादक स्तर के कम से कम 2 लोग चाहिए।',
  ],
  [
    'संपादकीय',
    'खबर के बदले पैसा, उपहार या मुफ़्त यात्रा नहीं ली जाती।',
    'सभी रिपोर्टरों को बताएँ। प्रेस विज्ञप्ति पर पैसा लिया हो तो वह "प्रायोजित" होगी।',
  ],
  [
    'संपादकीय',
    'AI से बनी चीज़ पर साफ़ लिखा जाता है और हर बात इंसान जाँचता है।',
    'पुरानी वेबसाइट से आई तस्वीरों में AI से बने चित्र हैं या नहीं, यह देखना होगा। हों, तो कैप्शन में लिखें।',
  ],
  [
    'संपादकीय, फ़ैक्ट चेक',
    'पुरानी या दूसरी जगह की फ़ोटो पर तारीख, जगह और स्रोत लिखा जाता है।',
    'मंत्रालय की 2 नवंबर 2026 की सलाह भी यही कहती है। कैप्शन भरना रोज़ की आदत बनानी होगी।',
  ],
  [
    'संपादकीय',
    'रिपोर्टर उस मामले की खबर नहीं लिखते जिससे उनका या परिवार का फ़ायदा जुड़ा हो।',
    'रिपोर्टर को पहले बताना होगा। संपादक किसी और को खबर देंगे।',
  ],
  [
    'संपादकीय',
    'यौन हिंसा के पीड़ित और अपराध से जुड़े नाबालिग की पहचान कभी नहीं छपती।',
    'फ़ोटो, पता, स्कूल और रिश्तेदारों के नाम भी जाँचें। पुरानी खबरों में ऐसी पहचान हो, तो हटाएँ।',
  ],
  [
    'संपादकीय',
    'दूसरों के लेख और फ़ोटो बिना अनुमति नहीं छपते।',
    'WhatsApp या Google से मिली फ़ोटो सीधे नहीं लगा सकते।',
  ],
  [
    'फ़ैक्ट चेक',
    'आँकड़े दोबारा गिने जाते हैं, फ़ोटो को तस्वीर से खोजकर देखा जाता है और सोशल मीडिया पोस्ट का पहला स्रोत ढूँढा जाता है।',
    'सॉफ़्टवेयर यह नहीं करता। रिपोर्टर को यह तरीका सिखाना होगा। जो काम न होता हो, वह लाइन हटा दें।',
  ],
  [
    'सुधार',
    'तथ्य की गलती पर तारीख के साथ नोट लगता है। गंभीर गलती पर खेद जताया जाता है।',
    'नोट छपने के बाद हटाया नहीं जा सकता। संपादक ही जोड़ सकते हैं।',
  ],
  [
    'सुधार',
    'शिकायत मिलने की सूचना 24 घंटे में, फ़ैसला 15 दिन में।',
    'सूचना अपने आप नहीं जाती। किसी को हर दिन, छुट्टी में भी, संदेश देखकर ईमेल भेजना होगा। न हो सके तो समय बढ़ाएँ।',
  ],
  [
    'सुधार',
    'जिसका खबर में ज़िक्र है, उसका जवाब मुफ़्त में उसी खबर में जोड़ा जाता है।',
    'जवाब जाँचना और खबर बदलना संपादक का काम होगा।',
  ],
  [
    'सुधार',
    'बरी होने पर फ़ैसले की कॉपी मिले तो पुरानी खबर में यह लिखा जाता है।',
    'पुरानी खबरें खोजकर बदलनी होंगी।',
  ],
  [
    'सुधार',
    'खबर हटाना आख़िरी रास्ता है। पैसे लेकर खबर नहीं हटती।',
    'हटाने से पहले संपादक कारण लिखेंगे। सॉफ़्टवेयर कारण के बिना नहीं हटाता।',
  ],
  ['सुधार', 'सुरक्षा या पहचान के मामले में "तुरंत" लिखे संदेश पहले देखे जाते हैं।', 'कोई एक व्यक्ति इसके लिए तय करें।'],
  ['फ़ैक्ट चेक', 'पाठक दावा भेज सकते हैं, पर हर दावे की जाँच का वादा नहीं है।', 'ज़्यादा संदेश आ सकते हैं।'],
  [
    'निजता',
    'आपकी जानकारी माँगने, ठीक करने या मिटाने पर 30 दिन में जवाब।',
    'एडमिन पैनल से सूची निकालकर या मिटाकर जवाब देंगे। नए कानून में शिकायत के लिए ज़्यादा से ज़्यादा 90 दिन बताए गए हैं।',
  ],
  [
    'निजता',
    'संपर्क के संदेश एक तय समय तक रखे जाते हैं। हमारा सुझाव: 1 साल।',
    'सॉफ़्टवेयर उन्हें अपने आप नहीं मिटाता। एडमिन को हर महीने मिटाना होगा, और ईमेल की कॉपी भी।',
  ],
  [
    'निजता',
    'न्यूज़लेटर बंद करने वाले का ईमेल माँगने पर पूरी तरह मिटाया जाता है।',
    'अपने आप सिर्फ़ वे ईमेल मिटते हैं जिनकी पुष्टि 7 दिन में नहीं हुई।',
  ],
  [
    'निजता',
    'बड़ी घटना होने पर हम कानून के हिसाब से लोगों को बताएँगे।',
    'तय करें कि ऐसी घटना में कौन ज़िम्मेदार होगा।',
  ],
  [
    'निजता',
    'Hostinger, Cloudflare और Google के नाम लिखे हैं।',
    'यह वेबसाइट चालू करने की मौजूदा योजना है। योजना बदले तो पेज भी बदलें।',
  ],
  [
    'शर्तें',
    'पूरी खबर, फ़ोटो या वीडियो के लिए लिखित अनुमति चाहिए। लिंक और कुछ लाइनें खुली हैं।',
    'अनुमति के ईमेल का जवाब कौन देगा, यह तय करें।',
  ],
  ['शर्तें', 'भेजा हुआ लेख भेजने वाले का रहता है। हम उसे उसके नाम से छाप सकते हैं।', 'लेख लेते समय यही शर्त बताएँ।'],
  ['निजता', 'पाठकों की जानकारी बेची नहीं जाती।', 'ईमेल की सूची किसी विज्ञापन देने वाले को नहीं दे सकते।'],
  [
    'शर्तें',
    'किसी की सामग्री बिना अनुमति छपी हो, तो जाँचकर हटाते हैं या नाम जोड़ते हैं।',
    'ऐसी शिकायत का जवाब कौन देगा, यह तय करें।',
  ],
  ['शर्तें', 'विवाद दिल्ली की अदालतों में।', 'यह पुरानी वेबसाइट से लिया गया है। वकील से पूछें।'],
]

/** What the software does not do. The texts promise nothing about it, but people must know. */
const GAPS = [
  'संपर्क के संदेश और न्यूज़लेटर बंद करने वालों के ईमेल अपने आप नहीं मिटते।',
  'शिकायत मिलने का ईमेल अपने आप नहीं जाता।',
  'हर महीने की शिकायत रिपोर्ट के लिए कोई पेज नहीं है।',
  'कुकी वाली सूचना सिर्फ़ जानकारी देती है। भारत के पाठक से Google Analytics या विज्ञापन के लिए पहले "हाँ" या "नहीं" नहीं पूछा जाता। यूरोप के देशों में Google की गिनती शुरू में बंद रहती है।',
  'वेबसाइट पाठक की उम्र नहीं पूछती।',
  'न्यूज़रूम के काम का रिकॉर्ड (किसने क्या बदला) कभी नहीं मिटाया जा सकता। उसमें साथियों के नाम हैं।',
  'पुरानी वेबसाइट से आई किसी फ़ोटो में क्रेडिट दर्ज नहीं है। वे खबरें नई जाँच से भी नहीं गुज़रीं।',
  'सभी 6 पेज एक साथ छापें, क्योंकि वे एक-दूसरे के लिंक देते हैं।',
]

const QUESTIONS = [
  'शिकायत अधिकारी: IT नियम 2021 का नियम 11 भारत में रहने वाला शिकायत अधिकारी, उसका नाम और संपर्क वेबसाइट पर, और 15 दिन में फ़ैसला कहता है। नियम 10 में 24 घंटे में सूचना की बात है। 23 दिसंबर 2026 को मंत्री ने लोकसभा में बताया कि आचार संहिता और तीन स्तर वाली शिकायत व्यवस्था पर अभी अदालत की रोक है और मामला दिल्ली हाई कोर्ट में है। क्या फिर भी हम यह वादा अपनी मर्ज़ी से करें?',
  'रोक किन हिस्सों पर है: सिर्फ़ नियम 9(1) और 9(3), या उनसे जुड़े नियम 10 से 17 भी? क्या यह रोक हम पर भी लागू है, जो उस मुकदमे में नहीं हैं?',
  'हर महीने की शिकायत रिपोर्ट: नियम 18(3) और 19 इसे वेबसाइट पर छापने को कहते हैं। क्या यह अभी ज़रूरी है?',
  'स्व-नियामक संस्था: नियम 11(2)(d) सदस्य बनने को कहता है। क्या हमें अभी जुड़ना चाहिए? किस संस्था से?',
  'मंत्रालय को जानकारी: नियम 18 में 30 दिन के भीतर संस्था का ब्योरा देने की बात है। क्या पहले दिया गया था? नई वेबसाइट के लिए दोबारा देना होगा?',
  'मंत्रालय की 2 नवंबर 2026 की सलाह (फ़ोटो-वीडियो पर तारीख, पीड़ित की पहचान, AI सामग्री, नक्शे): हमारे लेख में कुछ और जोड़ना चाहिए?',
  'DPDP कानून 2023 और नियम 2025: मुख्य ज़िम्मेदारियाँ 14 मई 2027 से बताई गई हैं (कुछ जगह 13 मई लिखा है)। सही तारीख की पुष्टि करें। सरकारी वेबसाइट हम नहीं खोल पाए।',
  'क्या Google Analytics और विज्ञापन के लिए पाठक से पहले साफ़ सहमति लेनी होगी? 18 साल से कम के पाठकों पर निगरानी और उनके लिए चुने गए विज्ञापन की मनाही (धारा 9) का हम पर क्या असर है, जब हम उम्र नहीं जानते?',
  'सहमति की सूचना किन भाषाओं में देनी होगी? पुराने न्यूज़लेटर पाठकों को दोबारा बताना होगा?',
  'नियमों में जानकारी और लॉग कम से कम एक साल रखने की बात बताई गई है। यह हमारे "माँगने पर मिटा देंगे" वाले वादे से कैसे मेल खाएगा?',
  'क्या निजता नीति में डेटा सुरक्षा बोर्ड (Data Protection Board) से शिकायत का तरीका अभी लिखना चाहिए, या कानून लागू होने पर?',
  'दिल्ली की अदालतें: मालिक का पता और अख़बार का दफ़्तर देखकर क्या यह शर्त ठीक है? आम पाठक पर यह टिकेगी?',
  'शर्तों में ज़िम्मेदारी की सीमा वाली लाइन क्या सही और उचित है?',
  'प्रेस और पत्रिका पंजीकरण अधिनियम 2023: क्या पंजीकरण संख्या, मालिक और प्रकाशक का नाम वेबसाइट पर लिखना ज़रूरी है? साल 2000 का पंजीकरण नए कानून में चालू है?',
  'क्या भारतीय प्रेस परिषद में हमारी वेबसाइट की शिकायत हो सकती है, या सिर्फ़ छपे अख़बार की?',
]

const SOURCES: [string, string][] = [
  [
    'IT नियम 2021, मंत्रालय का मई 2026 में डाला गया रूप',
    'https://www.mib.gov.in/sites/default/files/2026-05/it-rules-2021-2.pdf',
  ],
  [
    'मंत्रालय की सलाह, 2 नवंबर 2026',
    'https://mib.gov.in/sites/default/files/2026-11/advisory-02112026-hindi.pdf',
  ],
  [
    'रोक की खबर, 23 दिसंबर 2026 (समाचार, सरकारी नहीं)',
    'https://www.nationpress.com/national/digital-news-ethics-code-stuck-in-delhi-hc',
  ],
  [
    'DPDP कानून 2023',
    'https://prsindia.org/files/bills_acts/bills_parliament/2023/Digital_Personal_Data_Protection_Act,_2023.pdf',
  ],
  [
    'DPDP की तारीखें (वकीलों की फ़र्म का लेख, सरकारी नहीं)',
    'https://www.amsshardul.com/wp-content/uploads/2025/11/Regulatory-Alert-Enforcement-of-DPDP-Act-and-Notification-of-DPDP-Rules.pdf',
  ],
  ['प्रेस परिषद: पत्रकारिता के आचरण के मानदंड 2026', 'https://presscouncil.nic.in/Pdf/Norms2026.pdf'],
  ['पंजीयक का नया नाम और 2023 का कानून', 'https://prgi.gov.in/hi/about-us/prp-act-2023'],
  ['AdSense: निजता नीति में क्या होना चाहिए', 'https://support.google.com/adsense/answer/1348695'],
  ['Google Analytics और निजता', 'https://support.google.com/analytics/answer/6004245'],
]

const safe = (text: string) => text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`)
/** Links keep their address in print. Missing facts are marked. */
const inline = (text: string) =>
  safe(text)
    .replace(/\[(NEEDS INPUT[^\]]*)\]/g, '<mark>[$1]</mark>')
    .replace(/\[([^\][]+)\]\(([^)\s]+)\)/g, '<u>$1</u> <small>($2)</small>')

function page(text: string) {
  const html: string[] = []
  let isList = false
  for (const line of text.split('\n')) {
    const isItem = line.startsWith('- ')
    if (isItem !== isList) html.push(isItem ? '<ul>' : '</ul>')
    isList = isItem
    if (isItem) html.push(`<li>${inline(line.slice(2))}</li>`)
    else if (line.startsWith('## ')) html.push(`<h3>${inline(line.slice(3))}</h3>`)
    else html.push(`<p>${inline(line)}</p>`)
  }
  if (isList) html.push('</ul>')
  return html.join('\n')
}

const facts = POLICY_TEXTS.map(({ title, text }) => ({
  title,
  missing: [...new Set(missingFacts(text))],
}))
const line = '<span class="line"></span>'
const html = `<!doctype html>
<html lang="hi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>ISMA TIMES: नीतियों की समीक्षा</title>
<style>
:root { color-scheme: light; }
body { background: #fff; color: #14171c; font: 16px/1.7 'Noto Sans Devanagari', 'Kohinoor Devanagari', 'Nirmala UI', Mangal, sans-serif; margin: 0 auto; max-width: 820px; padding: 24px 20px 60px; }
h1, h2, h3 { line-height: 1.4; }
h1 { border-bottom: 4px solid #e3a72f; font-size: 28px; padding-bottom: 10px; }
h2 { font-size: 23px; margin: 40px 0 10px; }
h3 { font-size: 17.5px; margin: 22px 0 4px; }
p { margin: 6px 0; }
ul, ol { margin: 6px 0; padding-left: 24px; }
li { margin: 4px 0; }
mark { background: #ffe08a; font-weight: 700; padding: 1px 3px; }
small { color: #5b6472; font-size: 12.5px; overflow-wrap: anywhere; }
table { border-collapse: collapse; font-size: 14px; line-height: 1.55; width: 100%; }
th, td { border: 1px solid #b9c0ca; padding: 7px 8px; text-align: left; vertical-align: top; }
th { background: #0f1b2d; color: #fff; }
.box { background: #f5f7fa; border-left: 4px solid #e3a72f; padding: 10px 16px; }
.sign { border: 1.5px solid #14171c; margin-top: 26px; padding: 12px 16px; }
.sign p { margin: 12px 0; }
.line { border-bottom: 1px solid #14171c; display: inline-block; height: 1.2em; min-width: 62%; }
.policy { border-top: 2px solid #0f1b2d; margin-top: 48px; padding-top: 4px; }
@page { margin: 16mm 14mm; size: A4; }
@media print {
  body { font-size: 11.5pt; max-width: none; padding: 0; }
  .policy { break-before: page; border-top: 0; margin-top: 0; }
  tr, li, .sign, .box { break-inside: avoid; }
  h2, h3 { break-after: avoid; }
  th { background: #fff; color: #000; }
  mark { background: #ffe08a; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
}
</style>
</head>
<body>
<h1>ISMA TIMES: 6 नीति पेजों की समीक्षा</h1>
<div class="box">
<p><b>यह मसौदा है।</b> इसे किसी वकील ने मंज़ूर नहीं किया है, और कुछ भी छपा नहीं है। पीले निशान वाली जगहों की जानकारी अभी चाहिए।</p>
<p>पहले मालिक फ़ैसले करें, फिर वकील देखें, फिर पैनल में बदलाव करें। सभी 6 पेज एक साथ छापें।</p>
</div>

<h2>1. फ़ैसले: इन वादों से मालिक को सहमत होना है</h2>
<table>
<thead><tr><th>#</th><th>पेज</th><th>हमारा सुझाव</th><th>रोज़ के काम में इसका मतलब</th><th>हाँ / बदलें</th></tr></thead>
<tbody>
${DECISIONS.map((row, index) => `<tr><td>${index + 1}</td>${row.map((cell) => `<td>${safe(cell)}</td>`).join('')}<td></td></tr>`).join('\n')}
</tbody>
</table>

<h2>2. जो जानकारी अभी चाहिए</h2>
<table>
<thead><tr><th>पेज</th><th>क्या चाहिए</th><th>जवाब</th></tr></thead>
<tbody>
${facts.flatMap(({ title, missing }) => missing.map((what) => `<tr><td>${safe(title)}</td><td><mark>${safe(what)}</mark></td><td style="width:38%"></td></tr>`)).join('\n')}
</tbody>
</table>
<p>यह भी जाँचें: टीम के तीनों नाम और पद, संस्थापकों के नामों की हिन्दी वर्तनी, और अख़बार अब भी साप्ताहिक है या नहीं।</p>

<h2>3. सॉफ़्टवेयर अभी क्या नहीं करता</h2>
<ul>${GAPS.map((gap) => `<li>${safe(gap)}</li>`).join('\n')}</ul>

<h2>4. वकील से सवाल</h2>
<ol>${QUESTIONS.map((question) => `<li>${safe(question)}</li>`).join('\n')}</ol>

<h2>5. जो स्रोत देखे गए (27 दिसंबर 2026)</h2>
<ul>${SOURCES.map(([name, url]) => `<li><a href="${safe(url)}">${safe(name)}</a> <small>${safe(url)}</small></li>`).join('\n')}</ul>

${POLICY_TEXTS.map(
  ({ slug, title, description, text }, index) => `<section class="policy">
<h2>पेज ${index + 1}: ${safe(title)}</h2>
<p><small>पता: /${slug}/</small></p>
<p><small>Google के लिए विवरण: ${safe(description)}</small></p>
${page(text)}
<h2 lang="en">English: ${safe(POLICY_TEXTS_ENGLISH[slug].title)}</h2>
<p lang="en"><small>Address: /en/${slug}/</small></p>
<p lang="en"><small>Description for Google: ${safe(POLICY_TEXTS_ENGLISH[slug].description)}</small></p>
<div lang="en">${page(POLICY_TEXTS_ENGLISH[slug].text)}</div>
<div class="sign">
<p>☐ मंज़ूर &nbsp;&nbsp;&nbsp; ☐ बदलाव चाहिए</p>
<p>बदलाव: ${line}</p>
<p>${line}</p>
<p>नाम और तारीख: ${line}</p>
</div>
</section>`,
).join('\n')}
</body>
</html>
`
writeFileSync('docs/policy-review.html', html)
for (const { title, text } of POLICY_TEXTS) {
  const plain = text.replace(/\]\([^)]*\)/g, ']')
  console.log(
    `${title}: ${plain.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length} words`,
  )
}
process.exit(0)
