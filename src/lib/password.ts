export const MIN_PASSWORD_LENGTH = 12

/** Returns a message if the password is too weak, otherwise null. */
export function passwordProblem(password: unknown, email?: unknown): string | null {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return `पासवर्ड कम से कम ${MIN_PASSWORD_LENGTH} अक्षरों का होना चाहिए। (Password needs at least ${MIN_PASSWORD_LENGTH} characters.)`
  }
  if (new Set(password).size < 5) {
    return 'पासवर्ड बहुत आसान है। (Password is too simple.)'
  }
  const name = typeof email === 'string' ? email.split('@')[0].toLowerCase() : ''
  if (name.length >= 4 && password.toLowerCase().includes(name)) {
    return 'पासवर्ड में अपना ईमेल नाम न लिखें। (Password must not contain your email name.)'
  }
  return null
}
