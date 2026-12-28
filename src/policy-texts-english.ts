import type { POLICY_TEXTS } from './policy-texts'

type Policy = (typeof POLICY_TEXTS)[number]['slug']

/**
 * The six policy pages in English: a translation of policy-texts.ts, line by line. Change both together.
 * A test checks that headings, lists, links and missing facts are the same in both.
 */
export const POLICY_TEXTS_ENGLISH: Record<
  Policy,
  { title: string; description: string; text: string }
> = {
  'editorial-policy': {
    title: 'Editorial policy',
    description:
      'How ISMA TIMES chooses, checks and publishes news: sources, the right of reply, protecting the identity of victims, independence from advertisers, and rules for AI.',
    text: `This page explains how ISMA TIMES chooses, checks and publishes news.
If we do not live up to these rules, you can tell us so. The [corrections policy](/corrections/) says how.
## Our work
We report in Hindi and English on Bihar, Delhi, Jammu and Kashmir, India and the world. We also try to bring out the views of people whose voices are seldom heard. Taking sides is not our job. Our job is to give correct information.
## Our independence
- Editors decide which stories are published. Advertisers, politicians, officials and organisations do not.
- No story is published or held back in return for money, advertising or because of pressure.
- If a story concerns the owner or the owner's business, the story clearly states this connection.
- The page on [ownership and funding](/ownership/) says where the newspaper's money comes from.
## How a story gets from the reporter to the reader
- Reporters write a story and send it for checking. They and the sub-editors cannot publish it themselves.
- Only an editor or an admin can publish a story. They can also send it back for changes.
- A story cannot be published without a headline, a summary, the writer's name, a main photo, a photo description and a photo credit.
- The newsroom keeps a record of who changed what, and when.
This process is for stories written on this website. Stories brought over from our old website have been kept as they were published. If you see a mistake in them, please tell us.
## Sources
- We say who gave us the information or which document it came from.
- Information from an unnamed source is an exception. We use it only when being named would put the person in danger and the matter is important to the public.
- The editor knows the name of such a source. The story says why the name is not given.
- We do not publish a personal attack on anyone based on an unnamed source.
## The other side
If a story contains an allegation against someone, we ask that person or their organisation for a reply before publishing. If they reply, the reply is included in the story. If they do not, the story says that a reply was requested. If a reply comes later, it is added to the story.
## Police and court news
- An arrest, an FIR or an allegation does not mean that a person is guilty. Only a court decides guilt.
- We write "accused", not "criminal", until a court has given its judgment.
- What was said in court and what the court decided are reported separately.
- If we reported an allegation against a person who is later acquitted, a separate rule in the [corrections policy](/corrections/) applies.
## People we do not identify
- Victims of sexual violence, and minors connected with a crime, whether as victims, witnesses or accused.
- Identity means more than a name. It also includes a photo, an address, a village or neighbourhood, a school and the names of relatives.
## Sensitive stories
Stories about crime, courts, communal matters, minors and elections are marked "sensitive" in the newsroom. These rules then apply:
- The story cannot be published without the approval of a second person at editor level. Whoever wrote the story or last changed it cannot give this approval.
- The editor must tick boxes to confirm that the story has a named source, that the other side has replied or was asked to reply, and that identities are protected.
- If the story is changed after approval, it needs a new approval.
In stories about communal tension, we do not publish inflammatory words or rumours. In election coverage, we do not publish a party's campaign material as news.
## Photos and videos
- Every new main photo carries the name of the person who took or supplied it. Photos from the old website do not have this name recorded yet.
- If we have to use an old photo, or one from another place, the caption clearly says so.
- An illustration made for a story is not presented as a real photo.
## News, opinion and advertising are separate
- "Opinion": the writer's personal view. A note at the top says that ISMA TIMES does not necessarily agree with it.
- "Press release": information sent by an organisation, not our own reporting.
- "Sponsored": we were paid to publish this. Our journalists did not write it.
## Stories from other publications
When we take information from another publication's story, we write it in our own words, name the publication and link to it. We do not publish anyone's article or photo without permission.
## Conflicts of interest and gifts
- Reporters do not write about a matter in which they, their family or their business have a direct interest. If there is such a connection, they tell the editor.
- We do not accept money, gifts or free travel in return for coverage.
## Artificial intelligence (AI)
Use of AI in the newsroom: [NEEDS INPUT: whether AI is used, and for what work]
Wherever AI is used to help, these rules apply:
- A human being checks everything that is published and is responsible for it.
- Photos, audio or videos made or altered with AI are clearly labelled. They are not presented as evidence of a real event.
## Who is responsible
Editor responsible for this policy: [NEEDS INPUT: name of the responsible editor]
The [fact-check policy](/fact-check-policy/) explains how we check facts. If you have a question, write to us through the [contact page](/contact-us/).
This policy applies from [NEEDS INPUT: date from which the policy applies].`,
  },
  corrections: {
    title: 'Corrections policy',
    description:
      'How to report a mistake in an ISMA TIMES story, how and how quickly we correct it, and whom to complain to.',
    text: `When we make a mistake, we admit it and correct it openly.
This page explains how to report a mistake, what we do about it and when you will get an answer.
## How to report a mistake
Use the form on the [contact page](/contact-us/), or send an email to ismatimes@gmail.com. Please be sure to include:
- The link to the story, or its full headline
- What is wrong
- What is correct, and the source or document for it, if you have one
- Your name and email, so that we can reply
The [privacy policy](/privacy-policy/) says what we do with your information.
## What we count as a mistake
- A wrong name, position, age, place, date or figure
- Reporting someone's words wrongly or incompletely, so that their meaning changes
- A wrong photo, or wrong information with a photo
- A headline that does not match the story
- Leaving out something important, so that readers are misled
Disagreeing with an opinion is a different matter. You can write to us about that too.
## What you will see after a correction
- The correct information is written in the story.
- A note called "Correction" is added below the story. It gives the date and says what was changed.
- Once published, this note can be neither changed nor removed.
- A new "Updated" time appears at the top of the story.
- If the mistake is serious, we also express our regret in the note.
Only a spelling mistake that does not change the meaning may be corrected without a note.
## If you are named in a story and want to reply
If a story mentions you or your organisation and you feel that your side is missing, send us your reply. We check it and add it to the same story. This costs nothing. A long reply may be shortened without changing its meaning. We do not publish abuse, or allegations against a third person without evidence.
## When a story is updated and when it is removed
- New information is added to the same story, and the "Updated" time changes.
- Removing a story is the last resort. We correct it first.
- A story may be removed if it turns out to be fundamentally wrong, if someone's life or identity is in danger, or if a court orders it.
- A reason for the removal must be written down. The newsroom keeps a record of the reason and of the old story.
- A story is not removed just because someone dislikes it or offers money.
## If someone is acquitted after we reported an allegation
If we reported an allegation against someone, or their arrest, and they were later acquitted or the case was closed, send us a copy of the decision. We check it and clearly state this in the old story.
## When you will get an answer
- Notice that we have received your complaint: within 24 hours
- Decision on the complaint: within 15 days
After you send the form, the screen shows "We got your message". A person from the newsroom replies by email. If someone's safety or identity is at stake, write "Urgent" in the subject. We look at those messages first.
## Grievance officer
If you are not satisfied with the answer, or if the matter is serious, write directly to the grievance officer.
- Name: [NEEDS INPUT: name of the grievance officer]
- Email: [NEEDS INPUT: email of the grievance officer]
- Address: [NEEDS INPUT: address of the grievance officer in India]
The other ways that the law gives you, such as going to court, also remain open. Writing to us does not take away any of your rights.
## Read more
- [Editorial policy](/editorial-policy/)
- [Fact-check policy](/fact-check-policy/)
This policy applies from [NEEDS INPUT: date from which the policy applies].`,
  },
  'fact-check-policy': {
    title: 'Fact-check policy',
    description:
      'How ISMA TIMES checks names, figures, statements, photos, videos and social media claims, and how readers can send us a claim to check.',
    text: `Before we publish, we look at whether something is correct and how we know it.
This page explains what we check, how we check it and what we do when something is not certain.
## What we check
- Names, positions, ages, places and dates
- Figures: who gave them, how old they are and what they count
- Statements: who said it, when and where
- Orders, laws and court judgments
- Photos and videos: where and when they are from, and who made them
- Allegations against anyone
## The original source first
We try to take information directly from where it began:
- The original copy of a government order, court judgment, FIR or report
- The person who said it, or who was at the scene
- The responsible official or organisation
Someone else's news story is not treated as proof in itself. If we take information from another publication, we name it and link to it.
## How we check statements
- We take a statement by hearing it, from a recording or in writing.
- When we shorten a statement, we do not change its meaning.
- That someone said something does not mean that it is true. A claim made in a statement is checked separately. If we cannot check it, the story says that it is their claim.
## How we check figures
- We look at which year and which area a figure is for.
- Lakhs, crores and percentages are calculated again.
- If two figures do not match, we give both, with their sources.
## Photos, videos and social media
- A social media post alone is not proof. We find out who posted it first.
- We use an image search to see whether a photo or video is old.
- We compare details such as shop signs, roads, weather and language to confirm the place and time.
- If we suspect that a photo, audio or video was made or altered with AI, we do not publish it as real until we are certain.
- If we use a video that is old or came from outside, we state its date, place and source.
## When something is not certain
- If it is not urgent, we wait. Being right matters more than being first.
- If it must be published, we clearly say what is known and what is not. In developing stories, a section showing what is confirmed and what is not, with the time, can be added for this.
- We do not repeat a rumour just because it is spreading.
## Extra checks for sensitive stories
Stories about crime, courts, communal matters, minors and elections are marked "sensitive" in the newsroom. After that, the story cannot be published until the editor has ticked the first three points and the fourth is complete:
- The story has at least one named source.
- It has a reply from the accused or the party concerned, or says that a reply was requested.
- The identity of victims and minors is protected.
- Another person at editor level has read the story and approved it.
The [editorial policy](/editorial-policy/) gives these rules in full.
## Who does the checking
The reporter who writes the story is responsible first. An editor looks at it before it is published.
Responsible for checking facts: [NEEDS INPUT: name or position of the person who checks facts]
## You can send us a claim
If you want to know whether a message, photo or video is true, write to us through the [contact page](/contact-us/). Please send:
- What the claim is, and its link, if there is one
- When and where you received it
- Why checking it matters for your area
We cannot promise to check every claim. We first look at claims that could harm more people.
## If we make a mistake
Our own checks can be wrong too. The story is then corrected under the [corrections policy](/corrections/), and a note with the date is added.
This policy applies from [NEEDS INPUT: date from which the policy applies].`,
  },
  ownership: {
    title: 'Ownership and funding',
    description:
      'Who owns ISMA TIMES, where the newspaper is registered, who runs it and where its money comes from.',
    text: `Readers have a right to know who owns a newspaper and how it pays its costs.
This page brings together information about the owner, the editors, the registration and the income.
## The newspaper
ISMA TIMES is a weekly newspaper in Hindi and English. It has been registered with the registrar of newspapers in India since 2000. This office used to be called RNI. It is now called the Press Registrar General of India (PRGI).
- Registration number: [NEEDS INPUT: RNI registration number]
- Website: ismatimes.com
## Owner
- Owner: [NEEDS INPUT: full legal name of the owner, and whether it is a person, a company or a trust]
- Registered address: [NEEDS INPUT: address of the registered office]
## Publisher and editorial team
- Mohammad Ismail, Publisher-cum-Editor
- Farhan Siddiqui, Executive Editor
- Mohammad Parvez, Managing Editor
There is more about the team on the page [Our team](/team/).
## Founders
- Late Prof. Puran Chand Gururani
- Late Prof. Subash Chandra
- Mohammad Ismail
The page [About us](/about-us/) tells how the newspaper began and what its purpose is.
## Where the money comes from
The newspaper's sources of income: [NEEDS INPUT: actual sources of income]
The website is built for these kinds of income. Those that are in use can be recognised like this:
- Ads sold directly: an ad from a shop, school or organisation. It is marked "Advertisement".
- Google ads: these come from Google AdSense. Google decides which ad is shown. These are also marked "Advertisement".
- Sponsored stories: we are paid to publish these. "Sponsored" is written at the very top, and one line explains that it is advertising. No other ads are shown on such a page.
- Support from readers: readers who wish to can help through UPI or a payment link.
## How advertising and news are kept apart
- Buying an ad gives nobody the right to have a story published, changed or stopped.
- Support from readers is not a way to influence the news either.
- Sponsored content is not presented as news. It does not appear by itself among the main stories on the homepage.
- If a story concerns an advertiser or the owner, the story states this connection.
The full rules are in the [editorial policy](/editorial-policy/). To advertise, see [this page](/advertise/).
## When this information changes
If the owner, the editors or the sources of income change, this page is changed too. If anything here seems wrong or out of date, tell us through the [contact page](/contact-us/).
This information is correct as of [NEEDS INPUT: date of this information].`,
  },
  'privacy-policy': {
    title: 'Privacy policy',
    description:
      'What information the ISMA TIMES website collects about you, why, who receives it, how long it is kept, and how you can see it or have it deleted.',
    text: `You do not need to give your name or email to read the news.
This page explains what information this website collects, why, how long it is kept and how you can have it deleted.
## When you only read
- We count how often each page is read, whether on a phone or a computer, and what kind of place the reader came from, such as Google, WhatsApp or an AI tool. This is a total for each day and is not deleted automatically. Your name, IP address or any other identity is not saved in it. It tells us what people are reading.
- To prevent too many requests and fraud, a code is made from your IP address and browser information. When you ask for the newsletter, a similar code is also made from your email. This code stays only in the server's temporary memory, is not written to the database, and is counted for between one minute and 24 hours, depending on its purpose. All these codes are erased when the website restarts.
- Your choices stay on your own phone or computer: the text size, dark colours, and that you closed the cookie notice. If you closed the breaking news bar, that is kept too, for as long as the tab is open. This information does not come to us.
## Google Analytics and Google ads
We use Google Analytics to count readers. Google AdSense may be used for ads. For these, your browser connects directly to Google, and Google may see your IP address and the page you have open.
- Third-party vendors, including Google, use cookies to show you ads based on your earlier visits to this website or other websites.
- Advertising cookies allow Google and its partners to show ads based on your visits to this website and other places on the internet.
- You can turn off personalised ads in [Google's ad settings](https://www.google.com/settings/ads). For other companies, see [aboutads.info](https://www.aboutads.info/choices/).
- Information in Google Analytics is kept for: [NEEDS INPUT: period chosen in Google Analytics]
- [Google's page](https://policies.google.com/technologies/partner-sites) says what Google does with this information.
Google Tag Manager is off at present. If it is to be turned on, this page will be changed first. You can block or delete cookies in your browser settings. The news will still open.
## Videos and other websites
Nothing is loaded from YouTube until you play a video. When you play one, YouTube learns of your visit. The WhatsApp, Facebook and X buttons are ordinary links. Once you press them, the rules of those companies apply.
## Newsletter
- We keep your email, your language, and the times when you gave consent, confirmed and unsubscribed.
- The newsletter starts only when you confirm through the link in our email. If you do not confirm, your email is deleted after 7 days.
- Every newsletter has a link to stop it. This is how you withdraw your consent.
- After you unsubscribe, your email stays in our list, marked as unsubscribed. Write to us to have it deleted completely.
## Contact form and email
- Through the form we collect your name, email, subject and message, so that we can reply and look into complaints.
- The message is kept in our newsroom, where editors and admins can read it. A copy may also go to our email ismatimes@gmail.com, which is a Google service.
- Messages are not deleted automatically. We keep them for: [NEEDS INPUT: period for keeping messages]
- Please do not send private information such as bank, Aadhaar, password or medical details in the form.
Payments to support us are made in your UPI app or on the payment company's page. Your bank details do not come to this website.
## Information about newsroom staff
For people who log in to the newsroom, we keep their name, email, role and a record of the changes they made, so that it is known who changed what in which story. This record is not deleted. Passwords are not saved in readable form. The cookies needed for login are set only in the newsroom.
## Who receives the information
We do not sell your information. These companies help us to run the website:
- Hostinger: the server on which the website and the database run
- Cloudflare: for security and speed between the reader and the server, and for storing photos and backups. It therefore sees your IP address.
- The company that sends our emails: [NEEDS INPUT: name of the email service]
- Google: counting readers, ads and our email
Some of these companies may have computers outside India. We may also have to give information when we receive a valid order from a court or under the law.
## Backups
A copy of the database is made every night, so that the website can be restored after a failure. It is kept for about 14 days on the server and about 60 days in another place. It can therefore take about two months for deleted information to disappear from old backups.
## Your rights
You can ask us for the following:
- What information we have about you, and a copy of it
- Correcting wrong information. We do not change a message, but we can delete the old one and take the correct one again.
- Deleting your information, unless the law requires us to keep it
- Withdrawing your consent
Write to us through the [contact page](/contact-us/) and mention the same email that you gave us. We will reply within 30 days. For a correction in a published story, see the [corrections policy](/corrections/).
## Children
This website is made for adults. We do not ask for age, so we cannot know whether a reader is a child. People under 18 should fill in the form or join the newsletter only with the permission of a parent or guardian. If we have received a child's information without permission, please tell us. We will delete it.
## Security
The website runs over a secure connection (https). The newsroom requires a login, and each person sees only what they need for their work. Even so, no website is one hundred percent secure. If an incident harms your information, we will inform you as the law requires.
## Whom to contact
Responsible for readers' information: [NEEDS INPUT: name and email of the responsible person]
## Changes to this policy
When the way the website works changes, this page is changed too. A major change will be mentioned at the top of this page.
This policy applies from [NEEDS INPUT: date from which the policy applies].`,
  },
  terms: {
    title: 'Terms and conditions',
    description:
      'Rules for using the ISMA TIMES website: sharing stories, copyright, material you send us, advertising, responsibility and the law.',
    text: `Reading this website and sharing its links is free.
This page explains what you may and may not do with our content, and who is responsible for what.
## Who these terms are for
These terms are for everyone who uses ismatimes.com. If you do not agree with them, please do not use the website. The rules for your personal information are in the [privacy policy](/privacy-policy/).
## What you may do
- Read stories and print them for yourself
- Share the link to a story on WhatsApp, Facebook or anywhere else
- Quote a few lines of a story, if you also give the name ISMA TIMES and the link to the story
- Use as much as the law allows for study, research or review
## What needs permission
The stories, photos, videos, name and logo on this website belong to ISMA TIMES or to their original owners. Get written permission before you do any of the following:
- Publish a whole story, or a large part of it, somewhere else
- Use a photo or video
- Sell our content, or make another product from it
To ask for permission, write to us through the [contact page](/contact-us/). Some photos belong to others. Only their owners can give permission for them.
If you believe that we have published your content without permission, send us the link to the story and proof that you are the owner. We will check, and then remove it or add your name.
## What you send us
If you send us a news tip, an article, a photo or a video, please keep these points in mind:
- It must be your own, or you must have permission to send it.
- The information you give must be true to the best of your knowledge.
- An article or photo that you send remains yours. By sending it, you allow us to publish it with your name in the newspaper, on the website and on social media.
- We may shorten it or improve the language. Not everything that is sent will be published.
- If you want your name to be kept private, say so clearly in advance.
## Advertising and sponsored content
Ads are marked "Advertisement", and content that we were paid to publish is marked "Sponsored". The claims made in them are those of the advertiser. Check for yourself before you buy goods or services. The page on [ownership and funding](/ownership/) explains how advertising and news are kept apart.
## Links to other websites
Our stories contain links to other websites. Their content and rules are their own. A link does not mean that we agree with everything they say.
## Correct information and our responsibility
We do our best to give correct and current information. Even so, there can be mistakes, or things may change after a story is published.
- If you see a mistake, tell us. We correct it under the [corrections policy](/corrections/).
- Do not make a major medical, legal or money decision only on the basis of a news story. Ask an expert.
- Views expressed under "Opinion" are the writer's own.
- The website may sometimes stop or be slow. We cannot promise that it will always be available.
- As far as the law allows, we are not responsible for loss from using the website that we could not have foreseen or prevented. This line does not reduce any responsibility that the law places on us.
## What is not allowed
- Trying to break into, block or damage the website or the newsroom
- Copying stories or photos in large numbers by machine. Search engines, and machines that our robots.txt file allows, are excepted.
- Writing to us in someone else's name, or meeting anyone while posing as an ISMA TIMES reporter
- Sending abuse, threats, false information or advertising through the form
If anyone asks for money in the name of ISMA TIMES, or if you have a doubt, ask us first.
## Changes to these terms
These terms may be changed when necessary. The new version will appear on this page with its date and will apply from that date.
## Law and courts
The law of India applies to these terms. If there is a dispute, please talk to us first. If it cannot be settled, the matter will go to the courts in Delhi.
## Contact
If you have a question, write to us through the [contact page](/contact-us/) or send an email to ismatimes@gmail.com. The [editorial policy](/editorial-policy/) explains how we choose stories.
These terms apply from [NEEDS INPUT: date from which the terms apply].`,
  },
}
