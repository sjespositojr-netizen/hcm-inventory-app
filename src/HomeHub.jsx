import React from 'react'

const HUB_MODULES = [
  {
    id: 'inventory',
    view: 'inventory',
    title: 'Order List Builder',
    description: 'Add items to the shared Depot order list and push quantities to the active run.',
    badge: 'Builder',
    badgeTone: 'red',
    accent: 'border-red-700',
    linkTone: 'text-red-400',
    roles: ['floor', 'owner'],
    planned: false,
  },
  {
    id: 'order-today',
    view: 'order-today',
    title: "Today's Order",
    description: 'Live Depot shopping list: tap items to cycle Need, Grabbed, Skipped, or Out of Stock.',
    badge: 'Live Queue',
    badgeTone: 'amber',
    accent: 'border-amber-500',
    linkTone: 'text-amber-400',
    roles: ['floor', 'owner'],
    planned: false,
  },
  {
    id: 'prep-build',
    view: 'prep-build',
    title: 'Build Prep Sheet',
    description: 'Flag batches and target quantities needed for the next shift or tomorrow.',
    badge: 'Builder',
    badgeTone: 'red',
    accent: 'border-red-700',
    linkTone: 'text-red-400',
    roles: ['floor', 'owner'],
    planned: false,
  },
  {
    id: 'prep-today',
    view: 'prep-today',
    title: "Today's Prep",
    description: 'Shared line queue: tap items to cycle Need, Done, or Skipped in real time.',
    badge: 'Live Queue',
    badgeTone: 'amber',
    accent: 'border-amber-500',
    linkTone: 'text-amber-400',
    roles: ['floor', 'owner'],
    planned: false,
  },
  {
    id: 'employee-hub',
    view: 'employee-hub',
    title: 'Employee & Labor Hub',
    description: 'Official HCM Employee Handbook PDF and NY State / Federal labor notices.',
    badge: 'Handbook',
    badgeTone: 'red',
    accent: 'border-red-700',
    linkTone: 'text-red-400',
    roles: ['floor', 'owner'],
    planned: false,
  },
  {
    id: 'receipts',
    view: 'receipts',
    title: 'CSV Receipt Uploader',
    description: 'Drop a Restaurant Depot CSV to update prices and send new SKUs to Review.',
    badge: 'Owner Only',
    badgeTone: 'amber',
    accent: 'border-amber-500',
    linkTone: 'text-amber-400',
    roles: ['owner'],
    planned: false,
  },
  {
    id: 'review',
    view: 'review',
    title: 'SKU Review Queue',
    description: 'Clean, categorize, and approve new receipt items before they hit the floor tally.',
    badge: 'Owner Triage',
    badgeTone: 'amber',
    accent: 'border-amber-500',
    linkTone: 'text-amber-400',
    roles: ['owner'],
    showReviewBadge: true,
    planned: false,
  },
  {
    id: 'recipes',
    view: null,
    title: 'Recipe & Build Sheets',
    description: 'BOH station assembly steps, prep batch specs, drop pars, and allergen lookups.',
    badge: 'Planned',
    badgeTone: 'zinc',
    accent: 'border-zinc-600',
    linkTone: 'text-stone-400',
    roles: ['floor', 'owner'],
    planned: true,
  },
  {
    id: 'shift-checklists',
    view: null,
    title: 'Open/Closing Checklists',
    description: 'Morning porter and 4-phase BOH closing checklists with sign-offs.',
    badge: 'Planned',
    badgeTone: 'zinc',
    accent: 'border-zinc-600',
    linkTone: 'text-stone-400',
    roles: ['floor', 'owner'],
    planned: true,
  },
  {
    id: 'deep-clean',
    view: null,
    title: 'Deep Clean Schedule',
    description: 'Mon–Sun station sanitation rotation, hood/fryer detail, and completion tracking.',
    badge: 'Planned',
    badgeTone: 'zinc',
    accent: 'border-zinc-600',
    linkTone: 'text-stone-400',
    roles: ['floor', 'owner'],
    planned: true,
  },
  {
    id: 'maintenance',
    view: null,
    title: 'Maintenance Schedule',
    description: 'Equipment preventive service, fryer filter/boil-out cycles, and repair flags.',
    badge: 'Planned',
    badgeTone: 'zinc',
    accent: 'border-zinc-600',
    linkTone: 'text-stone-400',
    roles: ['floor', 'owner'],
    planned: true,
  },
  {
    id: 'safety-waste-logs',
    view: null,
    title: 'Temp, Waste & TPHC Logs',
    description: 'Cooler/holding temps, 4-hour TPHC hold/discard tracking, and waste/cooling logs.',
    badge: 'Planned',
    badgeTone: 'zinc',
    accent: 'border-zinc-600',
    linkTone: 'text-stone-400',
    roles: ['floor', 'owner'],
    planned: true,
  },
  {
    id: 'vendor-contacts',
    view: null,
    title: 'Vendor & Emergency Contacts',
    description: 'Quick-reference contacts for reps, refrigeration/repair techs, and sanitation.',
    badge: 'Planned',
    badgeTone: 'zinc',
    accent: 'border-zinc-600',
    linkTone: 'text-stone-400',
    roles: ['floor', 'owner'],
    planned: true,
  },
  {
    id: 'eod-cash-log',
    view: null,
    title: 'EOD Cash / Drop Log',
    description: 'Register closeout, gross sales check, cash drops, and cash vs. CC tip breakdown.',
    badge: 'Planned',
    badgeTone: 'zinc',
    accent: 'border-zinc-600',
    linkTone: 'text-stone-400',
    roles: ['owner'],
    planned: true,
  },
  {
    id: 'expense-snap',
    view: null,
    title: 'Snap-Pic Expense Log',
    description: 'Quick photo, payment method (cash drawer vs. card), and total for non-CSV runs.',
    badge: 'Planned',
    badgeTone: 'zinc',
    accent: 'border-zinc-600',
    linkTone: 'text-stone-400',
    roles: ['owner'],
    planned: true,
  },
]

function getBadgeStyle(tone) {
  if (tone === 'amber') {
    return 'bg-amber-500/20 border border-amber-400/40 text-amber-300'
  }
  if (tone === 'zinc') {
    return 'bg-zinc-800 text-stone-400'
  }
  return 'bg-red-950/80 border border-red-800/50 text-red-300'
}

export default function HomeHub({
  onSelectView,
  reviewCount = 0,
  activeRole = 'floor',
  onRequestOwnerUnlock,
  onLockToFloor,
}) {
  const visibleModules = HUB_MODULES.filter((mod) => mod.roles.includes(activeRole))
  const isOwner = activeRole === 'owner'

  return (
    <div className="w-full min-h-screen bg-stone-100 p-3 sm:p-6 text-stone-800">
      <div className="w-full max-w-3xl mx-auto space-y-4">
        {/* MATCHED HEADER */}
        <header className="rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-b-4 border-red-700 space-y-3">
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

          {/* FLOOR DEFAULT + OWNER PIN LOCK/UNLOCK */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                Station Mode:
              </span>
              <span
                className={[
                  'rounded-lg px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider',
                  isOwner
                    ? 'bg-amber-500/20 border border-amber-400/50 text-amber-300'
                    : 'bg-zinc-800 border border-zinc-700 text-stone-200',
                ].join(' ')}
              >
                {isOwner ? 'Owner Unlocked' : 'Floor / Lead'}
              </span>
            </div>

            {isOwner ? (
              <button
                type="button"
                onClick={() => typeof onLockToFloor === 'function' && onLockToFloor()}
                className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-bold text-stone-200 transition hover:bg-zinc-700 cursor-pointer"
              >
                Lock to Floor
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  typeof onRequestOwnerUnlock === 'function' && onRequestOwnerUnlock()
                }
                className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25 cursor-pointer"
              >
                Owner PIN
              </button>
            )}
          </div>
        </header>

        {/* STATION LAUNCHER */}
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                Modules & Stations
              </p>
              <h2 className="text-base font-bold text-zinc-900">Select an Operations Tool</h2>
            </div>
            <span className="rounded-full bg-stone-100 border border-stone-300 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-zinc-700">
              {isOwner ? 'Owner View' : 'Floor View'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {visibleModules.map((mod) => {
              if (mod.planned) {
                return (
                  <div
                    key={mod.id}
                    className={[
                      'rounded-2xl bg-zinc-900/80 p-4 text-stone-100 shadow-sm border-l-4 opacity-65 space-y-2',
                      mod.accent,
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={[
                          'rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider',
                          getBadgeStyle(mod.badgeTone),
                        ].join(' ')}
                      >
                        {mod.badge}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-stone-100">{mod.title}</h3>
                    <p className="text-xs text-stone-400 leading-relaxed">{mod.description}</p>
                  </div>
                )
              }

              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => onSelectView(mod.view)}
                  className={[
                    'text-left rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-l-4 transition hover:bg-zinc-800 active:scale-[0.99] cursor-pointer space-y-2',
                    mod.accent,
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={[
                          'rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider',
                          getBadgeStyle(mod.badgeTone),
                        ].join(' ')}
                      >
                        {mod.badge}
                      </span>
                      {mod.showReviewBadge && reviewCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-zinc-950">
                          {reviewCount} new
                        </span>
                      )}
                    </div>
                    <span className={['text-xs font-bold', mod.linkTone].join(' ')}>Open →</span>
                  </div>
                  <h3 className="text-base font-bold text-stone-100">{mod.title}</h3>
                  <p className="text-xs text-stone-400 leading-relaxed">{mod.description}</p>
                </button>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}