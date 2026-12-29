'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import { say } from '../../admin/words'
import { BackupCodes, ScanCode } from './BackupCodes'

type Language = Parameters<typeof say>[1]
type Step = 'password' | 'code' | 'setup'
type Answer = {
  message?: string
  user?: { backupCodes?: string[] }
  errors?: {
    message: string
    data?: { step?: Step; qr?: string; secret?: string; errors?: { message: string }[] }
  }[]
}

/** Email and password first, then the code. With a token it sets a new password instead. */
export function TwoStepForm({
  next,
  token,
  language,
}: {
  next: string
  token?: string
  language: Language
}) {
  const [step, setStep] = useState<Step>('password')
  const [scan, setScan] = useState<{ qr: string; secret: string } | null>(null)
  const [codes, setCodes] = useState<string[] | null>(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const code = useRef<HTMLInputElement>(null)
  const isReset = token !== undefined
  const t = (text: string) => say(text, language)
  // A full load, so that the panel starts fresh with the new login.
  const enter = () => window.location.assign(next)

  useEffect(() => {
    if (step !== 'password') code.current?.focus()
  }, [step])

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    if (isReset && form.password !== form.again) {
      setProblem(t('दोनों पासवर्ड एक जैसे नहीं हैं।'))
      return
    }
    setBusy(true)
    setProblem('')
    try {
      const response = await fetch(`/api/users/${isReset ? 'reset-password' : 'login'}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'Accept-Language': language },
        body: JSON.stringify({
          ...(isReset ? { token } : { email: form.email }),
          password: form.password,
          ...(form.code && { code: form.code }),
        }),
      })
      const answer = (await response.json()) as Answer
      if (response.ok) {
        if (answer.user?.backupCodes) setCodes(answer.user.backupCodes)
        else enter()
        return
      }
      const [error] = answer.errors ?? []
      const data = error?.data
      if (data?.step) {
        if (data.qr && data.secret) setScan({ qr: data.qr, secret: data.secret })
        // The first answer only opens the next step. After that it is a real problem.
        if (step !== 'password') setProblem(error.message)
        setStep(data.step)
        if (code.current) code.current.value = ''
      } else setProblem(data?.errors?.[0]?.message ?? error?.message ?? t('कुछ गड़बड़ हुई।'))
    } catch {
      setProblem(t('सर्वर से जवाब नहीं आया। फिर कोशिश करें।'))
    } finally {
      setBusy(false)
    }
  }

  if (codes) return <BackupCodes codes={codes} language={language} onDone={enter} />
  const first = step === 'password'
  return (
    <form method="post" onSubmit={send} className="it-login-form">
      {isReset && <h1>{t('नया पासवर्ड')}</h1>}
      {first && !isReset && <h1 className="it-hidden">{t('लॉगिन करें')}</h1>}
      {/* Kept in the page while the code is asked, so both are sent together. */}
      <div hidden={!first}>
        {!isReset && (
          <label>
            {t('ईमेल')}
            <input id="field-email" name="email" type="email" autoComplete="username" required />
          </label>
        )}
        {/* The label stands beside the field: the eye button in the field is not part of its name. */}
        <div className="it-password">
          <label htmlFor="field-password">{isReset ? t('नया पासवर्ड') : t('पासवर्ड')}</label>
          <input
            id="field-password"
            name="password"
            type="password"
            autoComplete={isReset ? 'new-password' : 'current-password'}
            required
          />
        </div>
        {isReset && (
          <div className="it-password">
            <label htmlFor="field-confirm-password">{t('नया पासवर्ड दोबारा')}</label>
            <input
              id="field-confirm-password"
              name="again"
              type="password"
              autoComplete="new-password"
              required
            />
          </div>
        )}
      </div>
      {!first && <h1>{t(step === 'setup' ? 'दो कदम वाला लॉगिन चालू करें' : 'दूसरा कदम')}</h1>}
      {step === 'setup' && scan && <ScanCode {...scan} language={language} />}
      {!first && (
        <label>
          {t(step === 'setup' ? 'ऐप में दिख रहे 6 अंक' : 'ऐप के 6 अंक, या एक बैकअप कोड')}
          <input
            ref={code}
            id="field-code"
            name="code"
            type="text"
            inputMode={step === 'setup' ? 'numeric' : 'text'}
            autoComplete="one-time-code"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
        </label>
      )}
      <p role="alert" className="it-problem">
        {problem}
      </p>
      <button type="submit" disabled={busy} aria-busy={busy} className="it-main-button">
        {t(busy ? 'कृपया रुकें…' : first ? (isReset ? 'पासवर्ड बदलें' : 'लॉगिन करें') : 'आगे बढ़ें')}
      </button>
      {first && !isReset && (
        <Link className="it-link" href="/admin/forgot" prefetch={false}>
          {t('पासवर्ड भूल गए?')}
        </Link>
      )}
      {step === 'code' && (
        <p>{t('फ़ोन खो गया और बैकअप कोड भी नहीं है? किसी दूसरे एडमिन से कहें कि वे आपका दूसरा कदम हटा दें।')}</p>
      )}
    </form>
  )
}
