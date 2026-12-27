import { TRAP } from '@/lib/server/form'
import { canSendMail } from '@/lib/server/mail'
import { TEXT, type Language } from '@/site/text'
import { buttonStyle } from './Notice'

const input =
  'border-soft bg-page font-sans font-normal mt-1 block w-full border px-3 py-2.5 text-[1rem] leading-6 min-h-11'

/** Hidden from people and from screen readers. Only spam programs fill it in. */
const Trap = () => (
  <div className="absolute -left-[9999px]" aria-hidden="true">
    <label>
      Website
      <input type="text" name={TRAP} tabIndex={-1} autoComplete="off" />
    </label>
  </div>
)

export function ContactForm({ language, subject }: { language: Language; subject?: string }) {
  const t = TEXT[language].forms
  return (
    <form method="post" action="/api/contact" className="relative space-y-5">
      <Trap />
      <div className="grid gap-5 md:grid-cols-2">
        <label className="text-ui strong block">
          {t.name}
          <input name="name" required maxLength={100} autoComplete="name" className={input} />
        </label>
        <label className="text-ui strong block">
          {t.email}
          <input
            type="email"
            name="email"
            required
            maxLength={200}
            autoComplete="email"
            className={input}
          />
        </label>
      </div>
      <label className="text-ui strong block">
        {t.subject}
        <input name="subject" required maxLength={150} defaultValue={subject} className={input} />
      </label>
      <label className="text-ui strong block">
        {t.message}
        <textarea
          name="message"
          required
          minLength={10}
          maxLength={5000}
          rows={7}
          className={input}
        />
      </label>
      <button type="submit" className={buttonStyle}>
        {t.send}
      </button>
      <p className="text-small text-soft">{t.messageNote}</p>
    </form>
  )
}

/** Hidden on the live site until an email service is set up, because it could not work. */
export function NewsletterBox({
  language,
  className = '',
}: {
  language: Language
  className?: string
}) {
  if (!canSendMail) return null
  const t = TEXT[language].forms
  return (
    <section className={`border-accent bg-paper border-t-4 p-5 print:hidden ${className}`}>
      <h2 className="text-h3">{t.newsletter}</h2>
      <p className="text-ui mt-1">{t.newsletterText}</p>
      <form method="post" action="/api/newsletter/join" className="relative mt-3">
        <Trap />
        <input type="hidden" name="language" value={language} />
        <label className="text-ui strong block">
          {t.email}
          <input
            type="email"
            name="email"
            required
            maxLength={200}
            autoComplete="email"
            className={input}
          />
        </label>
        <button type="submit" className={`${buttonStyle} mt-3`}>
          {t.join}
        </button>
        <p className="text-small text-soft mt-3">{t.newsletterNote}</p>
      </form>
    </section>
  )
}

export function SearchForm({
  text = '',
  section = '',
  period = '',
  sections,
  big = false,
}: {
  text?: string
  section?: string
  period?: string
  sections?: { slug: string; name: string }[]
  big?: boolean
}) {
  const t = TEXT.hi.forms
  return (
    <form action="/search/" role="search" className="space-y-4">
      <div className="flex items-end gap-2">
        <label className="text-ui strong block grow">
          {t.searchLabel}
          <input
            type="search"
            name="q"
            defaultValue={text}
            maxLength={100}
            required
            autoFocus={big && !text}
            className={input}
          />
        </label>
        <button type="submit" className={buttonStyle}>
          {TEXT.hi.search}
        </button>
      </div>
      {sections && (
        <div className="flex flex-wrap gap-4">
          <label className="text-ui strong block">
            {t.section}
            <select name="section" defaultValue={section} className={input}>
              <option value="">{t.everySection}</option>
              {sections.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-ui strong block">
            {t.period}
            <select name="period" defaultValue={period} className={input}>
              <option value="">{t.anyTime}</option>
              {Object.entries(t.periods).map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </form>
  )
}
