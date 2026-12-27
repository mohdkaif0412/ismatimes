const DAY = 86_400_000

/** "2 घंटे पहले" for the first 24 hours, then null: the caller shows the date. */
export function ago(value: string, language: 'hi' | 'en', now = Date.now()): string | null {
  const age = now - new Date(value).getTime()
  if (age >= DAY || age < -60_000) return null
  const minutes = Math.floor(age / 60_000)
  const hours = Math.floor(minutes / 60)
  if (minutes < 1) return language === 'hi' ? 'अभी-अभी' : 'Just now'
  if (language === 'hi') return hours ? `${hours} घंटे पहले` : `${minutes} मिनट पहले`
  return hours ? `${hours} hr ago` : `${minutes} min ago`
}
