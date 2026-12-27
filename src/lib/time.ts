const IST = 'Asia/Kolkata'
const IST_OFFSET = 5.5 * 60 * 60 * 1000

/** Midnight in India for the day that contains this moment. */
export function startOfDayInIndia(now = new Date()): Date {
  const india = new Date(now.getTime() + IST_OFFSET)
  india.setUTCHours(0, 0, 0, 0)
  return new Date(india.getTime() - IST_OFFSET)
}

const shortFormat = new Intl.DateTimeFormat('hi-IN', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: IST,
})

export const shortTime = (value: string | null | undefined) =>
  value ? shortFormat.format(new Date(value)) : ''
