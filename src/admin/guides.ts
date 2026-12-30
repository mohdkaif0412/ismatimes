import { atLeast, roleOf, type Role } from '../access/roles'
import { NEW_STORY, storyList } from './links'
import type { AdminLanguage } from './words'

/**
 * The guides that show a person how the newsroom works, on the real pages.
 *
 * To change a guide, change its texts here. To add one, add it to GUIDES. Each text stands in both
 * languages. tests/e2e/guide.spec.ts walks through every guide for every role, and fails when a step
 * points at something that is not on the page any more.
 */
type Words = [hindi: string, english: string]
export const inLanguage = ([hindi, english]: Words, language: AdminLanguage) =>
  language === 'hi' ? hindi : english

/** An address, or a story that is looked up when the guide gets there. */
export type Place = `/admin${string}` | 'my-draft' | 'waiting-story'

export type Step = {
  title: Words
  text: Words
  /** What gets the light: a field by name, or anything by its CSS address. Nothing: a plain card. */
  field?: string
  show?: string
  /** Where this is. Without it, the step stays on the page of the step before. */
  place?: Place
  /** The tab of the story form that must be open, counted from 0. */
  tab?: number
  /** It stands in the menu at the side, which is closed on phones. */
  inMenu?: true
  /** Not always on the page, for example because no story is waiting. The text explains it anyway. */
  sometimes?: true
  /** Only for this role and higher ones. */
  from?: Role
  /** Only for this role and lower ones. */
  upTo?: Role
}

export type Guide = {
  id: string
  icon: string
  title: Words
  about: Words
  from: Role
  upTo?: Role
  steps: Step[]
}

const group = (id: string) => `.nav__wrap section:has(#${id})`
const SAVE = '#action-save'

const GUIDES: Guide[] = [
  {
    id: 'tour',
    icon: 'dashboard',
    from: 'reporter',
    title: ['न्यूज़रूम से पहचान', 'Get to know the newsroom'],
    about: ['कौन सी चीज़ कहाँ है। यहीं से शुरू करें।', 'What is where. Start with this one.'],
    steps: [
      {
        place: '/admin',
        title: ['न्यूज़रूम में आपका स्वागत है', 'Welcome to the newsroom'],
        text: [
          'यह गाइड आपको असली पेज दिखाएगी। गाइड के दौरान कुछ छपता, बदलता या मिटता नहीं है। "आगे" दबाएँ।',
          'This guide shows you the real pages. Nothing is published, changed or deleted while it runs. Press "Next".',
        ],
      },
      {
        show: '.it-dash .it-tiles',
        title: ['खबरों की गिनती', 'Stories at a glance'],
        text: [
          'ड्राफ़्ट, समीक्षा, शेड्यूल और आज छपी खबरें। किसी भी डिब्बे को दबाने पर उसकी सूची खुलती है।',
          'Drafts, stories in review, scheduled stories and those published today. Press a box to open its list.',
        ],
      },
      {
        show: '.it-stack .it-card',
        title: ['आपको क्या करना है', 'What you need to do'],
        text: [
          'दिन की शुरुआत यहाँ से करें। आपके हिस्से का काम अपने आप यहाँ आता है।',
          'Start your day here. Work that waits for you appears by itself.',
        ],
      },
      {
        show: '.it-dash__buttons',
        title: ['जल्दी शुरू करें', 'Quick start'],
        text: ['नई खबर लिखने और फ़ोटो जोड़ने के बटन।', 'Buttons to write a story and to add a photo.'],
      },
      {
        show: group('nav-articles'),
        inMenu: true,
        title: ['खबरों की सूचियाँ', 'Lists of stories'],
        text: [
          'खबर का रास्ता: ड्राफ़्ट, फिर समीक्षा, फिर प्रकाशित। हर पड़ाव की अपनी सूची है।',
          'The way of a story: draft, then review, then published. Each stage has its own list.',
        ],
      },
      {
        show: group('nav-global-homepage'),
        inMenu: true,
        from: 'editor',
        title: ['वेबसाइट के पेज', 'Pages of the website'],
        text: [
          'होमपेज, ब्रेकिंग न्यूज़ और मेन्यू यहाँ से बदलते हैं।',
          'Change the homepage, the breaking news and the menu here.',
        ],
      },
      {
        show: group('nav-media'),
        inMenu: true,
        title: ['फ़ोटो और दस्तावेज़', 'Photos and documents'],
        text: [
          'सभी फ़ोटो और PDF यहाँ रहती हैं। एक बार जोड़ी फ़ोटो कई खबरों में लग सकती है।',
          'All photos and PDF files are kept here. A photo can be used in many stories.',
        ],
      },
      {
        show: group('nav-sections'),
        inMenu: true,
        from: 'editor',
        title: ['सेक्शन, विषय और रिपोर्टर', 'Sections, topics and reporters'],
        text: [
          'खबरें इन्हीं में बँटती हैं। रिपोर्टर के नाम भी यहीं हैं।',
          'Stories are sorted by these. The names of reporters are here too.',
        ],
      },
      {
        show: group('nav-contact-messages'),
        inMenu: true,
        from: 'editor',
        title: ['पाठक', 'Readers'],
        text: [
          'पाठकों के संदेश पढ़ें और न्यूज़लेटर भेजें।',
          'Read messages from readers and send the newsletter.',
        ],
      },
      {
        show: group('nav-users'),
        inMenu: true,
        from: 'admin',
        title: ['सेटिंग्स', 'Settings'],
        text: [
          'सिर्फ़ एडमिन के लिए: टीम के अकाउंट, विज्ञापन, साइट की जानकारी और काम का रिकॉर्ड।',
          'For admins only: accounts of the team, ads, facts about the site and the activity log.',
        ],
      },
      {
        show: '.it-switch',
        title: ['भाषा', 'Language'],
        text: [
          'पूरा पैनल हिन्दी या अंग्रेज़ी में देखें। खबर की भाषा इससे नहीं बदलती।',
          'See the whole panel in Hindi or English. This does not change the language of a story.',
        ],
      },
      {
        show: '.it-nav-foot',
        inMenu: true,
        title: ['आपका अकाउंट', 'Your account'],
        text: [
          'अपने नाम पर दबाकर पासवर्ड और दो कदम वाला लॉगिन देखें। साझा कंप्यूटर पर काम के बाद लॉगआउट करें।',
          'Press your name for your password and two-step login. On a shared computer, log out after work.',
        ],
      },
      {
        show: '#nav-guide',
        inMenu: true,
        title: ['गाइड हमेशा यहाँ है', 'The guide is always here'],
        text: [
          'कोई काम भूल जाएँ तो यहाँ दबाएँ और उसकी गाइड फिर से चलाएँ।',
          'If you forget how something works, press here and run its guide again.',
        ],
      },
    ],
  },
  {
    id: 'write',
    icon: 'draft',
    from: 'reporter',
    title: ['खबर लिखना', 'Write a story'],
    about: ['हेडलाइन से लेकर भेजने या छापने तक।', 'From the headline until it is sent or published.'],
    steps: [
      {
        place: 'my-draft',
        title: ['एक खाली ड्राफ़्ट', 'An empty draft'],
        text: [
          'यह आपका खाली ड्राफ़्ट है। पाठक इसे नहीं देख सकते। गाइड के बाद आप इसी में लिख सकते हैं।',
          'This is an empty draft of yours. Readers cannot see it. After the guide you can write in it.',
        ],
      },
      {
        field: 'headline',
        tab: 0,
        title: ['हेडलाइन', 'Headline'],
        text: [
          'साफ़ और सच्ची लिखें: क्या हुआ और कहाँ हुआ। वही लिखें जो खबर में है।',
          'Make it clear and true: what happened, and where. Say only what the story says.',
        ],
      },
      {
        field: 'summary',
        tab: 0,
        title: ['सारांश', 'Summary'],
        text: [
          'एक-दो वाक्यों में पूरी बात: कौन, क्या, कहाँ, कब। "आज" की जगह पूरी तारीख लिखें।',
          'The whole point in one or two sentences: who, what, where, when. Write the full date, not "today".',
        ],
      },
      {
        show: '.rich-text-lexical',
        tab: 0,
        title: ['पूरी खबर', 'Full story'],
        text: [
          'सबसे ज़रूरी बात पहले लिखें। फ़ोटो, कथन या तालिका जोड़ने के लिए / दबाएँ। लिखा हुआ अपने आप सेव होता रहता है।',
          'Put the most important point first. Press / to add a photo, a quote or a table. Your text is saved by itself.',
        ],
      },
      {
        field: 'leadImage',
        tab: 1,
        title: ['मुख्य फ़ोटो', 'Main photo'],
        text: [
          'कम से कम 1200px चौड़ी फ़ोटो लगाएँ। उसका विवरण और क्रेडिट भी भरें। इंटरनेट से उठाई हुई फ़ोटो न लगाएँ।',
          'Use a photo at least 1200px wide, with a description and a credit. Never use a photo taken from the internet.',
        ],
      },
      {
        field: 'seoTitle',
        tab: 2,
        title: ['Google और WhatsApp', 'Google and WhatsApp'],
        text: [
          'यहाँ दिखता है कि खबर Google और WhatsApp में कैसी लगेगी। ये खाने खाली छोड़ सकते हैं।',
          'Here you see how the story will look in Google and WhatsApp. You can leave these fields empty.',
        ],
      },
      {
        field: 'sources',
        tab: 3,
        title: ['स्रोत', 'Sources'],
        text: [
          'जानकारी किसने दी या किस दस्तावेज़ से मिली। पाठक इसे देखते हैं, इसलिए गुप्त स्रोत का नाम यहाँ कभी न लिखें।',
          'Who told you, or which document says so. Readers see this, so never name a secret source here.',
        ],
      },
      {
        field: 'sensitiveKinds',
        tab: 3,
        title: ['क्या खबर संवेदनशील है?', 'Is the story sensitive?'],
        text: [
          'अपराध, अदालत, सांप्रदायिक, नाबालिग या चुनाव की खबर हो तो यहाँ चुनें। तब दूसरे व्यक्ति की मंज़ूरी के बिना खबर नहीं छपेगी।',
          'Choose here if it is about crime, a court, communal matters, minors or elections. It then needs approval by a second person before it can be published.',
        ],
      },
      {
        field: 'section',
        title: ['सेक्शन, ज़िला और लेबल', 'Section, district and label'],
        text: [
          'पहले सेक्शन चुनें, फिर ज़िला। लेबल बताता है कि खबर किस तरह की है। जिस खबर के पैसे मिले हों, वह हमेशा "प्रायोजित" है।',
          'Choose the section first, then the district. The label says what kind of story it is. A paid story is always "Sponsored".',
        ],
      },
      {
        show: '.it-check',
        title: ['क्या बाकी है', 'What is missing'],
        text: [
          'यह सूची बताती है कि क्या भरना बाकी है। किसी लाइन को दबाएँ तो सीधे उसी जगह पहुँचेंगे।',
          'This list shows what still has to be filled in. Press a line to go straight there.',
        ],
      },
      {
        show: '.workflow-submit',
        upTo: 'sub_editor',
        title: ['समीक्षा के लिए भेजें', 'Send for review'],
        text: [
          'खबर पूरी हो जाए तो यह बटन दबाएँ। उप-संपादक या संपादक उसे जाँचेंगे। छापने का काम सिर्फ़ संपादक करते हैं।',
          'Press this when the story is complete. A sub-editor or an editor will check it. Only editors can publish.',
        ],
      },
      {
        show: SAVE,
        from: 'editor',
        title: ['प्रकाशित करें', 'Publish'],
        text: [
          'संपादक यहाँ से खबर छापते हैं। कुछ बाकी हो तो खबर नहीं छपेगी और बताया जाएगा कि क्या भरना है।',
          'Editors publish from here. If something is missing, the story is not published and you are told what to fill in.',
        ],
      },
    ],
  },
  {
    id: 'photo',
    icon: 'media',
    from: 'reporter',
    title: ['फ़ोटो जोड़ना', 'Add a photo'],
    about: ['विवरण और क्रेडिट के साथ।', 'With its description and credit.'],
    steps: [
      {
        place: '/admin/collections/media/create',
        show: '.file-field',
        title: ['फ़ोटो चुनें', 'Choose the photo'],
        text: [
          'फ़ोटो यहाँ खींचकर छोड़ें या फ़ाइल चुनें: JPG, PNG, WebP या AVIF, 20 MB तक। WhatsApp से आई छोटी फ़ोटो की जगह असली फ़ाइल माँगें।',
          'Drop a photo here or choose a file: JPG, PNG, WebP or AVIF, up to 20 MB. Ask for the original file, not the small copy from WhatsApp.',
        ],
      },
      {
        field: 'alt',
        title: ['फ़ोटो में क्या दिख रहा है', 'What the photo shows'],
        text: [
          'एक सीधा वाक्य, उन पाठकों के लिए जो देख नहीं सकते। पीड़ित या नाबालिग की पहचान न लिखें।',
          'One plain sentence, for readers who cannot see. Do not identify victims or minors.',
        ],
      },
      {
        field: 'credit',
        title: ['क्रेडिट', 'Credit'],
        text: [
          'फ़ोटो किसने खींची या किस एजेंसी की है। इसके बिना फ़ोटो किसी खबर की मुख्य फ़ोटो नहीं बन सकती।',
          'Who took the photo, or which agency it is from. Without it, the photo cannot be the main photo of a story.',
        ],
      },
      {
        show: SAVE,
        title: ['सेव करें', 'Save'],
        text: [
          'सेव करने के बाद फ़ोटो हर खबर में चुनी जा सकती है।',
          'Once saved, the photo can be chosen in any story.',
        ],
      },
    ],
  },
  {
    id: 'returned',
    icon: 'missing',
    from: 'reporter',
    upTo: 'sub_editor',
    title: ['वापस आई खबर ठीक करना', 'Correct a returned story'],
    about: ['टिप्पणी पढ़ें, ठीक करें, फिर भेजें।', 'Read the note, correct it, send it again.'],
    steps: [
      {
        place: '/admin',
        show: '.it-stack .it-card',
        title: ['खबर वापस आई है?', 'Has a story come back?'],
        text: [
          'खबर वापस आए तो यहाँ लिखा होगा: "संपादक की टिप्पणी देखकर ठीक करें"। उसी लाइन को दबाएँ।',
          'If a story was sent back, you see here: "Read the editor’s note and correct your story". Press that line.',
        ],
      },
      {
        show: '#nav-mine',
        inMenu: true,
        title: ['मेरे ड्राफ़्ट', 'My drafts'],
        text: [
          'वापस आई खबर फिर से ड्राफ़्ट बन जाती है और इसी सूची में मिलती है।',
          'A returned story is a draft again, so you find it in this list.',
        ],
      },
      {
        place: 'my-draft',
        field: 'workflowNote',
        sometimes: true,
        title: ['टिप्पणी', 'The note'],
        text: [
          'वापस आई खबर के किनारे वाले हिस्से में "टिप्पणी" होती है। उसमें लिखा होता है कि क्या ठीक करना है।',
          'On a returned story, the column at the side has a "Note". It says what to correct.',
        ],
      },
      {
        show: '.workflow-submit',
        title: ['दोबारा भेजें', 'Send it again'],
        text: [
          'ठीक करने के बाद यही बटन दबाएँ। भेजने के बाद रिपोर्टर खबर नहीं बदल सकते, जब तक वह वापस न आए।',
          'After correcting it, press this button. Once sent, a reporter cannot change the story unless it comes back.',
        ],
      },
    ],
  },
  {
    id: 'review',
    icon: 'review',
    from: 'sub_editor',
    title: ['खबर जाँचना', 'Review a story'],
    about: ['पढ़ें, सुधारें या वापस भेजें।', 'Read it, correct it or send it back.'],
    steps: [
      {
        place: storyList('in_review') as Place,
        show: '.it-tabs',
        title: ['जाँच का इंतज़ार', 'Waiting for review'],
        text: [
          'रिपोर्टर की भेजी हुई खबरें इस सूची में आती हैं। हेडलाइन दबाकर खबर खोलें।',
          'Stories sent by reporters come to this list. Press a headline to open the story.',
        ],
      },
      {
        place: 'waiting-story',
        show: '.workflow-panel',
        title: ['खबर की स्थिति', 'Status of the story'],
        text: [
          'यहाँ दिखता है कि खबर किस पड़ाव पर है और आप उसके साथ क्या कर सकते हैं।',
          'This shows which stage the story is in and what you can do with it.',
        ],
      },
      {
        show: '.rich-text-lexical',
        tab: 0,
        title: ['पढ़ें और सुधारें', 'Read and correct'],
        text: [
          'नाम, पद, तारीख और संख्या जाँचें। समीक्षा में भेजी हुई खबर को आप यहीं सुधार सकते हैं।',
          'Check names, positions, dates and numbers. You can correct a story in review right here.',
        ],
      },
      {
        field: 'sources',
        tab: 3,
        title: ['स्रोत जाँचें', 'Check the sources'],
        text: [
          'क्या कम से कम एक स्रोत का नाम है? क्या दूसरे पक्ष का जवाब है?',
          'Is at least one source named? Is there a reply from the other side?',
        ],
      },
      {
        field: 'sensitiveKinds',
        tab: 3,
        title: ['संवेदनशील खबर', 'Sensitive story'],
        text: [
          'रिपोर्टर ने निशान न लगाया हो तो आप लगाएँ। पीड़ित और नाबालिग का नाम, फ़ोटो, पता या स्कूल खबर में नहीं होना चाहिए।',
          'If the reporter did not mark it, mark it yourself. The story must not give the name, photo, address or school of victims and minors.',
        ],
      },
      {
        show: '#preview-button',
        title: ['प्रीव्यू', 'Preview'],
        text: [
          'खबर को वैसे देखें जैसे पाठक देखेंगे। प्रीव्यू सिर्फ़ टीम को दिखता है।',
          'See the story as readers will see it. Only the team can open a preview.',
        ],
      },
      {
        show: '.workflow-send_back',
        sometimes: true,
        title: ['वापस भेजें', 'Send it back'],
        text: [
          'कुछ ठीक कराना हो तो "ड्राफ़्ट में वापस भेजें" दबाएँ और साफ़ लिखें कि क्या बदलना है। यह बटन समीक्षा वाली खबर में दिखता है।',
          'If something must be corrected, press "Send back to draft" and say clearly what to change. This button is on stories in review.',
        ],
      },
      {
        show: '.it-check',
        upTo: 'sub_editor',
        title: ['खबर ठीक है?', 'Is the story fine?'],
        text: [
          'यहाँ सब पूरा हो तो खबर को समीक्षा में ही रहने दें और संपादक को बताएँ। छापने का काम संपादक करते हैं।',
          'If everything here is ready, leave the story in review and tell an editor. Editors do the publishing.',
        ],
      },
      {
        show: '.it-check',
        from: 'editor',
        title: ['खबर ठीक है?', 'Is the story fine?'],
        text: [
          'यहाँ सब पूरा हो तो खबर छप सकती है। आगे की बात "खबर छापना" गाइड में है।',
          'If everything here is ready, the story can be published. The guide "Publish a story" shows what comes next.',
        ],
      },
    ],
  },
  {
    id: 'publish',
    icon: 'published',
    from: 'editor',
    title: ['खबर छापना', 'Publish a story'],
    about: [
      'अभी या तय समय पर, और छपने के बाद सुधार।',
      'Now or at a set time, and corrections afterwards.',
    ],
    steps: [
      {
        place: 'waiting-story',
        show: '.it-check',
        title: ['पहले सूची देखें', 'Look at the list first'],
        text: [
          'जब तक यहाँ कुछ बाकी है, खबर नहीं छपेगी।',
          'While anything is missing here, the story cannot be published.',
        ],
      },
      {
        show: '.workflow-approve',
        sometimes: true,
        title: ['संवेदनशील खबर की मंज़ूरी', 'Approve a sensitive story'],
        text: [
          'संवेदनशील खबर में मंज़ूरी का बटन दिखता है। जिसने खबर बनाई या आख़िरी बार बदली, वह मंज़ूरी नहीं दे सकता।',
          'A sensitive story has a button for approval. Whoever created or last edited the story cannot approve it.',
        ],
      },
      {
        show: SAVE,
        title: ['अभी छापें', 'Publish now'],
        text: [
          'यह बटन दबाते ही खबर वेबसाइट पर आ जाती है।',
          'As soon as you press this button, the story is on the website.',
        ],
      },
      {
        show: '.workflow-schedule',
        title: ['तय समय पर छापें', 'Publish at a set time'],
        text: [
          'दिन और समय चुनें। खबर उसी समय अपने आप छप जाएगी और तब तक "शेड्यूल" सूची में रहेगी।',
          'Choose the day and time. The story is then published by itself, and stays in the "Scheduled" list until then.',
        ],
      },
      {
        field: 'correctionNotes',
        tab: 3,
        title: ['छपने के बाद गलती मिले', 'A mistake after publishing'],
        text: [
          'गलती छिपाएँ नहीं। खबर ठीक करें और यहाँ लिखें कि क्या बदला। पाठकों को यह नोट दिखता है।',
          'Do not hide it. Correct the story and say here what changed. Readers see this note.',
        ],
      },
      {
        show: '.workflow-remove',
        sometimes: true,
        title: ['वेबसाइट से हटाना', 'Take a story off the website'],
        text: [
          'छपी हुई खबर में "वेबसाइट से हटाएँ" बटन होता है। कारण लिखना ज़रूरी है और वह रिकॉर्ड में रहता है।',
          'A published story has the button "Remove from website". You must give a reason, and it is kept on record.',
        ],
      },
    ],
  },
  {
    id: 'pib',
    icon: 'documents',
    from: 'sub_editor',
    title: ['PIB की विज्ञप्तियाँ', 'Releases from PIB'],
    about: [
      'सरकार की विज्ञप्तियाँ पढ़ना और छापना।',
      'Read releases of the government and publish them.',
    ],
    steps: [
      {
        place: storyList('pib') as Place,
        show: '.it-tabs nav a[aria-current]',
        title: ['PIB से आई खबरें', 'What came from PIB'],
        text: [
          'सरकार की नई विज्ञप्तियाँ वेबसाइट पर अपने आप यहाँ आती रहती हैं। ये ड्राफ़्ट हैं, पाठक इन्हें नहीं देख सकते।',
          'On the website, new releases of the government come here by themselves. They are drafts, so readers cannot see them.',
        ],
      },
      {
        show: '.it-bring button',
        title: ['अभी लाएँ', 'Get them now'],
        text: [
          'इंतज़ार न करना हो तो यह बटन दबाएँ। जो विज्ञप्ति पहले आ चुकी है, वह दोबारा नहीं आती।',
          'Press this if you do not want to wait. A release that is already here does not come twice.',
        ],
      },
      {
        show: '.it-story-cell',
        sometimes: true,
        title: ['पहले पढ़ें', 'Read it first'],
        text: [
          'हेडलाइन दबाकर विज्ञप्ति खोलें और पढ़ें। फ़ोटो ज़रूरी नहीं है, पर अपनी फ़ोटो लगा सकते हैं। जिस ड्राफ़्ट को कोई नहीं बदलता, वह 7 दिन बाद मिट जाता है।',
          'Press the headline to open the release, and read it. A photo is not required, but you can add one of ours. A draft that nobody edits is deleted after 7 days.',
        ],
      },
      {
        show: '.table thead input[type="checkbox"]',
        sometimes: true,
        upTo: 'sub_editor',
        title: ['संपादक को बताएँ', 'Tell an editor'],
        text: [
          'जो विज्ञप्ति छपनी चाहिए, उसे खोलकर समीक्षा के लिए भेजें। छापने का काम संपादक करते हैं।',
          'Open a release that should be published and send it for review. Editors do the publishing.',
        ],
      },
      {
        show: '.table thead input[type="checkbox"]',
        sometimes: true,
        from: 'editor',
        title: ['कई एक साथ छापें', 'Publish several at once'],
        text: [
          'सिर्फ़ पढ़ी हुई विज्ञप्तियों पर निशान लगाएँ, फिर "छापें" और "पक्का करें" दबाएँ। कोई न छपे तो संदेश में उसकी हेडलाइन और कारण लिखा होगा।',
          'Tick only the releases you have read, then press "Publish" and "Confirm". If one is refused, the message gives its headline and the reason.',
        ],
      },
    ],
  },
  {
    id: 'free-news',
    icon: 'documents',
    from: 'sub_editor',
    title: ['मुफ़्त स्रोतों की खबरें', 'Free news'],
    about: [
      'Global Voices, Mongabay और दूसरे स्रोतों की खबरें।',
      'Stories from Global Voices, Mongabay and others.',
    ],
    steps: [
      {
        place: storyList('free') as Place,
        show: '.it-tabs nav a[aria-current]',
        title: ['मुफ़्त स्रोतों से आई खबरें', 'What came from free sources'],
        text: [
          'दूसरों की वे खबरें यहाँ ड्राफ़्ट बनकर आती हैं जिन्हें हम छाप सकते हैं। पाठक इन्हें नहीं देख सकते।',
          'Stories of others that we may publish come here as drafts. Readers cannot see them.',
        ],
      },
      {
        show: '.it-tabs__source',
        title: ['स्रोत चुनें', 'Choose a source'],
        text: [
          'यहाँ एक स्रोत चुन सकते हैं। हर स्रोत के नियम अलग हैं।',
          'Here you can choose one source. Every source has its own rules.',
        ],
      },
      {
        show: '.it-bring button',
        sometimes: true,
        title: ['अभी लाएँ', 'Bring them now'],
        text: [
          'इंतज़ार न करना हो तो यह बटन दबाएँ। हर स्रोत की एक लाइन बताएगी कि कितनी खबरें आईं, या क्यों नहीं आईं।',
          'Press this if you do not want to wait. One line for each source says how many came, or why none came.',
        ],
      },
      {
        show: '.it-story-cell',
        sometimes: true,
        title: ['पहले नियम पढ़ें', 'Read the rules first'],
        text: [
          'हेडलाइन दबाकर खबर खोलें। पूरी खबर के ऊपर लिखा है कि इस स्रोत की खबर में क्या बदल सकते हैं और क्या नहीं।',
          'Press the headline to open the story. Above the text it says what you may change for this source, and what not.',
        ],
      },
      {
        show: '.it-story-cell',
        sometimes: true,
        title: ['फ़ोटो और क्रेडिट', 'Photo and credit'],
        text: [
          'अपनी फ़ोटो लगाएँ, उसके बिना खबर नहीं छपेगी। लेखक और स्रोत का नाम न हटाएँ। [TEXT MISSING] लिखा हो तो मूल खबर से पूरी खबर लाएँ।',
          'Add a photo of ours: without it the story cannot be published. Keep the names of the writer and the source. If it says [TEXT MISSING], bring the text from the original story.',
        ],
      },
      {
        show: '.it-tabs',
        upTo: 'sub_editor',
        title: ['समीक्षा के लिए भेजें', 'Send it for review'],
        text: [
          'तैयार खबर को खोलकर समीक्षा के लिए भेजें। छापने का काम संपादक करते हैं।',
          'Open a story that is ready and send it for review. Editors do the publishing.',
        ],
      },
      {
        show: '.it-tabs',
        from: 'editor',
        title: ['फिर छापें', 'Then publish'],
        text: [
          'खबर के पेज पर ऊपर "छापें" दबाएँ। कोई नियम टूटे तो संदेश बताएगा कि क्या ठीक करना है।',
          'Press "Publish" at the top of the page of the story. If a rule is broken, the message says what to repair.',
        ],
      },
    ],
  },
  {
    id: 'homepage',
    icon: 'homepage',
    from: 'editor',
    title: ['होमपेज सजाना', 'Arrange the homepage'],
    about: ['मुख्य खबर और नीचे के हिस्से।', 'The main story and the parts below it.'],
    steps: [
      {
        place: '/admin/globals/homepage',
        field: 'lead',
        title: ['मुख्य खबर', 'Main story'],
        text: [
          'होमपेज की सबसे बड़ी खबर। खाली छोड़ें तो सबसे नई खबर अपने आप आएगी।',
          'The biggest story of the homepage. If you leave it empty, the newest story comes by itself.',
        ],
      },
      {
        field: 'leadRelated',
        title: ['जुड़ी हुई खबरें', 'Linked stories'],
        text: [
          'मुख्य खबर से जुड़ी 2 खबरें, जो उसके साथ दिखती हैं। खाली छोड़ सकते हैं।',
          'Up to 2 stories that belong to the main story and show with it. You can leave this empty.',
        ],
      },
      {
        field: 'secondary',
        title: ['साथ की खबरें', 'Stories beside it'],
        text: [
          'मुख्य खबर के साथ दिखने वाली 4 खबरें। एक खबर होमपेज पर एक ही जगह चुनें।',
          'The 4 stories shown with the main story. Choose each story only once on the homepage.',
        ],
      },
      {
        field: 'blocks',
        title: ['नीचे के हिस्से', 'The parts below'],
        text: [
          'हिस्सों को खींचकर उनका क्रम बदलें। किसी हिस्से को कुछ समय के लिए छिपा भी सकते हैं।',
          'Drag the parts to change their order. You can also hide a part for a while.',
        ],
      },
      {
        show: '.it-button:has(.it-icon--views)',
        title: ['पहले देख लें', 'Look before you save'],
        text: [
          'यह बटन नए होमपेज को एक अलग टैब में दिखाता है। तब तक पाठकों के लिए कुछ नहीं बदलता।',
          'This button shows the new homepage in another tab. Nothing changes for readers until you save.',
        ],
      },
      {
        show: SAVE,
        title: ['सेव करें', 'Save'],
        text: [
          'सेव करते ही बदलाव पाठकों को दिखता है। इसलिए पहले देख लें कि सब ठीक है।',
          'Readers see the change as soon as you save. So check first that all is right.',
        ],
      },
    ],
  },
  {
    id: 'breaking',
    icon: 'breaking-news',
    from: 'editor',
    title: ['ब्रेकिंग न्यूज़ लगाना', 'Set breaking news'],
    about: ['पट्टी चालू करना और समय पर हटाना।', 'Switch the bar on, and let it end in time.'],
    steps: [
      {
        place: '/admin/globals/breaking-news',
        field: 'text',
        title: ['एक छोटी, पक्की लाइन', 'One short, confirmed line'],
        text: [
          'सिर्फ़ वही लिखें जिसकी पुष्टि हो चुकी है। 140 अक्षर तक।',
          'Write only what is confirmed. Up to 140 characters.',
        ],
      },
      {
        field: 'article',
        title: ['पूरी खबर जोड़ें', 'Link the full story'],
        text: [
          'पट्टी दबाने पर पाठक इसी खबर पर पहुँचेंगे। सिर्फ़ छपी हुई खबर चुन सकते हैं।',
          'Readers who press the bar come to this story. You can only choose a published one.',
        ],
      },
      {
        field: 'expiresAt',
        title: ['कब हट जाए', 'When it ends'],
        text: [
          'समय ज़रूर चुनें, ताकि पुरानी ब्रेकिंग न्यूज़ न दिखती रहे। पट्टी उस समय अपने आप हट जाती है।',
          'Always choose a time, so that old breaking news does not stay. The bar goes away by itself then.',
        ],
      },
      {
        field: 'enabled',
        title: ['चालू करें और सेव करें', 'Switch it on and save'],
        text: [
          'यहाँ निशान लगाएँ और ऊपर सेव करें। पट्टी जल्दी हटानी हो तो निशान हटाकर फिर सेव करें।',
          'Tick this and save at the top. To end the bar early, take the tick away and save again.',
        ],
      },
    ],
  },
  {
    id: 'readers',
    icon: 'contact-messages',
    from: 'editor',
    title: ['पाठकों से बात', 'Talk to readers'],
    about: ['संदेश पढ़ना और न्यूज़लेटर भेजना।', 'Read messages and send the newsletter.'],
    steps: [
      {
        place: '/admin/collections/contact-messages',
        show: '.collection-list .list-header',
        title: ['पाठकों के संदेश', 'Messages from readers'],
        text: [
          'संपर्क पेज से आए संदेश यहाँ हैं। जवाब अपने ईमेल से दें, फिर संदेश में "जवाब दे दिया" पर निशान लगाएँ।',
          'Messages from the contact page are here. Answer from your own email, then tick "Answered" in the message.',
        ],
      },
      {
        place: '/admin/collections/newsletters/create',
        field: 'subject',
        title: ['नया न्यूज़लेटर', 'A new newsletter'],
        text: [
          'विषय वही लाइन है जो पाठक अपने ईमेल में सबसे पहले देखते हैं।',
          'The subject is the first line that readers see in their email.',
        ],
      },
      {
        field: 'stories',
        title: ['खबरें चुनें', 'Choose the stories'],
        text: [
          '1 से 12 छपी हुई खबरें, उसी क्रम में जिसमें पाठक देखेंगे।',
          'From 1 to 12 published stories, in the order in which readers will see them.',
        ],
      },
      {
        field: 'send',
        title: ['भेजने से पहले रुकें', 'Stop before you send'],
        text: [
          'यहाँ निशान लगाकर सेव करते ही ईमेल जाने लगते हैं। उसके बाद उन्हें रोका या बदला नहीं जा सकता।',
          'Emails go out as soon as you tick this and save. After that they cannot be stopped or changed.',
        ],
      },
    ],
  },
  {
    id: 'team',
    icon: 'users',
    from: 'admin',
    title: ['टीम के अकाउंट', 'Accounts of the team'],
    about: ['नया साथी जोड़ना और भूमिका चुनना।', 'Add a colleague and choose the role.'],
    steps: [
      {
        place: '/admin/collections/users/create',
        field: 'email',
        title: ['ईमेल और पासवर्ड', 'Email and password'],
        text: [
          'हर व्यक्ति का अपना अकाउंट बनाएँ। एक अकाउंट कई लोगों को कभी न दें।',
          'Give each person an account of their own. Never share one account between people.',
        ],
      },
      {
        field: 'role',
        title: ['भूमिका', 'Role'],
        text: [
          'रिपोर्टर लिखते हैं, उप-संपादक जाँचते हैं, संपादक छापते हैं और एडमिन अकाउंट सँभालते हैं। उतना ही अधिकार दें जितना काम के लिए चाहिए। हर व्यक्ति को अपनी भूमिका की गाइड दिखती है।',
          'Reporters write, sub-editors check, editors publish and admins manage accounts. Give only the rights that the work needs. Everybody sees the guides of their own role.',
        ],
      },
      {
        field: 'disabled',
        title: ['कोई टीम छोड़ दे', 'When somebody leaves'],
        text: [
          'अकाउंट मिटाएँ नहीं, यहाँ से बंद करें। उनकी खबरें वैसी ही रहेंगी।',
          'Do not delete the account. Switch it off here. Their stories stay as they are.',
        ],
      },
      {
        show: SAVE,
        title: ['सेव करें', 'Save'],
        text: [
          'इसके बाद व्यक्ति लॉगिन कर सकता है। संपादक और एडमिन को पहली बार ऑथेंटिकेटर ऐप भी जोड़ना होगा।',
          'After this the person can log in. Editors and admins must also connect an authenticator app the first time.',
        ],
      },
      {
        place: '/admin/collections/audit-log',
        show: '.collection-list .list-header',
        title: ['काम का रिकॉर्ड', 'Activity log'],
        text: [
          'किसने, कब, क्या छापा, हटाया या बदला। इस रिकॉर्ड को कोई बदल नहीं सकता।',
          'Who published, removed or changed what, and when. Nobody can edit this log in the panel.',
        ],
      },
    ],
  },
  {
    id: 'ads',
    icon: 'ads',
    from: 'admin',
    title: ['विज्ञापन और साइट की जानकारी', 'Ads and facts about the site'],
    about: ['अपना विज्ञापन लगाना, फ़ोन और लिंक बदलना।', 'Add your own ad, change phone and links.'],
    steps: [
      {
        place: '/admin/collections/ads/create',
        field: 'place',
        title: ['विज्ञापन कहाँ दिखे', 'Where the ad shows'],
        text: [
          'जगह चुनें। उसके नाम के साथ तस्वीर का सही नाप लिखा है।',
          'Choose the place. The right size of the picture is written beside its name.',
        ],
      },
      {
        field: 'image',
        title: ['तस्वीर', 'Picture'],
        text: [
          'चौड़ी पट्टी के लिए फ़ोन वाली अलग तस्वीर भी लगाएँ, नहीं तो अक्षर बहुत छोटे दिखेंगे।',
          'For a wide banner, add a separate picture for phones too, or its letters will be tiny.',
        ],
      },
      {
        field: 'endsAt',
        title: ['आख़िरी तारीख', 'Last date'],
        text: [
          'इस तारीख के बाद विज्ञापन अपने आप हट जाता है।',
          'After this date the ad goes away by itself.',
        ],
      },
      {
        place: '/admin/globals/site-settings',
        field: 'phone',
        title: ['फ़ोन, ईमेल और लिंक', 'Phone, email and links'],
        text: [
          'यहाँ बदली हुई जानकारी पूरी वेबसाइट पर बदल जाती है। इसलिए सेव करने से पहले दोबारा पढ़ें।',
          'What you change here changes on the whole website. So read it again before you save.',
        ],
      },
    ],
  },
]

type Person = Parameters<typeof roleOf>[0]
const suits = (person: Person, { from, upTo }: { from?: Role; upTo?: Role }) =>
  (!from || atLeast(person, from)) && (!upTo || roleOf(person) === upTo || !atLeast(person, upTo))

/** The guides of this person, each with only the steps that fit the role. */
export function guidesFor(person: Person): Guide[] {
  if (!roleOf(person)) return []
  return GUIDES.filter((guide) => suits(person, guide)).map((guide) => ({
    ...guide,
    steps: guide.steps.filter((step) => suits(person, step)),
  }))
}

/** Where a person's finished guides are kept, among Payload's own preferences. */
export const GUIDE_KEY = 'guides'
export type GuideProgress = { done?: string[]; greeted?: boolean }

/**
 * The address of a step. A practice draft is used again while it is still empty, so that repeating
 * a guide does not fill the newsroom with empty stories.
 */
export async function findPlace(place: Place, userId: number | string): Promise<string> {
  const first = async (where: Record<string, string>) => {
    const query = new URLSearchParams({ draft: 'true', depth: '0', limit: '1', ...where })
    const answer = await fetch(`/api/articles?${query}`, { credentials: 'same-origin' }).catch(
      () => null,
    )
    const id = answer?.ok ? (await answer.json()).docs[0]?.id : null
    return id ? `/admin/collections/articles/${id}` : null
  }
  if (place !== 'my-draft' && place !== 'waiting-story') return place
  const waiting =
    place === 'waiting-story' &&
    (await first({ 'where[workflow][equals]': 'in_review', sort: 'updatedAt' }))
  return (
    waiting ||
    (await first({
      'where[and][0][workflow][equals]': 'draft',
      'where[and][1][createdBy][equals]': String(userId),
      'where[and][2][headline][exists]': 'false',
      'where[and][3][summary][exists]': 'false',
    })) ||
    NEW_STORY
  )
}

type Box = { top: number; left: number; width: number; height: number }

/** Beside the lit part: below, above, right or left, wherever there is room. */
export function cardPosition(
  target: Box | null,
  card: { width: number; height: number },
  view: { width: number; height: number },
): { top: number; left: number } {
  const edge = 12
  const space = 14
  const inside = (value: number, size: number, limit: number) =>
    Math.max(edge, Math.min(value, limit - size - edge))
  if (!target) {
    return {
      top: inside((view.height - card.height) / 2, card.height, view.height),
      left: inside((view.width - card.width) / 2, card.width, view.width),
    }
  }
  const left = inside(target.left, card.width, view.width)
  const top = inside(target.top, card.height, view.height)
  const below = target.top + target.height + space
  const above = target.top - space - card.height
  const right = target.left + target.width + space
  const before = target.left - space - card.width
  if (below + card.height + edge <= view.height) return { top: below, left }
  if (above >= edge) return { top: above, left }
  if (right + card.width + edge <= view.width) return { top, left: right }
  if (before >= edge) return { top, left: before }
  // No room beside it: over its lower end, so that its beginning stays free.
  return { top: view.height - card.height - edge, left: inside(view.width, card.width, view.width) }
}
