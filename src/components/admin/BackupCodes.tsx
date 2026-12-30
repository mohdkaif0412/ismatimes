'use client'

import { useId, useState } from 'react'

import { say } from '../../admin/words'

type Language = Parameters<typeof say>[1]

/** Shown once. After that only their hashes exist. */
export function BackupCodes({
  codes,
  language,
  onDone,
}: {
  codes: string[]
  language: Language
  onDone: () => void
}) {
  const [kept, setKept] = useState(false)
  const hint = useId()
  const text = `ISMA TIMES\n${codes.join('\n')}\n`
  return (
    <div className="it-two-step">
      <h2>{say('इन कोड को अभी सहेज लें', language)}</h2>
      <p>
        {say(
          'फ़ोन खो जाए तो इनमें से एक कोड लिखकर लॉगिन करें। हर कोड एक बार चलता है। ये दोबारा नहीं दिखेंगे।',
          language,
        )}
      </p>
      <ul className="it-codes">
        {codes.map((code) => (
          <li key={code}>
            <code>{code}</code>
          </li>
        ))}
      </ul>
      <a
        className="it-link"
        download="isma-times-backup-codes.txt"
        href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`}
      >
        {say('फ़ाइल में सहेजें', language)}
      </a>
      <label className="it-check">
        <input type="checkbox" checked={kept} onChange={() => setKept(!kept)} />
        {say('मैंने कोड सहेज लिए हैं', language)}
      </label>
      <button
        type="button"
        className="it-main-button"
        disabled={!kept}
        aria-describedby={kept ? undefined : hint}
        onClick={onDone}
      >
        {say('आगे बढ़ें', language)}
      </button>
      {!kept && (
        <p id={hint} className="it-why">
          {say('पहले ऊपर के बॉक्स में निशान लगाएँ।', language)}
        </p>
      )}
    </div>
  )
}

/** The square picture for the app, and the same secret as letters. */
export function ScanCode({
  qr,
  secret,
  language,
}: {
  qr: string
  secret: string
  language: Language
}) {
  return (
    <div className="it-two-step">
      <p>
        {say(
          'फ़ोन पर कोई ऑथेंटिकेटर ऐप खोलें (जैसे Google Authenticator) और यह चित्र स्कैन करें। फिर ऐप में दिख रहे 6 अंक लिखें।',
          language,
        )}
      </p>
      <div className="it-scan">
        {/* Drawn on our own server, so the secret goes nowhere else. */}
        <div
          className="it-qr"
          role="img"
          aria-label={say('ऐप के लिए QR कोड', language)}
          dangerouslySetInnerHTML={{ __html: qr }}
        />
        <p>
          {say('स्कैन नहीं हो रहा? ऐप में यह लिखें:', language)} <code>{secret}</code>
        </p>
      </div>
    </div>
  )
}
