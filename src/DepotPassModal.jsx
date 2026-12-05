import React, { useEffect, useState } from 'react'

export default function DepotPassButton({
  imageSrc = '/depot-pass.png',
  label = 'Depot ID',
}) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [open])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open Restaurant Depot membership pass"
        className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-zinc-900 px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-stone-100 shadow-lg border-2 border-amber-400/70 transition hover:bg-zinc-800 active:scale-95 cursor-pointer"
      >
        <span className="h-2 w-2 rounded-full bg-amber-400" />
        <span>{label}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Restaurant Depot Pass"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/90 p-2 sm:p-4"
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="fixed top-4 right-4 z-10 rounded-full bg-zinc-900/90 px-4 py-2 text-xs font-bold uppercase tracking-wider text-stone-100 border border-stone-500/50 shadow-lg hover:bg-zinc-800 cursor-pointer"
          >
            Close
          </button>

          <img
            src={imageSrc}
            alt="Restaurant Depot membership pass"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[96vw] w-auto h-auto object-contain rounded-lg shadow-2xl"
          />
        </div>
      )}
    </>
  )
}