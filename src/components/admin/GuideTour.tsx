'use client'

import { toast, useAuth, useNav, usePreferences, useTranslation } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { createContext, use, useCallback, useEffect, useRef, useState } from 'react'

import {
  cardPosition,
  findPlace,
  GUIDE_KEY,
  guidesFor,
  inLanguage,
  type Guide,
  type GuideProgress,
  type Place,
  type Step,
} from '../../admin/guides'
import { NEW_STORY } from '../../admin/links'
import { adminLanguage, say } from '../../admin/words'

type Guides = { start: (id: string) => void; save: (change: GuideProgress) => Promise<void> }
const Context = createContext<Guides>({ start: () => {}, save: async () => {} })
export const useGuides = () => use(Context)

/** Stands around the whole panel, so that a guide goes on while its pages change. */
export function GuideProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const { getPreference, setPreference } = usePreferences()
  const router = useRouter()
  const { i18n } = useTranslation()
  const [guide, setGuide] = useState<Guide | null>(null)

  const save = useCallback(
    async (change: GuideProgress) => {
      const before = (await getPreference<GuideProgress | null>(GUIDE_KEY)) ?? {}
      const done = [...new Set([...(before.done ?? []), ...(change.done ?? [])])]
      await setPreference<GuideProgress>(GUIDE_KEY, { greeted: true, done })
      router.refresh()
    },
    [getPreference, setPreference, router],
  )
  const start = (id: string) =>
    setGuide(guidesFor(user as never).find((item) => item.id === id) ?? null)

  return (
    <Context value={{ start, save }}>
      {children}
      {guide && user && (
        <Tour
          key={guide.id}
          guide={guide}
          userId={user.id}
          onClose={(isFinished) => {
            setGuide(null)
            if (!isFinished) return
            // Only after it is kept: whoever leaves the page before that would lose the mark.
            void save({ done: [guide.id] })
              .catch(() => undefined)
              .then(() =>
                toast.success(
                  say('गाइड पूरी हुई। इसे मेन्यू से कभी भी फिर देखें।', adminLanguage(i18n.language)),
                ),
              )
          }}
        />
      )}
    </Context>
  )
}

const PATIENCE = 8_000
const ROOM = 6

/** A new story gets its number, and with it another address, right after it opens. */
const isOpen = (path?: string) =>
  location.pathname === path || (path === NEW_STORY && /\/articles\/\d+$/.test(location.pathname))

function findTarget({ field, show }: Step): Element | null {
  if (field) {
    const place = document.getElementById(`field-${field}`)
    return place?.closest('.field-type') ?? place
  }
  return show ? document.querySelector(show) : null
}

/**
 * Puts a light on one part of the page after the other. It is a real modal dialog: the page behind
 * it cannot be pressed or typed in, so nobody publishes or changes anything by accident.
 */
function Tour({
  guide,
  userId,
  onClose,
}: {
  guide: Guide
  userId: number | string
  onClose: (isFinished: boolean) => void
}) {
  const router = useRouter()
  const language = adminLanguage(useTranslation().i18n.language)
  const t = (text: string) => say(text, language)
  const { navOpen, setNavOpen } = useNav()
  const wasOpen = useRef(navOpen)
  const dialog = useRef<HTMLDialogElement>(null)
  const light = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const place = useRef<{ name: Place; path: string } | null>(null)
  const [index, setIndex] = useState(0)
  const [missing, setMissing] = useState<number | null>(null)
  const step = guide.steps[index]
  const isLast = index === guide.steps.length - 1
  const hasTarget = Boolean(step.field ?? step.show)

  useEffect(() => {
    const box = dialog.current
    box?.showModal()
    return () => box?.close()
  }, [])

  // A step without a place stays where the last step with a place was, also on the way back.
  const target = guide.steps
    .slice(0, index + 1)
    .reverse()
    .find((item) => item.place)?.place
  useEffect(() => {
    if (!target || place.current?.name === target) return
    let isOld = false
    void findPlace(target, userId).then((address) => {
      if (isOld) return
      place.current = { name: target, path: address.split('?')[0] }
      router.push(address)
    })
    return () => {
      isOld = true
    }
  }, [target, userId, router])

  useEffect(() => {
    let frame = 0
    let found: Element | null = null
    let foundAt = 0
    const begin = performance.now()
    const follow = (now: number) => {
      frame = requestAnimationFrame(follow)
      if (!card.current || !light.current) return
      const isHere = place.current?.name === target && isOpen(place.current?.path)
      if (isHere && step.tab !== undefined) {
        const tab =
          document.querySelectorAll<HTMLButtonElement>('.tabs-field__tab-button')[step.tab]
        if (tab && !tab.classList.contains('tabs-field__tab-button--active')) tab.click()
      }
      const element = isHere ? findTarget(step) : null
      let box = element?.getBoundingClientRect() ?? null
      if (!box?.width || !box.height) box = null
      if (box && element !== found) {
        found = element
        foundAt = now
        setMissing(null)
      }
      const view = { width: innerWidth, height: innerHeight }
      // The page may still grow for a moment after it opens.
      if (box && element && now - foundAt < 1_500) {
        const middle = box.top + Math.min(box.height, view.height) / 2
        if (middle < 90 || middle > view.height - 90 || now === foundAt) {
          element.scrollIntoView({ block: box.height > view.height * 0.6 ? 'start' : 'center' })
          box = element.getBoundingClientRect()
        }
      }
      if (!box && hasTarget && now - begin > PATIENCE) setMissing(index)
      const top = box ? Math.max(4, box.top - ROOM) : 0
      const left = box ? Math.max(4, box.left - ROOM) : 0
      const lit = box && {
        top,
        left,
        width: Math.min(view.width - 4, box.right + ROOM) - left,
        height: Math.min(view.height - 4, box.bottom + ROOM) - top,
      }
      light.current.dataset.on = String(Boolean(lit))
      light.current.dataset.step = String(index)
      if (lit) {
        for (const side of ['top', 'left', 'width', 'height'] as const) {
          light.current.style[side] = `${lit[side]}px`
        }
      }
      const { offsetWidth: width, offsetHeight: height } = card.current
      const spot = cardPosition(lit, { width, height }, view)
      card.current.style.transform = `translate(${Math.round(spot.left)}px, ${Math.round(spot.top)}px)`
    }
    frame = requestAnimationFrame(follow)
    return () => cancelAnimationFrame(frame)
  }, [step, index, target, hasTarget])

  // On phones the menu covers the page, so it opens only for the steps that show it.
  useEffect(() => {
    const isSmall = matchMedia('(max-width: 1024px)').matches
    const wanted = step.inMenu ? true : isSmall ? false : null
    if (wanted !== null && navOpen !== wanted) setNavOpen(wanted)
  }, [step, navOpen, setNavOpen])
  useEffect(() => {
    const before = wasOpen.current
    return () => setNavOpen(before)
  }, [setNavOpen])

  return (
    <dialog
      ref={dialog}
      className="it-tour"
      aria-labelledby="it-tour-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose(false)
      }}
    >
      <div ref={light} className="it-tour__light" data-on="false" aria-hidden="true" />
      <div ref={card} className="it-tour__card">
        <p className="it-tour__count">
          {inLanguage(guide.title, language)} · {index + 1}/{guide.steps.length}
        </p>
        <button
          type="button"
          className="it-tour__close"
          aria-label={t('गाइड बंद करें')}
          onClick={() => onClose(false)}
        >
          <span className="it-icon it-icon--close" aria-hidden="true" />
        </button>
        <div aria-live="polite">
          <h2 id="it-tour-title">{inLanguage(step.title, language)}</h2>
          <p>{inLanguage(step.text, language)}</p>
          {missing === index && (
            <p className="it-tour__missing">{t('यह अभी स्क्रीन पर नहीं है। ज़रूरत होने पर दिखेगा।')}</p>
          )}
        </div>
        <div className="it-tour__buttons">
          {index > 0 && (
            <button
              type="button"
              className="it-button it-button--quiet"
              onClick={() => setIndex(index - 1)}
            >
              {t('पीछे')}
            </button>
          )}
          <button
            type="button"
            className="it-button it-tour__next"
            autoFocus
            onClick={() => (isLast ? onClose(true) : setIndex(index + 1))}
          >
            {t(isLast ? 'गाइड पूरी करें' : 'आगे')}
          </button>
        </div>
      </div>
    </dialog>
  )
}
