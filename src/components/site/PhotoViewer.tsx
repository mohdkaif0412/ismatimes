'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { CloseIcon, FullScreenIcon, NextIcon } from './icons'

type Labels = {
  title: string
  open: string
  close: string
  next: string
  last: string
}

/**
 * The photos of a gallery over the whole screen. Readers swipe, or use the arrow keys or buttons.
 * It borrows the photos that are already on the page, so it costs nothing until it is opened.
 */
export function PhotoViewer({ gallery, labels }: { gallery: string; labels: Labels }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const track = useRef<HTMLUListElement>(null)
  const [count, setCount] = useState(0)
  const [here, setHere] = useState(0)

  const go = useCallback((index: number, calm = false) => {
    const row = track.current!
    const still = calm || matchMedia('(prefers-reduced-motion: reduce)').matches
    row.scrollTo({ left: index * row.clientWidth, behavior: still ? 'instant' : 'smooth' })
  }, [])

  const open = useCallback(
    (index: number) => {
      const figures = document.querySelectorAll(`#${gallery} li > figure`)
      if (!figures.length || dialog.current?.open) return
      const slides = [...figures].map((figure) => {
        const slide = document.createElement('li')
        slide.append(figure.cloneNode(true))
        slide.querySelectorAll('source, img').forEach((file) => file.setAttribute('sizes', '100vw'))
        return slide
      })
      track.current!.replaceChildren(...slides)
      setCount(figures.length)
      setHere(index)
      dialog.current!.showModal()
      go(index, true)
    },
    [gallery, go],
  )

  useEffect(() => {
    const list = document.getElementById(gallery)
    const press = (event: MouseEvent) => {
      const photo = (event.target as HTMLElement).closest('picture')?.closest('li')
      if (photo) open([...list!.children].indexOf(photo))
    }
    // The photo row on the homepage leads to this address.
    const fromAddress = () => location.hash === `#${gallery}` && open(0)
    fromAddress()
    list?.addEventListener('click', press)
    window.addEventListener('hashchange', fromAddress)
    return () => {
      list?.removeEventListener('click', press)
      window.removeEventListener('hashchange', fromAddress)
    }
  }, [gallery, open])

  const arrow =
    'absolute top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-[#080d16]/80 text-white disabled:opacity-30 max-md:hidden'
  return (
    <>
      <button
        type="button"
        onClick={() => open(0)}
        className="text-ui text-accent strong mt-3 inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline print:hidden"
      >
        <FullScreenIcon className="size-5" /> {labels.open}
      </button>
      <dialog
        ref={dialog}
        aria-label={labels.title}
        onKeyDown={(event) => {
          const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
          if (!step) return
          event.preventDefault()
          go(Math.min(count - 1, Math.max(0, here + step)))
        }}
        className="photo-viewer m-0 h-dvh w-screen bg-[#080d16] text-white [--accent-ring:var(--highlight)]"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-4 py-2">
            <p aria-live="polite" className="text-ui tabular-nums">
              {here + 1} / {count}
            </p>
            <button
              type="button"
              data-close=""
              aria-label={labels.close}
              className="-mr-2 grid size-12 place-items-center"
            >
              <CloseIcon />
            </button>
          </div>
          <ul
            ref={track}
            tabIndex={0}
            aria-label={labels.title}
            onScroll={({ currentTarget: row }) =>
              setHere(Math.round(row.scrollLeft / row.clientWidth))
            }
            className="no-bar flex min-h-0 grow snap-x snap-mandatory overflow-x-auto"
          />
          <button
            type="button"
            aria-label={labels.last}
            disabled={here === 0}
            onClick={() => go(here - 1)}
            className={`${arrow} left-4 [&>svg]:rotate-180`}
          >
            <NextIcon />
          </button>
          <button
            type="button"
            aria-label={labels.next}
            disabled={here >= count - 1}
            onClick={() => go(here + 1)}
            className={`${arrow} right-4`}
          >
            <NextIcon />
          </button>
        </div>
      </dialog>
    </>
  )
}
