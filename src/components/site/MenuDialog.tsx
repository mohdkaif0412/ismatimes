'use client'

import { useRef, type ReactNode } from 'react'

import { CloseIcon, MenuIcon } from './icons'

/** The browser's own dialog keeps the keyboard inside, closes with Esc and returns the focus. */
export function MenuDialog({
  label,
  closeLabel,
  children,
}: {
  label: string
  closeLabel: string
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className="-ml-2 grid size-11 place-items-center lg:hidden"
      >
        <MenuIcon />
      </button>
      <dialog
        ref={dialog}
        aria-label={label}
        onClick={(event) => {
          if ((event.target as Element).closest('a')) dialog.current?.close()
        }}
        className="bg-page text-ink fixed inset-0 h-dvh w-full overflow-y-auto overscroll-contain"
      >
        <div className="wrap border-line bg-page sticky top-0 flex h-14 items-center justify-between border-b">
          <p className="strong">{label}</p>
          <button
            type="button"
            aria-label={closeLabel}
            onClick={() => dialog.current?.close()}
            className="-mr-2 grid size-11 place-items-center"
          >
            <CloseIcon />
          </button>
        </div>
        {children}
      </dialog>
    </>
  )
}
