'use client'

import { useTranslation } from '@payloadcms/ui'
import { useEffect } from 'react'

import { adminLanguage, say } from '../../admin/words'

/**
 * An eye button in every password field of the panel. Payload's own forms have no place for it, so
 * it is added here to each field that appears, also to fields that Payload brings later.
 */
export function PasswordEyes({ children }: { children: React.ReactNode }) {
  const { i18n } = useTranslation()
  const language = adminLanguage(i18n.language)

  useEffect(() => {
    const eyes = new Map<HTMLInputElement, HTMLButtonElement>()
    const show = (input: HTMLInputElement, isShown: boolean) => {
      const button = eyes.get(input)!
      const label = say(isShown ? 'पासवर्ड छिपाएँ' : 'पासवर्ड दिखाएँ', language)
      input.type = isShown ? 'text' : 'password'
      button.className = `it-eye${isShown ? ' it-eye--open' : ''}`
      button.title = label
      button.setAttribute('aria-label', label)
    }
    const isOpen = (button: HTMLElement) => button.classList.contains('it-eye--open')
    const add = () => {
      // Payload's forms set a field back to hidden with every letter. What was chosen here counts.
      for (const [input, button] of eyes) {
        const type = isOpen(button) ? 'text' : 'password'
        if (input.type !== type) input.type = type
      }
      for (const input of eyes.keys()) if (!input.isConnected) eyes.delete(input)
      for (const input of document.querySelectorAll<HTMLInputElement>('input[type="password"]')) {
        if (eyes.has(input)) continue
        const button = document.createElement('button')
        button.type = 'button'
        // The cursor stays in the field, and the keyboard of a phone stays open.
        button.addEventListener('pointerdown', (event) => event.preventDefault())
        button.addEventListener('mousedown', (event) => event.preventDefault())
        button.addEventListener('click', () => show(input, !isOpen(button)))
        eyes.set(input, button)
        show(input, false)
        input.after(button)
      }
    }
    // Hidden again when the form is sent, so that no browser remembers it as normal text.
    const hide = (event: Event) => {
      for (const input of eyes.keys()) if (input.form === event.target) show(input, false)
    }
    add()
    const watcher = new MutationObserver(add)
    watcher.observe(document.body, {
      childList: true,
      subtree: true,
      attributeFilter: ['type'],
    })
    document.addEventListener('submit', hide, true)
    return () => {
      watcher.disconnect()
      document.removeEventListener('submit', hide, true)
      for (const [input, button] of eyes) {
        input.type = 'password'
        button.remove()
      }
    }
  }, [language])

  return children
}
