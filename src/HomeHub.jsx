import React from 'react'

export default function HomeHub({ onSelectView, reviewCount = 0 }) {
  return (
    <div className="w-full min-h-screen bg-stone-100 p-3 sm:p-6 text-stone-800">
      <div className="w-full max-w-3xl mx-auto space-y-4">
        {/* MATCHED HEADER */}
        <header className="rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-b-4 border-red-700">
          <div className="flex items-center gap-4">
            <img
              src="/icon-192.png"
              alt="Hot Chicken Mama Logo"
              className="h-12 w-12 shrink-0 rounded-xl object-cover"
            />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-red-600">
                Yardbird 1 Corp · Hot Chicken Mama
              </p>
              <h1 className="text-xl font-bold tracking-wide">Kitchen Operations Hub</h1>
            </div>
          </div>
        </header>

        {/* STATION LAUNCHER */}
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">
              Modules & Stations
            </p>
            <h2 className="text-base font-bold text-zinc-900">Select an Operations Tool</h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* ACTIVE: Order List */}
            <button
              type="button"
              onClick={() => onSelectView('inventory')}
              className="text-left rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-l-4 border-red-700 transition hover:bg-zinc-800 active:scale-[0.99] cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-red-950/80 border border-red-800/50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-300">
                  Live
                </span>
                <span className="text-xs font-bold text-red-400">Open →</span>
              </div>
              <h3 className="text-base font-bold text-stone-100">Order List Builder</h3>
              <p className="text-xs text-stone-400 leading-relaxed">
                Add items to the order list.
              </p>
            </button>

            {/* ACTIVE: Owner SKU Review Queue */}
            <button
              type="button"
              onClick={() => onSelectView('review')}
              className="text-left rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-l-4 border-amber-500 transition hover:bg-zinc-800 active:scale-[0.99] cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Owner Triage
                  </span>
                  {reviewCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-zinc-950">
                      {reviewCount} new
                    </span>
                  )}
                </div>
                <span className="text-xs font-bold text-amber-400">Open →</span>
              </div>
              <h3 className="text-base font-bold text-stone-100">SKU Review Queue</h3>
              <p className="text-xs text-stone-400 leading-relaxed">
                Clean, categorize, and approve new receipt items before they hit the floor tally.
              </p>
            </button>

            {/* ACTIVE: CSV Receipt Uploader */}
            <button
              type="button"
              onClick={() => onSelectView('receipts')}
              className="text-left rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-l-4 border-amber-500 transition hover:bg-zinc-800 active:scale-[0.99] cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Parser
                </span>
                <span className="text-xs font-bold text-amber-400">Open →</span>
              </div>
              <h3 className="text-base font-bold text-stone-100">CSV Receipt Uploader</h3>
              <p className="text-xs text-stone-400 leading-relaxed">
                Drop a Restaurant Depot CSV to update prices and send new SKUs to Review.
              </p>
            </button>

            {/* ACTIVE: Build Prep Sheet */}
            <button
              type="button"
              onClick={() => onSelectView('prep-build')}
              className="text-left rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-l-4 border-red-700 transition hover:bg-zinc-800 active:scale-[0.99] cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-red-950/80 border border-red-800/50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-300">
                  Builder
                </span>
                <span className="text-xs font-bold text-red-400">Open →</span>
              </div>
              <h3 className="text-base font-bold text-stone-100">Build Prep Sheet</h3>
              <p className="text-xs text-stone-400 leading-relaxed">
                Flag batches and target quantities needed for the next shift or tomorrow.
              </p>
            </button>

            {/* ACTIVE: Today's Prep */}
            <button
              type="button"
              onClick={() => onSelectView('prep-today')}
              className="text-left rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-l-4 border-amber-500 transition hover:bg-zinc-800 active:scale-[0.99] cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Live Queue
                </span>
                <span className="text-xs font-bold text-amber-400">Open →</span>
              </div>
              <h3 className="text-base font-bold text-stone-100">Today&apos;s Prep</h3>
              <p className="text-xs text-stone-400 leading-relaxed">
                Shared line queue: tap items to cycle Need, Done, or Skipped in real time.
              </p>
            </button>

            {/* PLANNED: Recipe & Build Sheets */}
            <div className="rounded-2xl bg-zinc-900/80 p-4 text-stone-100 shadow-sm border-l-4 border-zinc-600 opacity-65 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-zinc-800 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Planned
                </span>
              </div>
              <h3 className="text-base font-bold text-stone-100">Recipe & Build Sheets</h3>
              <p className="text-xs text-stone-400 leading-relaxed">
                BOH station assembly steps, prep batch specs, and FOH allergen lookups.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}