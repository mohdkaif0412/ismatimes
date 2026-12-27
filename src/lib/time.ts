import { ago } from './ago'

const IST = 'Asia/Kolkata'
const IST_OFFSET = 5.5 * 60 * 60 * 1000

/** Midnight in India for the day that contains this moment. */
export function startOfDayInIndia(now = new Date()): Date {
  const india = new Date(now.getTime() + IST_OFFSET)
  india.setUTCHours(0, 0, 0, 0)
  return new Date(india.getTime() - IST_OFFSET)
}

const shortFormat = (locale: string) =>
  new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: IST,
  })
const shortFormats = { hi: shortFormat('hi-IN'), en: shortFormat('en-IN') }

export const shortTime = (value: string | null | undefined, language: 'hi' | 'en') =>
  value ? shortFormats[language].format(new Date(value)) : ''

const parts = new Intl.DateTimeFormat('en-GB', {
  hour: 'numeric',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: IST,
})
const longDate = {
  hi: new Intl.DateTimeFormat('hi-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: IST,
  }),
  en: new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: IST,
  }),
}
const dayMonth = {
  hi: new Intl.DateTimeFormat('hi-IN', { day: 'numeric', month: 'long', timeZone: IST }),
  en: new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', timeZone: IST }),
}
const dayMonthYear = {
  hi: new Intl.DateTimeFormat('hi-IN', { dateStyle: 'long', timeZone: IST }),
  en: new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: IST }),
}

/** रविवार, 27 दिसंबर 2026 */
export const fullDate = (date: Date, language: 'hi' | 'en') => longDate[language].format(date)

/** "दोपहर 2:15" or "2:15 pm" */
export function clock(value: string, language: 'hi' | 'en'): string {
  const [hourText, minute] = parts.format(new Date(value)).split(':')
  const hour = Number(hourText)
  const twelve = `${hour % 12 || 12}:${minute}`
  if (language === 'en') return `${twelve} ${hour < 12 ? 'am' : 'pm'}`
  const part =
    hour < 4 ? 'रात' : hour < 12 ? 'सुबह' : hour < 16 ? 'दोपहर' : hour < 20 ? 'शाम' : 'रात'
  return `${part} ${twelve}`
}

/** 26 दिसंबर 2026, शाम 6:05 */
export const fullTime = (value: string, language: 'hi' | 'en') =>
  `${dayMonthYear[language].format(new Date(value))}, ${clock(value, language)}`

/** Today: only the time. This year: day and month. Older: the year too. */
export function storyTime(value: string, language: 'hi' | 'en', now = new Date()): string {
  if (startOfDayInIndia(new Date(value)).getTime() === startOfDayInIndia(now).getTime()) {
    return clock(value, language)
  }
  return storyDate(value, language, now)
}

/** On cards: how long ago for one day, then the date. */
export const cardTime = (value: string, language: 'hi' | 'en', now = new Date()) =>
  ago(value, language, now.getTime()) ?? storyDate(value, language, now)

/** 26 दिसंबर, with the year when it is not this one. */
function storyDate(value: string, language: 'hi' | 'en', now: Date): string {
  const year = (date: Date) => new Date(date.getTime() + IST_OFFSET).getUTCFullYear()
  const format = year(new Date(value)) === year(now) ? dayMonth : dayMonthYear
  return format[language].format(new Date(value))
}
