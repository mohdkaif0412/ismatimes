import type { ReactNode } from 'react'

import { TRAP } from '@/lib/server/form'
import { canSendMail } from '@/lib/server/mail'
import { TEXT, type Language } from '@/site/text'
import { SearchIcon } from './icons'
import { buttonStyle } from './Notice'

const input =
  'border-line bg-card text-ink rounded-card calm mt-1.5 block w-full border px-3.5 py-2.5 font-sans text-[1rem] font-normal leading-6 min-h-12 hover:border-soft focus:border-accent user-invalid:border-live'

/** Hidden from people and from screen readers. Only spam programs fill it in. */
const Trap = () => (
  <div className="absolute -left-[9999px]" aria-hidden="true">
    <label>
      Website
      <input type="text" name={TRAP} tabIndex={-1} autoComplete="off" />
    </label>
  </div>
)

/** A field with its name and, once the reader has left it wrong, a line that says how to fix it. */
function Field({ label, fix, children }: { label: string; fix: string; children: ReactNode }) {
  return (
    <div className="group">
      <label className="text-ui strong block">
        {label}
        {children}
      </label>
      <p className="text-live-text text-small mt-1 hidden group-has-[:user-invalid]:block">{fix}</p>
    </div>
  )
}

export function ContactForm({ language, subject }: { language: Language; subject?: string }) {
  const t = TEXT[language].forms
  return (
    <form
      method="post"
      action="/api/contact"
      className="border-line bg-card rounded-card relative space-y-5 border p-5 md:p-7"
    >
      <Trap />
      <div className="grid gap-5 md:grid-cols-2">
        <Field label={t.name} fix={t.fix.name}>
          <input name="name" required maxLength={100} autoComplete="name" className={input} />
        </Field>
        <Field label={t.email} fix={t.fix.email}>
          <input
            type="email"
            name="email"
            required
            maxLength={200}
            autoComplete="email"
            className={input}
          />
        </Field>
      </div>
      <Field label={t.subject} fix={t.fix.subject}>
        <input name="subject" required maxLength={150} defaultValue={subject} className={input} />
      </Field>
      <Field label={t.message} fix={t.fix.message}>
        <textarea
          name="message"
          required
          minLength={10}
          maxLength={5000}
          rows={6}
          className={input}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="submit" className={buttonStyle}>
          {t.send}
        </button>
        <p className="text-small text-soft">{t.messageNote}</p>
      </div>
    </form>
  )
}

/** One line: the email address with the button inside. */
export function JoinForm({ language }: { language: Language }) {
  const t = TEXT[language].forms
  return (
    <form method="post" action="/api/newsletter/join" className="relative">
      <Trap />
      <input type="hidden" name="language" value={language} />
      <Field label={t.email} fix={t.fix.email}>
        <span className="relative mt-1.5 flex flex-wrap gap-2 md:block">
          <input
            type="email"
            name="email"
            required
            maxLength={200}
            autoComplete="email"
            className={`${input} mt-0! md:pr-44`}
          />
          <button
            type="submit"
            className={`${buttonStyle} max-md:w-full md:absolute md:inset-y-0.5 md:right-0.5`}
          >
            {t.join}
          </button>
        </span>
      </Field>
      <p className="text-small text-soft mt-2">{t.newsletterNote}</p>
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
    <section className={`brand-band rounded-card p-5 print:hidden ${className}`}>
      <h2 className="text-h3">{t.newsletter}</h2>
      <p className="text-ui text-soft mt-1">{t.newsletterText}</p>
      <form method="post" action="/api/newsletter/join" className="relative mt-4">
        <Trap />
        <input type="hidden" name="language" value={language} />
        <Field label={t.email} fix={t.fix.email}>
          <input
            type="email"
            name="email"
            required
            maxLength={200}
            autoComplete="email"
            className={input}
          />
        </Field>
        <button type="submit" className={`${buttonStyle} mt-3 w-full`}>
          {t.join}
        </button>
        <p className="text-small text-soft mt-3">{t.newsletterNote}</p>
      </form>
    </section>
  )
}

type Choice = { value: string; name: string }

/** Round buttons of which one is chosen. Choosing one searches again at once: see SiteScripts. */
function Choices({
  name,
  label,
  value,
  options,
}: {
  name: string
  label: string
  value: string
  options: Choice[]
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{label}</legend>
      <div className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:px-0">
        {options.map((option) => (
          <label
            key={option.value}
            className="border-line bg-card text-ui calm hover:border-accent has-checked:bg-button has-checked:border-button has-checked:text-on-button has-focus-visible:outline-accent relative flex min-h-11 shrink-0 cursor-pointer items-center rounded-full border px-4 hang has-focus-visible:outline-3 has-focus-visible:outline-offset-1"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              defaultChecked={option.value === value}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
            {option.name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function SearchForm({
  text = '',
  section = '',
  period = '',
  sort = '',
  sections,
  language = 'hi',
}: {
  text?: string
  section?: string
  period?: string
  sort?: string
  /** With sections the form also has its filters: this is the search page itself. */
  sections?: { slug: string; name: string }[]
  language?: Language
}) {
  const words = TEXT[language]
  const t = words.forms
  return (
    <form
      action="/search/"
      role="search"
      className="space-y-3"
      {...(sections && { 'data-auto': '' })}
    >
      <label className="relative block">
        <span className="sr-only">{t.searchLabel}</span>
        <SearchIcon className="text-soft pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2" />
        <input
          type="search"
          name="q"
          defaultValue={text}
          maxLength={100}
          required
          placeholder={t.searchHint}
          className="border-line bg-card text-ink calm placeholder:text-soft hover:border-soft focus:border-accent block h-14 w-full rounded-full border pr-28 pl-12 text-[1rem]"
        />
        <button
          type="submit"
          className={`${buttonStyle} absolute inset-y-1.5 right-1.5 rounded-full! px-5`}
        >
          {words.search}
        </button>
      </label>
      {sections && (
        <>
          <Choices
            name="section"
            label={t.section}
            value={section}
            options={[
              { value: '', name: t.everySection },
              ...sections.map(({ slug, name }) => ({ value: slug, name })),
            ]}
          />
          <Choices
            name="period"
            label={t.period}
            value={period}
            options={[
              { value: '', name: t.anyTime },
              ...Object.entries(t.periods).map(([value, name]) => ({ value, name })),
            ]}
          />
          {text && (
            <Choices
              name="sort"
              label={words.sortBy}
              value={sort}
              options={[
                { value: '', name: words.sortBest },
                { value: 'new', name: words.sortNew },
              ]}
            />
          )}
        </>
      )}
    </form>
  )
}
