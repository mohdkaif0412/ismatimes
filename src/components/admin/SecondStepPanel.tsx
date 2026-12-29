'use client'

import { useAuth, useDocumentInfo, useTranslation } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { adminLanguage, say } from '../../admin/words'
import { BackupCodes, ScanCode } from './BackupCodes'

type State = { on: boolean; left: number; needed: boolean }

/** On the page of an account: the owner manages the second step, an admin can only remove it. */
export function SecondStepPanel() {
  const { id } = useDocumentInfo()
  const { user } = useAuth()
  const { i18n } = useTranslation()
  const language = adminLanguage(i18n.language)
  const t = (text: string) => say(text, language)
  const [state, setState] = useState<State | null>(null)
  const [scan, setScan] = useState<{ qr: string; secret: string } | null>(null)
  const [codes, setCodes] = useState<string[] | null>(null)
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState('')
  const isOwn = String(user?.id) === String(id)

  const call = async (path: string, method = 'POST') => {
    setMessage('')
    const response = await fetch(`/api/second-step${path}`, {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'Accept-Language': language },
      ...(method === 'POST' && { body: JSON.stringify({ code }) }),
    })
    const answer = await response.json()
    setCode('')
    if (response.ok) return answer
    setMessage(answer.errors?.[0]?.message ?? t('कुछ गड़बड़ हुई।'))
    return null
  }
  const load = () => call('', 'GET').then((answer) => answer && setState(answer))
  useEffect(() => {
    if (isOwn) void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwn])

  if (!id || (isOwn && !state)) return null
  if (codes) {
    return (
      <BackupCodes
        codes={codes}
        language={language}
        onDone={() => {
          setCodes(null)
          setScan(null)
          void load()
        }}
      />
    )
  }
  const input = (
    <label>
      {t('ऐप के 6 अंक, या एक बैकअप कोड')}
      <input
        id="second-step-code"
        value={code}
        autoComplete="one-time-code"
        onChange={(event) => setCode(event.target.value)}
      />
    </label>
  )
  const button = (text: string, press: () => Promise<void>) => (
    <button
      type="button"
      className="it-quiet-button"
      disabled={Boolean(busy)}
      aria-busy={busy === text}
      onClick={() => {
        setBusy(text)
        void press()
          .catch(() => setMessage(t('कुछ गड़बड़ हुई।')))
          .finally(() => setBusy(''))
      }}
    >
      {t(busy === text ? 'कृपया रुकें…' : text)}
    </button>
  )
  return (
    <section className="it-second-step">
      <h3>{t('दो कदम वाला लॉगिन')}</h3>
      {!isOwn && (
        <>
          <p>
            {t(
              'फ़ोन और बैकअप कोड दोनों खो गए हों, तभी हटाएँ। पहले पक्का करें कि यह वही व्यक्ति है। अगले लॉगिन पर नया सेटअप होगा।',
            )}
          </p>
          {button('दूसरा कदम हटाएँ', async () => {
            if (!window.confirm(t('इस व्यक्ति का दूसरा कदम हटाएँ?'))) return
            if (await call(`/reset/${id}`)) setMessage(t('हट गया। वे अगले लॉगिन पर नया सेटअप करेंगे।'))
          })}
        </>
      )}
      {isOwn && state?.on && (
        <>
          <p>
            {t('चालू है। बचे हुए बैकअप कोड:')} {state.left}
          </p>
          {input}
          {button('नए बैकअप कोड बनाएँ', async () => {
            const answer = await call('/codes')
            if (answer) setCodes(answer.codes)
          })}
          {!state.needed &&
            button('दूसरा कदम बंद करें', async () => {
              if (await call('/off')) void load()
            })}
        </>
      )}
      {isOwn && !state?.on && !scan && (
        <>
          <p>{t('बंद है। चालू करने पर पासवर्ड के साथ फ़ोन के ऐप का कोड भी लगेगा।')}</p>
          {button('चालू करें', async () => setScan(await call('/begin')))}
        </>
      )}
      {isOwn && !state?.on && scan && (
        <>
          <ScanCode {...scan} language={language} />
          {input}
          {button('आगे बढ़ें', async () => {
            const answer = await call('/confirm')
            if (answer) setCodes(answer.codes)
          })}
        </>
      )}
      <p role="alert" className="it-problem">
        {message}
      </p>
    </section>
  )
}
