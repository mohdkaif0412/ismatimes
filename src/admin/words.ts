/**
 * The newsroom in two languages. In the code its texts are written in Hindi, and this list holds
 * the English for each one. A test fails when a text has no English.
 */
export type AdminLanguage = 'en' | 'hi'
export const adminLanguage = (value: unknown): AdminLanguage => (value === 'hi' ? 'hi' : 'en')

const ENGLISH: Record<string, string> = {
  'सबसे नया बैकअप': 'Newest backup',
  'कोई नहीं': 'none',
  'बैकअप की जानकारी अभी नहीं मिली।': 'The backups could not be looked up just now.',
  'बैकअप में गड़बड़ है। डेवलपर को बताएँ।': 'Something is wrong with the backups. Tell the developer.',

  // Releases from PIB
  'PIB से आई': 'From PIB',
  'PIB की नई विज्ञप्तियाँ अभी लाएँ': 'Get new PIB releases now',
  'PIB से ला रहे हैं… एक मिनट तक लग सकता है': 'Getting them from PIB… this can take a minute',
  'कोई नई विज्ञप्ति नहीं है।': 'There are no new releases.',
  'नए ड्राफ़्ट': 'New drafts',
  'नहीं आ सकीं, अगली बार फिर कोशिश होगी': 'Could not be brought, will be tried again next time',
  'PIB की वेबसाइट से जवाब नहीं मिला। थोड़ी देर बाद फिर कोशिश करें।':
    'The PIB website did not answer. Please try again in a little while.',
  'PIB की नई विज्ञप्तियाँ अपने आप ड्राफ़्ट में लाएँ': 'Bring new PIB releases as drafts',
  'सरकार की हिन्दी और अंग्रेज़ी विज्ञप्तियाँ हर 15 मिनट में ड्राफ़्ट बनकर आती हैं। अपने आप कुछ नहीं छपता। जिस ड्राफ़्ट को 7 दिन तक कोई नहीं बदलता, वह हट जाता है।':
    'Government releases in Hindi and English arrive as drafts every 15 minutes. Nothing is published by itself. A draft that nobody changes for 7 days is deleted.',

  'कोई और अभी इसमें लिख रहा है। उनका काम पूरा होने पर फिर कोशिश करें, या इसे खोलकर "काम लें" दबाएँ।':
    'Somebody else is writing here right now. Try again when they have finished, or open it and press "Take over".',

  // What a draft in the list still needs
  'अभी बाकी है': 'Still missing',
  'छपने के लिए तैयार': 'Ready to publish',
  'नई हेडलाइन': 'New headline',
  अनुवाद: 'Translation',

  // Stories from free sources
  'मुफ़्त स्रोतों से आई': 'Free news',
  'सभी स्रोत': 'All sources',
  'नई खबरें अभी लाएँ': 'Bring new stories now',
  'ला रहे हैं… दो मिनट तक लग सकते हैं': 'Bringing them… this can take two minutes',
  'कोई नई खबर नहीं है, या आज की सारी खबरें आ चुकी हैं।':
    'There are no new stories, or all stories for today are already here.',
  'यह स्रोत बंद है। एडमिन इसे साइट सेटिंग में चालू कर सकते हैं।':
    'This source is switched off. An admin can turn it on in the site settings.',
  'इसकी वेबसाइट से जवाब नहीं मिला। थोड़ी देर बाद फिर कोशिश करें।':
    'Its website did not answer. Please try again in a little while.',
  'इसकी वेबसाइट ने अपनी सूची देने से मना कर दिया। बाद में फिर कोशिश करें।':
    'Its website refused to give us its list. Please try again later.',
  'इसकी सूची पहले जैसी नहीं दिखती, इसलिए पढ़ी नहीं जा सकी। डेवलपर को बताएँ।':
    'Its list looks different than before, so it could not be read. Tell the developer.',
  'यह स्रोत नहीं मिला।': 'This source was not found.',
  'खबरें नहीं लाई जा सकीं। डेवलपर को बताएँ।': 'The stories could not be brought. Tell the developer.',
  'पूरी खबर अभी नहीं आई है। खबर लिखें और [TEXT MISSING] वाली लाइन हटाएँ।':
    'The full text is still missing. Add the text and delete the line with [TEXT MISSING].',
  'UN News की नई खबरें अपने आप ड्राफ़्ट में लाएँ': 'Bring UN News as drafts',
  'अभी बंद है: UN News की वेबसाइट हमें अपनी सूची नहीं देती। उनकी अनुमति मिलने पर ही चालू करें। हर 30 मिनट में देखा जाता है, एक दिन में ज़्यादा से ज़्यादा 20।':
    'Off for now: the UN News website does not give us its list. Turn it on only when they allow it. It is checked every 30 minutes, at most 20 stories a day.',
  'Global Voices की नई खबरें अपने आप ड्राफ़्ट में लाएँ': 'Bring Global Voices as drafts',
  'Mongabay India की नई खबरें अपने आप ड्राफ़्ट में लाएँ': 'Bring Mongabay India as drafts',
  'Mongabay Hindi की नई खबरें अपने आप ड्राफ़्ट में लाएँ': 'Bring Mongabay Hindi as drafts',
  'रिज़र्व बैंक (RBI) की विज्ञप्तियाँ अपने आप ड्राफ़्ट में लाएँ':
    'Bring releases of the Reserve Bank (RBI) as drafts',
  'हर घंटे देखा जाता है, एक दिन में ज़्यादा से ज़्यादा 10। अपने आप कुछ नहीं छपता। जिस ड्राफ़्ट को 7 दिन तक कोई नहीं बदलता, वह हट जाता है।':
    'It is checked every hour, at most 10 stories a day. Nothing is published by itself. A draft that nobody changes for 7 days is deleted.',
  'इस स्रोत के नियम': 'The rules of this source',
  'Global Voices: आप इसे छोटा कर सकते हैं, बदल सकते हैं और अनुवाद कर सकते हैं। पहली लाइन और उसके दोनों लिंक रहने दें। छोटा करें या अनुवाद करें तो पहली लाइन में लिखें। उनकी फ़ोटो न लें, अपनी लगाएँ।':
    'Global Voices: you may shorten, edit and translate it. Keep the first line and both of its links. If you shorten or translate it, say so in the first line. Do not use their photos, add one of ours.',
  'Mongabay India: नई हेडलाइन लिखें, पर खबर न बदलें और अनुवाद न करें। सिर्फ़ वर्तनी या तारीख ठीक कर सकते हैं। पहली लाइन और सारे लिंक रहने दें। उनकी फ़ोटो न लें, अपनी लगाएँ।':
    'Mongabay India: write a new headline, but do not change or translate the text. You may only correct spelling or a date. Keep the first line and all links. Do not use their photos, add one of ours.',
  'Mongabay Hindi: नई हेडलाइन लिखें, पर खबर न बदलें और अनुवाद न करें। सिर्फ़ वर्तनी या तारीख ठीक कर सकते हैं। पहली लाइन और सारे लिंक रहने दें। उनकी फ़ोटो न लें, अपनी लगाएँ।':
    'Mongabay Hindi: write a new headline, but do not change or translate the text. You may only correct spelling or a date. Keep the first line and all links. Do not use their photos, add one of ours.',
  'UN News: खबर पूरी पढ़ें। "UN News" का नाम, स्रोत और आख़िरी लाइन रहने दें। उनकी फ़ोटो न लें, अपनी लगाएँ।':
    'UN News: read all of it. Keep the name "UN News", the source and the last line. Do not use their photos, add one of ours.',
  'रिज़र्व बैंक: एक शब्द भी न बदलें। RBI की वेबसाइट का लिंक न लगाएँ। मूल पता "स्रोत और जाँच" में है और सिर्फ़ न्यूज़रूम को दिखता है। अपनी फ़ोटो लगाएँ।':
    'Reserve Bank: do not change a single word. Do not link to the RBI website. The original address is under "Sources and checks" and only the newsroom sees it. Add a photo of ours.',
  'Mongabay की लिखित अनुमति': 'Written permission from Mongabay',
  'सिर्फ़ एडमिन भर सकते हैं, और सिर्फ़ इसी खबर के लिए। नाम और तारीख दोनों भरने पर खबर बदली या अनुवाद की जा सकती है।':
    'Only an admin can fill this in, and only for this story. With both the name and the date, the story may be changed or translated.',
  'अनुमति किसने दी (नाम)': 'Who gave the permission (name)',
  'अनुमति की तारीख': 'Date of the permission',
  'Mongabay चाहता है कि आप नई हेडलाइन लिखें। अभी वही पुरानी हेडलाइन है।':
    'Mongabay asks you to write a new headline. This is still the original one.',
  'अनुवाद के लिए Mongabay की अनुमति चाहिए (rights@mongabay.com)। Mongabay Hindi की खबर लें, या अपनी खबर लिखें।':
    'Translation needs permission from Mongabay (rights@mongabay.com). Use the story from Mongabay Hindi, or write your own.',
  'रिज़र्व बैंक अपनी वेबसाइट का लिंक लगाने से पहले पूछने को कहता है। खबर से वह लिंक हटाएँ।':
    'The Reserve Bank asks to be asked before anybody links to its website. Remove that link from the text.',
  'पहली लाइन में लेखक का नाम, "Global Voices", मूल खबर का लिंक और लाइसेंस का लिंक रहना चाहिए।':
    'The first line must keep the name of the writer, "Global Voices", the link to the original story and the link to the licence.',
  'खबर का अनुवाद हुआ है। पहली लाइन के अंत में लिखें: "अनुवाद: ISMA TIMES"।':
    'The story was translated. Add at the end of the first line: "अनुवाद: ISMA TIMES".',
  'खबर छोटी की गई है। पहली लाइन के अंत में लिखें: "Shortened by ISMA TIMES."':
    'The story was shortened. Add at the end of the first line: "Shortened by ISMA TIMES."',

  // The onboarding guide. The texts of its steps are in guides.ts.
  'ऑनबोर्डिंग गाइड': 'Onboarding guide',
  'आपकी भूमिका': 'Your role',
  'कोई काम चुनें। गाइड असली पेज पर एक-एक कदम दिखाएगी। कुछ छपेगा या बदलेगा नहीं।':
    'Choose a task. The guide shows it step by step on the real pages. Nothing is published or changed.',
  'शुरू करें': 'Start',
  'फिर देखें': 'See it again',
  कदम: 'steps',
  'देख ली': 'Done',
  'यहाँ नए हैं?': 'New here?',
  'एक छोटी गाइड दिखाएगी कि कौन सी चीज़ कहाँ है।': 'A short guide shows you what is where.',
  'गाइड शुरू करें': 'Start the guide',
  'अभी नहीं': 'Not now',
  'गाइड बंद करें': 'Close the guide',
  'गाइड पूरी करें': 'Finish',
  'गाइड पूरी हुई। इसे मेन्यू से कभी भी फिर देखें।':
    'Guide finished. You can see it again from the menu at any time.',
  'यह अभी स्क्रीन पर नहीं है। ज़रूरत होने पर दिखेगा।':
    'This is not on the screen right now. It appears when it is needed.',
  पीछे: 'Back',
  आगे: 'Next',

  // The redesigned panel
  'AI टूल (ChatGPT, Gemini आदि)': 'AI tools (ChatGPT, Gemini and others)',
  'कई AI टूल अपना पता नहीं बताते। इसलिए AI की असली संख्या इससे ज़्यादा हो सकती है।':
    'Many AI tools hide where a visit comes from, so the real number for AI is at least this.',
  'OpenAI, Anthropic, Apple, Meta और Common Crawl के लिए। बंद रहे तो हम उनसे कहते हैं कि हमारी खबरों से AI न सिखाएँ। उनकी खोज (जैसे ChatGPT में सर्च) फिर भी हमारी खबरें दिखा सकती है।':
    'For OpenAI, Anthropic, Apple, Meta and Common Crawl. While this is off, we ask them not to train AI on our stories. Their search (for example in ChatGPT) can still show our stories.',
  'Google के Gemini को हमारी खबरें इस्तेमाल करने दें': 'Let Google’s Gemini use our stories',
  'चालू करने पर Gemini अपने जवाबों में हमारी खबरें दिखा सकता है, और Google उनसे अपना AI भी सिखा सकता है। दोनों साथ आते हैं। Google Search पर कोई असर नहीं पड़ता।':
    'When on, Gemini may use our stories in its answers, and Google may also train its AI on them. The two come together. Google Search is not affected.',
  'सवाल-जवाब': 'Questions and answers',
  सवाल: 'Question',
  जवाब: 'Answer',
  'वही सवाल लिखें जो पाठक सच में पूछते हैं। 1 से 6 सवाल।':
    'Only questions that readers really ask. 1 to 6 questions.',
  'सीधा जवाब, 1 से 3 वाक्यों में। पहले वाक्य में ही मुख्य बात।':
    'A direct answer in 1 to 3 sentences. The main point comes in the first.',
  बात: 'Point',
  बातें: 'Points',
  'क्या पक्का है, क्या नहीं': 'What is confirmed, what is not',
  'कब तक की जानकारी': 'As of',
  'सूची बदलें तो यह समय भी बदलें।': 'When you change the lists, change this time too.',
  'क्या पक्का है': 'What is confirmed',
  'क्या अभी पक्का नहीं है': 'What is not confirmed yet',
  'खबर की "मुख्य बातें" भी इसी से बनाएँ: 2 से 4 छोटी बातें।':
    'Use this for the key points of a story too: 2 to 4 short ones.',
  'सर्च इंजन हमारी PDF नहीं पढ़ते। इसलिए खबर में ही लिखें: दस्तावेज़ की मुख्य बातें, जारी करने वाला दफ़्तर और तारीख। असली सरकारी लिंक हो तो वह भी दें।':
    'Search engines do not read our PDFs. So write in the story itself: the key facts of the document, the office that issued it, and its date. Link to the official original when there is one.',
  'एक-दो वाक्यों में: कौन, क्या, कहाँ, कब। पूरा नाम और पूरी तारीख लिखें, "आज" या "उन्होंने" नहीं। छापने के लिए ज़रूरी।':
    'In one or two sentences: who, what, where, when. Full names and the exact date, not "today" or "he". Needed before publishing.',
  'मुख्य एक्सप्लेनर': 'Main explainer',
  'इस विषय को सबसे अच्छे से समझाने वाली खबर। विषय के पेज पर सबसे ऊपर दिखेगी।':
    'The story that explains this topic best. It stands at the top of the topic page.',
  'एक्सप्लेनर का अच्छा क्रम': 'A good order for an explainer',
  'सीधा जवाब: पहले पैराग्राफ़ में ही': 'Direct answer: in the first paragraph',
  'मुख्य बातें: "तथ्य बॉक्स" से': 'Key points: with a "Fact box"',
  'पृष्ठभूमि: यह बात कहाँ से शुरू हुई': 'Background: where it all began',
  'घटनाक्रम: "घटनाक्रम" से, तारीखों के साथ': 'Timeline: with the "Timeline" block, with dates',
  'क्या पक्का है, क्या नहीं: इसी नाम के हिस्से से':
    'What is confirmed, what is not: with the block of that name',
  'स्रोत: "स्रोत और जाँच" टैब में': 'Sources: in the tab "Sources and checks"',
  'सुझाव (ज़रूरी नहीं)': 'Advice (not required)',
  'मुख्य फ़ोटो 1200px से छोटी है। बड़ी फ़ोटो Google में बेहतर दिखती है।':
    'The main photo is under 1200px. A larger one looks better in Google.',
  'सारांश हेडलाइन को ही दोहराता है। कोई नई बात लिखें।':
    'The summary repeats the headline. Add something new.',
  'Google में शीर्षक कट सकता है। लगभग 60 अक्षर का छोटा शीर्षक लिखें।':
    'Google may cut the title. Write one of about 60 characters.',
  'कोई स्रोत नहीं लिखा है।': 'No source is given.',
  'अपनी किसी दूसरी खबर का लिंक नहीं है।': 'There is no link to another of our stories.',
  'विवरण (English)': 'Description (English)',
  'अंग्रेज़ी पेज के ऊपर और Google में दिखेगा। खाली छोड़ सकते हैं।':
    'Shown at the top of the English page and in Google. You can leave it empty.',
  'Google में ऐसा दिखेगा': 'How it looks in Google',
  'Google विज्ञापन': 'Google ads',
  'SEO और शेयर': 'SEO and sharing',
  'WhatsApp में ऐसा दिखेगा': 'How it looks in WhatsApp',
  'संबंधित खबरें और अनुवाद': 'Related stories and translation',
  'स्रोत और जाँच': 'Sources and checks',
  लेबल: 'Label',
  अक्षर: 'characters',
  'अपने आप': 'automatic',
  'अपने ड्राफ़्ट पूरे करें': 'Finish your drafts',
  'अभी कुछ बाकी नहीं है।': 'Nothing is waiting for you.',
  'अभी कोई खबर नहीं। "नई खबर लिखें" से शुरू करें।': 'No stories yet. Start with "Write a story".',
  'आज प्रकाशित': 'Published today',
  'आपको क्या करना है': 'What you need to do',
  ऊपर: 'Up',
  'कुछ नहीं चुना: सबसे नई खबर अपने आप आएगी।': 'Nothing chosen: the newest story comes by itself.',
  'कोई खबर नहीं मिली।': 'No story found.',
  'खबर चुनें': 'Choose a story',
  'खबरें जाँचें: रिपोर्टर इंतज़ार कर रहे हैं': 'Review stories: reporters are waiting',
  गतिविधि: 'Activity',
  'गहरा रंग': 'Dark colours',
  'चुनी हुई': 'chosen',
  'जानकारी अधूरी है': 'Something is missing',
  डैशबोर्ड: 'Dashboard',
  'ड्राफ़्ट सेव करें': 'Save draft',
  'ड्राफ़्ट सेव है': 'Draft is saved',
  'दूसरी खबर चुनें': 'Choose another story',
  'दूसरे व्यक्ति की मंज़ूरी': 'Approval by a second person',
  'नया हिस्सा': 'New part',
  'क्रेडिट नहीं लिखा': 'Credit is missing',
  'विवरण नहीं लिखा': 'Description is missing',
  नीचे: 'Down',
  'पाठकों के नए संदेश पढ़ें': 'Read new messages from readers',
  'प्रकाशन से पहले': 'Before publishing',
  प्रीव्यू: 'Preview',
  'फ़ोटो का क्रेडिट': 'Photo credit',
  'फ़ोटो का विवरण': 'Photo description',
  'फ़ोन पर छोटी हेडलाइन बेहतर दिखती है': 'a shorter headline looks better on phones',
  'बंद करें': 'Close',
  बदलें: 'Edit',
  बाकी: 'missing',
  'ब्रेकिंग न्यूज़ की पट्टी चालू है: देखें कि अब भी सही है':
    'The breaking news bar is on: check that it is still true',
  'ब्रेकिंग न्यूज़ लगाएँ': 'Set breaking news',
  मीडिया: 'Media',
  'मेन्यू बंद करें': 'Close the menu',
  'मेरा अकाउंट': 'My account',
  'यहाँ से हटाएँ': 'Take away',
  रीडायरेक्ट: 'Redirects',
  'रिपोर्टर और लेखक': 'Reporters and writers',
  लॉगआउट: 'Log out',
  'वेबसाइट पर देखें': 'View on site',
  व्यवस्था: 'Organise',
  शेड्यूल: 'Scheduled',
  'संपादक की टिप्पणी देखकर ठीक करें': 'Read the editor’s note and correct your story',
  'संवेदनशील खबरों को मंज़ूरी दें': 'Approve sensitive stories',
  'संवेदनशील जाँच सूची': 'Checks for a sensitive story',
  'सब तैयार': 'All ready',
  'सभी खबरें': 'All stories',
  'सभी सेक्शन': 'All sections',
  सभी: 'All',
  'समीक्षा का इंतज़ार': 'Waiting for review',
  'समीक्षा के लिए': 'For review',
  'समीक्षा में भेजी हुई': 'Sent for review',
  'समीक्षा में मेरी खबरें': 'My stories in review',
  समीक्षा: 'Review',
  'साइट सेटिंग्स': 'Site settings',
  सेटिंग्स: 'Settings',
  'सेव करने से पहले देखें': 'Preview before saving',
  'हाल की खबरें': 'Latest changes',
  'हेडलाइन से खोजें': 'Search by headline',
  'हो गया': 'ready',

  // Menu groups and names
  खबरें: 'Stories',
  खबर: 'Story',
  फ़ाइलें: 'Files',
  पाठक: 'Readers',
  वेबसाइट: 'Website',
  कमाई: 'Income',
  सेटिंग: 'Settings',
  लेखक: 'Authors',
  सेक्शन: 'Sections',
  ज़िला: 'District',
  ज़िले: 'Districts',
  विषय: 'Topics',
  फ़ोटो: 'Photos',
  'दस्तावेज़ (PDF)': 'Documents (PDF)',
  न्यूज़लेटर: 'Newsletters',
  'न्यूज़लेटर पाठक': 'Subscribers',
  'पाठक का संदेश': 'Reader message',
  'पाठकों के संदेश': 'Reader messages',
  पेज: 'Pages',
  'रीडायरेक्ट (301)': 'Redirects (301)',
  विज्ञापन: 'Ads',
  'विज्ञापन (सीधे बेचे गए)': 'Direct ads',
  'Google विज्ञापन की जगह': 'Google ad place',
  'Google विज्ञापन (AdSense)': 'Google ads (AdSense)',
  रिकॉर्ड: 'Record',
  'काम का रिकॉर्ड': 'Activity log',
  यूज़र: 'Users',
  होमपेज: 'Homepage',
  'ब्रेकिंग न्यूज़': 'Breaking news',
  मेन्यू: 'Menu',
  फ़ुटर: 'Footer',
  'पाठकों का सहयोग': 'Reader support',
  'साइट सेटिंग': 'Site settings',
  'पुरानी वेबसाइट': 'Old website',

  'संदेश का विषय': 'Subject',
  सक्रिय: 'Active',

  // Ads
  'दुकान, स्कूल या संस्था का विज्ञापन यहाँ लगाएँ। तारीख़ पूरी होते ही अपने आप हट जाएगा। हर विज्ञापन पर "विज्ञापन" लिखा रहता है।':
    'Add the ad of a shop, school or organisation here. It goes away by itself when its dates end. Every ad is labelled as an ad.',
  'विज्ञापन देने वाले का नाम': 'Name of the advertiser',
  'कहाँ दिखे': 'Where it shows',
  'एक जगह पर कई विज्ञापन हों तो बारी-बारी से दिखेंगे।': 'If one place has several ads, they take turns.',
  तस्वीर: 'Picture',
  'फ़ोन के लिए अलग तस्वीर': 'Separate picture for phones',
  'चौड़ी पट्टी के लिए ज़रूर लगाएँ, नहीं तो फ़ोन पर अक्षर छोटे दिखेंगे।':
    'Always add one for a wide banner, or its letters will be tiny on phones.',
  'दबाने पर कहाँ जाए': 'Where a tap leads',
  'https:// वाला पता, या फ़ोन नंबर ऐसे: tel:+911234567890':
    'An https:// address, or a phone number like this: tel:+911234567890',
  'https:// वाला पता या tel:+91… लिखें।': 'Enter an https:// address or tel:+91…',
  'कब से': 'From',
  'कब तक': 'Until',
  'आख़िरी तारीख़ चुनें।': 'Choose the last date.',
  'आख़िरी तारीख़ शुरू की तारीख़ के बाद होनी चाहिए।': 'The last date must be after the first date.',
  चालू: 'On',
  'अपने लिए नोट (रकम, बिल नंबर)': 'Note for yourself (amount, bill number)',
  'जहाँ आपका बेचा हुआ विज्ञापन नहीं है, वहाँ Google का विज्ञापन दिखेगा।':
    'Google ads fill the places where you have not sold an ad yourself.',
  नाम: 'Name',
  कहाँ: 'Where',
  'AdSense slot नंबर': 'AdSense slot number',
  'सिर्फ़ अंक। यहाँ कोई कोड पेस्ट न करें।': 'Digits only. Do not paste any code here.',
  'सिर्फ़ 6 से 12 अंक लिखें।': 'Enter only 6 to 12 digits.',
  'होमपेज: सबसे ऊपर (चौड़ी पट्टी)': 'Homepage: top (wide banner)',
  'होमपेज: ताज़ा खबरों के साथ (बॉक्स)': 'Homepage: beside the latest news (box)',
  'होमपेज: सेक्शन के बीच (चौड़ी पट्टी)': 'Homepage: between sections (wide banner)',
  'सेक्शन पेज के बीच (चौड़ी पट्टी)': 'Section page: middle (wide banner)',
  'खबर: सबसे ऊपर (चौड़ी पट्टी)': 'Story: top (wide banner)',
  'खबर के बीच (बॉक्स)': 'Story: middle (box)',
  'खबर के साथ, सिर्फ़ कंप्यूटर पर (लंबा)': 'Story: at the side, computers only (tall)',
  'खबर के अंत में (चौड़ी पट्टी)': 'Story: end (wide banner)',

  // Stories
  समाचार: 'News',
  'ग्राउंड रिपोर्ट': 'Ground report',
  एक्सक्लूसिव: 'Exclusive',
  एक्सप्लेनर: 'Explainer',
  विचार: 'Opinion',
  'प्रेस विज्ञप्ति': 'Press release',
  प्रायोजित: 'Sponsored',
  लाइव: 'Live',
  हेडलाइन: 'Headline',
  'साफ़ और सच्ची हेडलाइन। छापने के लिए ज़रूरी।': 'Clear and true. Needed before publishing.',
  'छोटी हेडलाइन': 'Short headline',
  'होमपेज और मोबाइल के लिए। खाली छोड़ सकते हैं।': 'For the homepage and phones. You can leave it empty.',
  सारांश: 'Summary',
  'एक-दो वाक्यों में पूरी बात। छापने के लिए ज़रूरी।':
    'The whole point in one or two sentences. Needed before publishing.',
  'मुख्य फ़ोटो': 'Main photo',
  'कम से कम 1200px चौड़ी। फ़ोटो में विवरण (alt text) और क्रेडिट ज़रूर भरें।':
    'At least 1200px wide. The photo needs a description (alt text) and a credit.',
  'पूरी खबर': 'Full story',
  स्रोत: 'Sources',
  'जानकारी कहाँ से मिली: व्यक्ति, दस्तावेज़ या लिंक।':
    'Where the facts came from: a person, a document or a link.',
  'नाम या विवरण': 'Name or description',
  लिंक: 'Link',
  'लिंक https:// से शुरू होना चाहिए।': 'The link must start with https://',
  'जगह और विषय': 'Place and topics',
  'खबर का प्रकार': 'Type of story',
  'खबर पर इन्हीं का नाम छपेगा।': 'These names appear on the story.',
  'पहले सेक्शन चुनें। सिर्फ़ उसी के ज़िले दिखेंगे।': 'Choose the section first. Only its districts are offered.',
  'विषय (ज़्यादा से ज़्यादा 5)': 'Topics (5 at most)',
  'नया विषय सिर्फ़ संपादक बना सकते हैं।': 'Only editors can create a new topic.',
  'संबंधित खबरें': 'Related stories',
  'दूसरी भाषा में यही खबर': 'The same story in the other language',
  'सिर्फ़ सही अनुवाद जोड़ें, मिलती-जुलती खबर नहीं।': 'Only a true translation, not a similar story.',
  'संवेदनशील जाँच': 'Sensitive check',
  'क्या यह खबर संवेदनशील है?': 'Is this story sensitive?',
  अपराध: 'Crime',
  अदालत: 'Court',
  सांप्रदायिक: 'Communal',
  नाबालिग: 'Minors',
  चुनाव: 'Elections',
  'कोई भी एक चुनने पर नीचे की जाँच और दूसरे व्यक्ति की मंज़ूरी ज़रूरी हो जाती है।':
    'Choosing any of these makes the checks below, and approval by a second person, necessary.',
  'जाँच सूची': 'Checklist',
  'खबर में कम से कम एक नामित स्रोत है': 'The story has at least one named source',
  'आरोपी या संबंधित पक्ष का जवाब है, या लिखा है कि जवाब माँगा गया':
    'It has the reply of the accused or other side, or says that a reply was asked for',
  'पीड़ित और नाबालिग की पहचान सुरक्षित है (नाम, फ़ोटो, पता, स्कूल)':
    'Victims and minors cannot be identified (name, photo, address, school)',
  सुधार: 'Corrections',
  'सुधार नोट': 'Correction note',
  'छपी खबर में गलती ठीक करें तो यहाँ लिखें कि क्या बदला। पाठकों को दिखेगा और छपने के बाद बदला नहीं जा सकता।':
    'When you fix a mistake in a published story, say here what changed. Readers see it, and it cannot be changed after publishing.',
  'क्या सुधारा गया': 'What was corrected',
  तारीख: 'Date',
  किसने: 'By',
  'छप चुका': 'Already published',
  'इस बार बड़ा अपडेट है: "अपडेट किया गया" समय दिखाएँ': 'This is a major update: show the "Updated" time',
  'नई जानकारी जुड़ने पर ही चुनें, वर्तनी सुधारने पर नहीं।':
    'Only when there is new information, not for spelling.',
  'Google और सोशल मीडिया': 'Google and social media',
  'Google के लिए शीर्षक': 'Title for Google',
  'खाली छोड़ें तो हेडलाइन इस्तेमाल होगी।': 'If empty, the headline is used.',
  'Google के लिए विवरण': 'Description for Google',
  'खाली छोड़ें तो सारांश इस्तेमाल होगा।': 'If empty, the summary is used.',
  स्थिति: 'Status',
  टिप्पणी: 'Note',
  'छपने का समय': 'Publishing time',
  भाषा: 'Language',
  हिन्दी: 'Hindi',
  'पता (slug)': 'Address (slug)',
  'खाली छोड़ें तो हेडलाइन से अपने आप बनेगा। छपने के बाद बदलने पर पुराना पता नए पर भेज देगा।':
    'If empty, it is made from the headline. If you change it after publishing, the old address leads to the new one.',
  'पहली बार छपी': 'First published',
  'अपडेट किया गया': 'Updated',
  'किसने बनाई': 'Created by',
  'आख़िरी बार किसने बदली': 'Last edited by',
  'संवेदनशील खबर की मंज़ूरी': 'Approval of the sensitive story',
  'मंज़ूरी का समय': 'Time of approval',
  'समय किसने तय किया': 'Scheduled by',

  // Authors
  'खबरों पर छपने वाले नाम। लॉगिन अलग है, इसलिए पुराने और अतिथि लेखक भी जोड़ सकते हैं।':
    'The names printed on stories. Logins are separate, so past and guest writers can be added too.',
  'नाम (हिन्दी)': 'Name (Hindi)',
  'नाम (English)': 'Name (English)',
  पद: 'Position',
  परिचय: 'About',
  'सिर्फ़ सच्ची और जाँची हुई जानकारी लिखें।': 'Only true and checked facts.',
  'किन विषयों पर लिखते हैं': 'Subjects they write about',
  पता: 'Address',
  'लॉगिन (अगर है)': 'Login (if any)',
  'जोड़ने पर इस व्यक्ति की नई खबरों में यह नाम अपने आप आएगा।':
    'If linked, this name is filled in by itself on new stories by this person.',

  // Files
  'किसने अपलोड किया': 'Uploaded by',
  'फ़ोटो में क्या दिख रहा है (alt text)': 'What the photo shows (alt text)',
  'जो पाठक देख नहीं सकते, उनके लिए। मुख्य फ़ोटो के लिए ज़रूरी।':
    'For readers who cannot see. Needed for a main photo.',
  कैप्शन: 'Caption',
  क्रेडिट: 'Credit',
  'फ़ोटोग्राफ़र या एजेंसी का नाम। मुख्य फ़ोटो के लिए ज़रूरी।':
    'Name of the photographer or agency. Needed for a main photo.',
  'दस्तावेज़ का नाम': 'Name of the document',
  'PDF में किसी का निजी पता, फ़ोन या पहचान हो तो पहले छिपाएँ।':
    'If the PDF shows a private address, phone number or identity, hide it first.',

  // Newsletters, readers and records
  'जो न्यूज़लेटर जा चुका है, उसे बदला नहीं जा सकता।': 'A newsletter that was sent cannot be changed.',
  'शुरुआती बात': 'Opening words',
  'किन पाठकों को': 'To which readers',
  'सेव करते ही भेज दें': 'Send as soon as it is saved',
  'भेजने के बाद इसे रोका या बदला नहीं जा सकता।': 'Once sent, it cannot be stopped or changed.',
  ड्राफ़्ट: 'Draft',
  'जा रहा है': 'Being sent',
  'भेज दिया': 'Sent',
  'कितनों को गया': 'Sent to how many',
  'अंग्रेज़ी पेज': 'English page',
  'अंग्रेज़ी चुनने वाले पाठक यह देखते हैं। खाली रहे तो अंग्रेज़ी पेज पर ऊपर का लेख दिखता है।':
    'Readers who choose English see this. While it is empty, the English page shows the text above.',
  'शीर्षक (अंग्रेज़ी)': 'Title (English)',
  'पेज (अंग्रेज़ी)': 'Page (English)',
  'Google के लिए विवरण (अंग्रेज़ी)': 'Description for Google (English)',
  '970 × 120, फ़ोन पर 320 × 100': '970 × 120, on phones 320 × 100',
  'दूसरा कदम': 'Second step',
  'ऐप का कोड लिखें।': 'Enter the code from your app.',
  'पहले दो कदम वाला लॉगिन चालू करें।': 'First switch on two-step login.',
  'कोड सही नहीं है। ऐप में दिख रहा नया कोड लिखें।':
    'The code is not right. Enter the new code from your app.',
  'कई बार गलत कोड लिखा गया। 15 मिनट बाद फिर कोशिश करें।':
    'Too many wrong codes. Try again in 15 minutes.',
  'दो कदम वाला लॉगिन पहले से चालू है।': 'Two-step login is already on.',
  'संपादक और एडमिन के लिए यह ज़रूरी है, इसलिए बंद नहीं हो सकता।':
    'Editors and admins must have it, so it cannot be switched off.',
  'यह सिर्फ़ एडमिन कर सकते हैं।': 'Only an admin can do this.',
  'अपने लिए नहीं: किसी दूसरे एडमिन से कहें।': 'Not for yourself: ask another admin.',
  'यह यूज़र नहीं मिला।': 'This user was not found.',
  'इन कोड को अभी सहेज लें': 'Save these codes now',
  'फ़ोन खो जाए तो इनमें से एक कोड लिखकर लॉगिन करें। हर कोड एक बार चलता है। ये दोबारा नहीं दिखेंगे।':
    'If you lose your phone, log in with one of these codes. Each works once. They will not be shown again.',
  'फ़ाइल में सहेजें': 'Save as a file',
  'मैंने कोड सहेज लिए हैं': 'I have saved the codes',
  'आगे बढ़ें': 'Continue',
  'कृपया रुकें…': 'Please wait…',
  'पहले ऊपर के बॉक्स में निशान लगाएँ।': 'First tick the box above.',
  'पहले हटाने का कारण लिखें।': 'First write the reason for removing it.',
  'पहले छपने का दिन और समय चुनें।': 'First choose the day and time to publish.',
  'फ़ोन पर कोई ऑथेंटिकेटर ऐप खोलें (जैसे Google Authenticator) और यह चित्र स्कैन करें। फिर ऐप में दिख रहे 6 अंक लिखें।':
    'Open an authenticator app on your phone (for example Google Authenticator) and scan this picture. Then enter the 6 digits from the app.',
  'ऐप के लिए QR कोड': 'QR code for the app',
  'स्कैन नहीं हो रहा? ऐप में यह लिखें:': 'Cannot scan it? Type this into the app:',
  'दोनों पासवर्ड एक जैसे नहीं हैं।': 'The two passwords are not the same.',
  'कुछ गड़बड़ हुई।': 'Something went wrong.',
  'सर्वर से जवाब नहीं आया। फिर कोशिश करें।': 'The server did not answer. Please try again.',
  'नया पासवर्ड': 'New password',
  'नया पासवर्ड दोबारा': 'New password again',
  पासवर्ड: 'Password',
  'पासवर्ड दिखाएँ': 'Show password',
  'पासवर्ड छिपाएँ': 'Hide password',
  'दो कदम वाला लॉगिन चालू करें': 'Switch on two-step login',
  'ऐप में दिख रहे 6 अंक': 'The 6 digits in the app',
  'ऐप के 6 अंक, या एक बैकअप कोड': 'The 6 digits from the app, or a backup code',
  'पासवर्ड बदलें': 'Change password',
  'लॉगिन करें': 'Log in',
  'पासवर्ड भूल गए?': 'Forgot password?',
  'फ़ोन खो गया और बैकअप कोड भी नहीं है? किसी दूसरे एडमिन से कहें कि वे आपका दूसरा कदम हटा दें।':
    'Lost your phone and have no backup code? Ask another admin to remove your second step.',
  'दो कदम वाला लॉगिन': 'Two-step login',
  'फ़ोन और बैकअप कोड दोनों खो गए हों, तभी हटाएँ। पहले पक्का करें कि यह वही व्यक्ति है। अगले लॉगिन पर नया सेटअप होगा।':
    'Remove it only if this person lost both the phone and the backup codes. First make sure it is really them. They set it up again at the next login.',
  'दूसरा कदम बंद करें': 'Switch off the second step',
  'दूसरा कदम हटाएँ': 'Remove second step',
  'इस व्यक्ति का दूसरा कदम हटाएँ?': 'Remove the second step of this person?',
  'हट गया। वे अगले लॉगिन पर नया सेटअप करेंगे।': 'Removed. They set it up again at the next login.',
  'चालू है। बचे हुए बैकअप कोड:': 'It is on. Backup codes left:',
  'नए बैकअप कोड बनाएँ': 'Make new backup codes',
  'बंद है। चालू करने पर पासवर्ड के साथ फ़ोन के ऐप का कोड भी लगेगा।':
    'It is off. When it is on, you need a code from an app on your phone as well as your password.',
  'चालू करें': 'Switch on',
  'कितनों को नहीं जा सका': 'Could not be sent to',
  'इन पतों पर तीन बार कोशिश हुई, या बीच में लाइन टूट गई।':
    'These addresses were tried three times, or the line broke while sending.',
  'किन पाठकों को नहीं जा सका': 'Readers who did not get it',
  'ईमेल सेवा नहीं चल रही। अगली कोशिश': 'The email service is not working. Next try',
  ईमेल: 'Email',
  'पुष्टि बाकी': 'Not confirmed yet',
  'बंद किया': 'Unsubscribed',
  'सहमति का समय': 'Time of consent',
  'पुष्टि का समय': 'Time of confirmation',
  'बंद करने का समय': 'Time of unsubscribing',
  संदेश: 'Message',
  'जवाब दे दिया': 'Answered',
  'किसने, कब, क्या किया। इसे कोई बदल या मिटा नहीं सकता।':
    'Who did what, and when. Nobody can change or delete it.',
  काम: 'Action',
  'किस पर': 'On what',
  जानकारी: 'Details',

  // Pages and redirects
  'हमारे बारे में (/about-us/)': 'About us (/about-us/)',
  'संपर्क (/contact-us/)': 'Contact (/contact-us/)',
  'टीम (/team/)': 'Team (/team/)',
  'संपादकीय नीति (/editorial-policy/)': 'Editorial policy (/editorial-policy/)',
  'सुधार नीति (/corrections/)': 'Corrections policy (/corrections/)',
  'फ़ैक्ट चेक नीति (/fact-check-policy/)': 'Fact-check policy (/fact-check-policy/)',
  'स्वामित्व (/ownership/)': 'Ownership (/ownership/)',
  'निजता नीति (/privacy-policy/)': 'Privacy policy (/privacy-policy/)',
  'शर्तें (/terms/)': 'Terms (/terms/)',
  'विज्ञापन दें (/advertise/)': 'Advertise (/advertise/)',
  शीर्षक: 'Title',
  'कौन सा पेज': 'Which page',
  'पुराना पता': 'Old address',
  'होमपेज, admin और api को रीडायरेक्ट नहीं किया जा सकता।':
    'The homepage, admin and api cannot be redirected.',
  'नया पता': 'New address',
  'नया पता लिखें।': 'Enter the new address.',
  'पुरानी खबर को होमपेज पर न भेजें।': 'Do not send an old story to the homepage.',
  'दोनों पते एक जैसे हैं।': 'Both addresses are the same.',
  'अपने आप बना': 'Made automatically',
  विवरण: 'Description',
  'पेज के ऊपर और Google में दिखेगा।': 'Shown at the top of the page and in Google.',
  क्रम: 'Order',
  'छोटी संख्या पहले दिखेगी।': 'Smaller numbers come first.',
  'वेबसाइट के पते में दिखता है, जैसे bihar। खाली छोड़ें तो अपने आप बनेगा।':
    'Part of the web address, such as bihar. If empty, it is made automatically.',

  // Users
  'यह आख़िरी एडमिन है। पहले किसी और को एडमिन बनाएँ।':
    'This is the last admin. Make somebody else an admin first.',
  'बहुत ज़्यादा कोशिशें हुईं। थोड़ी देर बाद फिर कोशिश करें।':
    'Too many tries. Please try again after some time.',
  'यह अकाउंट बंद है। एडमिन से बात करें।': 'This account is switched off. Talk to the admin.',
  भूमिका: 'Role',
  'रिपोर्टर: अपने ड्राफ़्ट। उप-संपादक: सभी ड्राफ़्ट और फ़ोटो। संपादक: छापना, हटाना, होमपेज। एडमिन: यूज़र और सेटिंग।':
    'Reporter: own drafts. Sub-editor: all drafts and photos. Editor: publishing, removing, homepage. Admin: users and settings.',
  'अकाउंट बंद करें': 'Switch the account off',
  'जो व्यक्ति चला गया हो, उसका अकाउंट मिटाने की जगह बंद करें।':
    'When somebody leaves, switch the account off instead of deleting it.',
  रिपोर्टर: 'Reporter',
  'उप-संपादक': 'Sub-editor',
  संपादक: 'Editor',
  एडमिन: 'Admin',

  // Homepage, menu and settings
  'इसी वेबसाइट का पता लिखें, जैसे /about-us/': 'Enter an address on this website, such as /about-us/',
  'ताज़ा खबरें': 'Latest news',
  वीडियो: 'Videos',
  'प्रायोजित खबरें (पैसे लेकर छपी)': 'Sponsored stories (paid for)',
  'सबसे ज़्यादा पढ़ी गई': 'Most read',
  'WhatsApp और न्यूज़लेटर': 'WhatsApp and newsletter',
  'जो जगह खाली छोड़ेंगे, वहाँ सबसे नई खबर अपने आप आएगी।':
    'Any place you leave empty is filled with the newest story.',
  'यह खबर होमपेज पर पहले से चुनी हुई है। एक खबर एक ही जगह रखें।':
    'This story is already chosen for the homepage. Use a story in one place only.',
  'मुख्य खबर': 'Lead story',
  'मुख्य खबर से जुड़ी 2 खबरें': '2 stories linked to the lead',
  'साथ की 4 खबरें': '4 stories beside it',
  'नीचे के हिस्से, इसी क्रम में': 'Blocks below, in this order',
  हिस्सा: 'Block',
  हिस्से: 'Blocks',
  'कौन सा सेक्शन': 'Which section',
  'सेक्शन चुनें।': 'Choose a section.',
  'पहले दिखने वाली खबरें': 'Stories to show first',
  'अभी न दिखाएँ': 'Hide for now',
  'पट्टी दिखाएँ': 'Show the bar',
  'ब्रेकिंग न्यूज़ लिखें।': 'Write the breaking news.',
  'खबर का लिंक': 'Link to the story',
  'कब अपने आप हट जाए': 'When it goes away by itself',
  'आगे का समय चुनें, ताकि पुरानी ब्रेकिंग न्यूज़ न दिखती रहे।':
    'Choose a later time, so that old breaking news does not stay up.',
  'या नीचे इसी वेबसाइट का कोई पता लिखें।': 'Or enter an address on this website below.',
  'सेक्शन चुनें या पता लिखें।': 'Choose a section or enter an address.',
  दिखाएँ: 'Show',
  'सेक्शन में काफ़ी खबरें होने पर ही चालू करें।': 'Switch it on only when the section has enough stories.',
  'नीचे की लाइन': 'Line at the bottom',
  'खबर के अंत में और होमपेज पर दिखता है। UPI ID या भुगतान का लिंक भरने तक पाठकों को कुछ नहीं दिखेगा।':
    'Shown at the end of stories and on the homepage. Readers see nothing until a UPI ID or a payment link is filled in.',
  'UPI ID ऐसी होती है: name@bank': 'A UPI ID looks like this: name@bank',
  '[NEEDS INPUT] अख़बार के खाते की UPI ID। दो बार जाँच लें।':
    '[NEEDS INPUT] UPI ID of the newspaper’s account. Check it twice.',
  'खाते का नाम': 'Name on the account',
  'या भुगतान पेज का लिंक (जैसे Razorpay)': 'Or a link to a payment page (such as Razorpay)',
  'अपनी बात (हिन्दी)': 'Your words (Hindi)',
  'खाली छोड़ें तो एक साधारण लाइन दिखेगी।': 'If empty, a simple line is shown.',
  'अपनी बात (English)': 'Your words (English)',
  टैगलाइन: 'Tagline',
  फ़ोन: 'Phone',
  'WhatsApp चैनल का लिंक': 'Link to the WhatsApp channel',
  '[NEEDS INPUT] खाली रहने तक वेबसाइट पर यह हिस्सा नहीं दिखेगा।':
    '[NEEDS INPUT] This part stays hidden on the website while empty.',
  'RNI पंजीकरण संख्या': 'RNI registration number',
  '[NEEDS INPUT] खाली रहने तक वेबसाइट पर नहीं दिखेगी।':
    '[NEEDS INPUT] Not shown on the website while empty.',
  'AI कंपनियों को ट्रेनिंग के लिए खबरें पढ़ने दें': 'Let AI companies read stories for training',
  'Google Search और दूसरे सर्च इंजन पर इसका असर नहीं पड़ता।':
    'This does not affect Google Search or other search engines.',
  'Google Tag Manager चालू करें': 'Switch on Google Tag Manager',
  'Google Analytics इसके बिना भी चलता है। दोनों से गिनती भेजने पर पाठक दो बार गिने जाएँगे।':
    'Google Analytics works without it. If both send counts, readers are counted twice.',
  'विज्ञापन दिखाएँ': 'Show ads',

  // Parts of a story
  'इस खबर के लिए अलग कैप्शन': 'Different caption for this story',
  'खाली छोड़ें तो फ़ोटो का अपना कैप्शन दिखेगा।': 'If empty, the photo’s own caption is shown.',
  'छोटी फ़ोटो (जैसे लेखक का चेहरा)': 'Small photo (such as the writer’s face)',
  'फ़ोटो गैलरी': 'Photo gallery',
  कथन: 'Quote',
  'किसने कहा': 'Who said it',
  'किसने कहा, यह लिखें।': 'Say who said it.',
  'पद या परिचय': 'Position or description',
  'तथ्य बॉक्स': 'Fact box',
  तथ्य: 'Fact',
  घटनाक्रम: 'Timeline',
  घटनाएँ: 'Events',
  घटना: 'Event',
  कब: 'When',
  'क्या हुआ': 'What happened',
  तालिका: 'Table',
  'तालिका का शीर्षक': 'Title of the table',
  'तालिका का शीर्षक लिखें।': 'Give the table a title.',
  'Excel या Google Sheets से कॉपी करके यहाँ पेस्ट करें। या हर लाइन में एक पंक्ति लिखें और खानों के बीच | लगाएँ।':
    'Copy from Excel or Google Sheets and paste here. Or write one row per line, with | between the cells.',
  'पहली पंक्ति शीर्षक है': 'The first row is a heading',
  'सोशल मीडिया पोस्ट': 'Social media posts',
  'पोस्ट या वीडियो का लिंक': 'Link to the post or video',
  'खड़ा वीडियो (जैसे YouTube Shorts)': 'Upright video (like YouTube Shorts)',
  'सिर्फ़ YouTube के लिए। Shorts का लिंक अपने आप पहचान लिया जाता है।':
    'Only for YouTube. A link to Shorts is recognised by itself.',
  'YouTube, X, Instagram या Facebook की किसी एक पोस्ट या वीडियो का पूरा लिंक डालें।':
    'Enter the full link of one post or video on YouTube, X, Instagram or Facebook.',
  'सिर्फ़ लिंक पेस्ट करें, embed कोड नहीं।': 'Paste only the link, not an embed code.',
  'संबंधित खबर': 'Related story',
  'लाइव अपडेट': 'Live update',
  समय: 'Time',
  अपडेट: 'Update',
  'मुख्य अपडेट': 'Key update',

  // Rules
  'हेडलाइन लिखें।': 'Write a headline.',
  'सारांश लिखें।': 'Write a summary.',
  'खबर का प्रकार चुनें।': 'Choose the type of story.',
  'कम से कम एक लेखक चुनें।': 'Choose at least one author.',
  'मुख्य फ़ोटो लगाएँ।': 'Add a main photo.',
  'मुख्य फ़ोटो में विवरण (alt text) लिखें।': 'Describe the main photo (alt text).',
  'मुख्य फ़ोटो में क्रेडिट लिखें।': 'Add the credit of the main photo.',
  'यह ज़िला चुने गए सेक्शन का नहीं है।': 'This district does not belong to the chosen section.',
  'संवेदनशील खबर: नामित स्रोत ज़रूरी है।': 'Sensitive story: a named source is needed.',
  'संवेदनशील खबर: आरोपी या संबंधित पक्ष का जवाब ज़रूरी है।':
    'Sensitive story: the reply of the accused or other side is needed.',
  'संवेदनशील खबर: पीड़ित या नाबालिग की पहचान सुरक्षित होने की पुष्टि करें।':
    'Sensitive story: confirm that victims and minors cannot be identified.',
  'संवेदनशील खबर: दूसरे व्यक्ति की मंज़ूरी बाकी है, या मंज़ूरी के बाद खबर बदली गई है।':
    'Sensitive story: a second person has not approved it, or it was changed after approval.',
  'यह पता किसी दूसरी खबर का है। कोई और पता लिखें।':
    'This address belongs to another story. Choose a different one.',
  'पता नहीं बन पाया। खुद एक पता लिखें।': 'No address could be made. Please enter one yourself.',
  'छप चुके सुधार नोट को बदला या हटाया नहीं जा सकता।':
    'A published correction note cannot be changed or removed.',
  'खबर प्रकाशित करने की अनुमति सिर्फ़ संपादक को है।': 'Only editors may publish a story.',
  'छपी हुई खबर को हटाने के लिए "वेबसाइट से हटाएँ" बटन दबाएँ और कारण लिखें।':
    'To take a published story down, use the "Remove from website" button and give a reason.',
  'आगे का समय चुनें।': 'Choose a time in the future.',
  'हटाने का कारण लिखें।': 'Give the reason for removing it.',
  'हटाई गई खबर को पहले दोबारा ड्राफ़्ट बनाएँ।': 'Turn the removed story back into a draft first.',
  'जो खबर कभी छप चुकी है, उसे मिटाया नहीं जा सकता। "वेबसाइट से हटाएँ" का इस्तेमाल करें।':
    'A story that was once published cannot be deleted. Use "Remove from website".',
  'पहले लॉगिन करें।': 'Please log in first.',
  'यह अनुरोध सही नहीं है।': 'This request is not valid.',
  'समीक्षा में': 'In review',
  'तय समय पर छपेगी': 'Scheduled',
  प्रकाशित: 'Published',
  'सुधार के साथ प्रकाशित': 'Published with a correction',
  'हटाई गई': 'Removed',
  'समीक्षा के लिए भेजें': 'Send for review',
  'ड्राफ़्ट में वापस भेजें': 'Send back to draft',
  'संवेदनशील खबर को मंज़ूरी दें': 'Approve the sensitive story',
  'समय तय करें': 'Schedule',
  'वेबसाइट से हटाएँ': 'Remove from website',
  'दोबारा ड्राफ़्ट बनाएँ': 'Turn back into a draft',
  'आपको यह काम करने की अनुमति नहीं है।': 'You are not allowed to do this.',
  'तय समय वाली खबर को सिर्फ़ संपादक वापस भेज सकते हैं।': 'Only editors can send a scheduled story back.',
  'यह खबर संवेदनशील नहीं है, इसलिए अलग मंज़ूरी ज़रूरी नहीं।':
    'This story is not sensitive, so it needs no separate approval.',
  'मंज़ूरी दूसरे व्यक्ति को देनी होगी: जिसने खबर बनाई या आख़िरी बार बदली, वह मंज़ूरी नहीं दे सकता।':
    'A second person must approve it: whoever created or last edited the story cannot.',
  'पता (slug) खाली है।': 'The address (slug) is empty.',
  'पता (slug) बहुत लंबा है।': 'The address (slug) is too long.',
  'पासवर्ड बहुत आसान है।': 'The password is too simple.',
  'पासवर्ड में अपना ईमेल नाम न लिखें।': 'The password must not contain your email name.',
  'यह फ़ोटो नहीं चलेगी। JPG, PNG, WebP या AVIF फ़ोटो चुनें।':
    'This photo cannot be used. Choose a JPG, PNG, WebP or AVIF photo.',
  'यह PDF फ़ाइल नहीं है।': 'This is not a PDF file.',
  'यह PDF फ़ाइल खराब या अधूरी है। इसे दोबारा सेव या डाउनलोड करके चुनें।':
    'This PDF is broken or not complete. Save or download it again, then choose it.',
  'इस PDF पर पासवर्ड या ताला लगा है। बिना ताले वाली फ़ाइल चुनें।':
    'This PDF has a password or a lock. Choose a file without one.',
  'इस PDF में स्क्रिप्ट, अपने आप चलने वाली चीज़ या छिपी फ़ाइल है। इसे खोलकर "Print → Save as PDF" से नई फ़ाइल बनाएँ और वह चुनें।':
    'This PDF holds a script, something that starts by itself, or a hidden file. Open it, make a new file with "Print → Save as PDF", and choose that one.',

  // Buttons on a story
  'रिपोर्टर को बताएँ कि क्या ठीक करना है (ज़रूरी नहीं)': 'Tell the reporter what to fix (optional)',
  'हटाने का कारण (ज़रूरी)': 'Reason for removing it (required)',
  'काम नहीं हुआ।': 'That did not work.',
  'इंटरनेट या सर्वर की समस्या है। दोबारा कोशिश करें।':
    'There is a problem with the internet or the server. Please try again.',
  'खबर की स्थिति': 'Status of the story',
  'संवेदनशील खबर': 'Sensitive story',
  'मंज़ूरी दर्ज है': 'approved',
  'दूसरे व्यक्ति की मंज़ूरी बाकी है': 'waiting for approval by a second person',
  'कब छपे (आपके कंप्यूटर का समय)': 'When to publish (time of your computer)',
  'पक्का करें': 'Confirm',

  // Dashboard
  नमस्ते: 'Welcome',
  'नई खबर लिखें': 'Write a story',
  'फ़ोटो जोड़ें': 'Add a photo',
  'वेबसाइट देखें': 'View website',
  'पिछले दिन': 'Period',
  '7 दिन': '7 days',
  '30 दिन': '30 days',
  '90 दिन': '90 days',
  'पढ़ा गया': 'Page views',
  'आज पढ़ा गया': 'Views today',
  'छपी खबरें': 'Stories published',
  'जाँच का इंतज़ार': 'Waiting for review',
  'नए संदेश': 'New messages',
  'पिछली अवधि जितना': 'Same as the period before',
  'पिछली अवधि से तुलना अभी नहीं': 'No earlier period to compare yet',
  'पिछली अवधि से': 'vs the period before',
  'हर दिन कितनी बार पढ़ा गया': 'Page views per day',
  'सबसे ज़्यादा पढ़ी गई खबरें': 'Most read stories',
  'पाठक कहाँ से आए': 'Where readers came from',
  'किस पर पढ़ा': 'Devices',
  'सेक्शन के हिसाब से': 'Views by section',
  कंप्यूटर: 'Computer',
  'सीधे या अनजान': 'Direct or unknown',
  'दूसरी वेबसाइटें': 'Other websites',
  'अभी कोई गिनती नहीं। पाठक पेज खोलेंगे तो यहाँ सच्चे आँकड़े दिखेंगे।':
    'Nothing counted yet. Real numbers appear here once readers open pages.',
  'आपकी अपनी गिनती: बिना cookie, बिना नाम। मशीनें और लॉगिन किए हुए साथी नहीं गिने जाते।':
    'Your own count, without cookies or names. Robots and logged-in staff are not counted.',
  'आँकड़े तालिका में देखें': 'Show the numbers as a table',
  दिन: 'Day',
  'न्यूज़रूम आज': 'Newsroom today',
  'सभी देखें': 'See all',
  'मेरे ड्राफ़्ट': 'My drafts',
  'कोई ड्राफ़्ट नहीं।': 'No drafts.',
  'जाँच के लिए कोई खबर नहीं।': 'No story is waiting for review.',
  'तय समय पर छपेंगी': 'Scheduled stories',
  'कोई खबर तय नहीं है।': 'No story is scheduled.',
  'आज छपी खबरें': 'Published today',
  'आज अभी कोई खबर नहीं छपी।': 'Nothing published yet today.',
  'बिना हेडलाइन': 'No headline',
  'सूची डाउनलोड करें (CSV)': 'Download the list (CSV)',
  'न्यूज़रूम में आपका स्वागत है': 'Welcome to the newsroom',
}

/** Hindi often uses the same word for one and for many. English does not. */
const ONE: Record<string, string> = {
  Authors: 'Author',
  Sections: 'Section',
  Topics: 'Topic',
  Photos: 'Photo',
  'Documents (PDF)': 'Document (PDF)',
  Newsletters: 'Newsletter',
  Subscribers: 'Subscriber',
  Pages: 'Page',
  'Redirects (301)': 'Redirect (301)',
  Ads: 'Ad',
  'Direct ads': 'Direct ad',
  Sources: 'Source',
  Corrections: 'Correction',
  Users: 'User',
  Videos: 'Video',
  Record: 'Entry',
}
export const sayOne = (text: string) => ONE[say(text, 'en')] ?? say(text, 'en')

/** Texts with a changing part. */
const PATTERNS: [RegExp, (...parts: string[]) => string][] = [
  [
    /^यह पेज अभी नहीं छप सकता। पहले यह जानकारी भरें: ([^]+)$/,
    (missing) => `This page cannot be published yet. First fill in: ${missing}`,
  ],
  [
    /^Mongabay की खबर बदली नहीं जा सकती, सिर्फ़ वर्तनी या तारीख ठीक हो सकती है। यह बदला गया है: ([^]+)$/,
    (changes) =>
      `A Mongabay story may not be changed, only spelling or a date may be corrected. This was changed: ${changes}`,
  ],
  [
    /^Mongabay की खबर के सारे लिंक रहने चाहिए। यह लिंक हट गया है: ([^]+)$/,
    (url) => `All links of a Mongabay story must stay. This link is gone: ${url}`,
  ],
  [
    /^रिज़र्व बैंक की विज्ञप्ति का एक शब्द भी नहीं बदला जा सकता। यह बदला गया है: ([^]+)$/,
    (changes) =>
      `Not a single word of a Reserve Bank release may be changed. This was changed: ${changes}`,
  ],
  [
    /^(.+), (\d+ × \d+)(?:, फ़ोन पर (\d+ × \d+))?$/,
    (place, size, phone) => `${say(place, 'en')}, ${size}${phone ? `, on phones ${phone}` : ''}`,
  ],
  [
    /^ज़्यादा से ज़्यादा (\d+) अक्षर लिखें। अभी (\d+) हैं।$/,
    (limit, now) => `At most ${limit} characters. Now there are ${now}.`,
  ],
  [
    /^"(.+)" वेबसाइट के दूसरे पेज के लिए है। कोई और पता लिखें।$/,
    (slug) => `"${slug}" is used by another page of the website. Choose a different address.`,
  ],
  [
    /^"(.+)" स्थिति में यह काम नहीं हो सकता।$/,
    (stage) => `This cannot be done while the status is "${say(stage, 'en')}".`,
  ],
  [
    /^पासवर्ड कम से कम (\d+) अक्षरों का होना चाहिए।$/,
    (count) => `The password needs at least ${count} characters.`,
  ],
]

export function say(text: string, language: AdminLanguage): string {
  if (language === 'hi') return text
  const found = ENGLISH[text]
  if (found) return found
  for (const [pattern, english] of PATTERNS) {
    const match = pattern.exec(text)
    if (match) return english(...match.slice(1))
  }
  return text
}

/** Payload says this in English only, with the number of the story instead of its headline. */
const LOCKED =
  /(Document with ID|Global with slug) \S+ is currently locked( by another user)? and cannot be \w+\./
const SOMEBODY_WRITES =
  'कोई और अभी इसमें लिख रहा है। उनका काम पूरा होने पर फिर कोशिश करें, या इसे खोलकर "काम लें" दबाएँ।'
export const sayRefusal = (text: string, language: AdminLanguage) =>
  LOCKED.test(text) ? text.replace(LOCKED, say(SOMEBODY_WRITES, language)) : say(text, language)

export const isHindi = (text: string) => /[\u0900-\u097F]/.test(text)
