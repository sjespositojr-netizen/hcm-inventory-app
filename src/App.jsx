import React, { useEffect, useState } from 'react'
import HomeHub from './HomeHub'
import BasicInventory from './BasicInventory'
import ReviewQueue from './ReviewQueue'
import PrepList from './PrepList'
import ReceiptUploader from './ReceiptUploader'
import { supabase } from './supabaseClient'
import EmployeeHub from './EmployeeHub'

const ROLE_STORAGE_KEY = 'hcm_station_role'
const OWNER_PIN = '9234'
const OWNER_ONLY_VIEWS = new Set(['receipts', 'review'])

export default function App() {
  const [activeView, setActiveView] = useState('hub')
  const [reviewCount, setReviewCount] = useState(0)
  const [activeRole, setActiveRole] = useState(() => {
    try {
      const saved = window.localStorage.getItem(ROLE_STORAGE_KEY)
      return saved === 'owner' ? 'owner' : 'floor'
    } catch {
      return 'floor'
    }
  })

  const [pinModalOpen, setPinModalOpen] = useState(false)
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState('')

  const saveRole = (role) => {
    setActiveRole(role)
    try {
      window.localStorage.setItem(ROLE_STORAGE_KEY, role)
    } catch {
      // Ignore storage errors
    }
  }

  const handleOpenPinModal = () => {
    setPinInput('')
    setPinError('')
    setPinModalOpen(true)
  }

  const handlePinSubmit = (e) => {
    e.preventDefault()
    if (pinInput.trim() === OWNER_PIN) {
      saveRole('owner')
      setPinModalOpen(false)
      setPinInput('')
      setPinError('')
    } else {
      setPinError('Incorrect PIN.')
    }
  }

  const handleLockToFloor = () => {
    saveRole('floor')
    if (OWNER_ONLY_VIEWS.has(activeView)) {
      setActiveView('hub')
    }
  }

  const refreshReviewCount = async () => {
    const { count, error } = await supabase
      .from('inventory')
      .select('id', { count: 'exact', head: true })
      .eq('needs_review', true)

    if (!error && typeof count === 'number') {
      setReviewCount(count)
    }
  }

  useEffect(() => {
    refreshReviewCount()
  }, [])

  const canAccessView = (viewName) => {
    if (OWNER_ONLY_VIEWS.has(viewName) && activeRole !== 'owner') {
      return false
    }
    return true
  }

  const handleSelectView = (nextView) => {
    if (!nextView) return
    if (!canAccessView(nextView)) {
      handleOpenPinModal()
      return
    }
    setActiveView(nextView)
  }

  const handleReturnToHub = () => {
    refreshReviewCount()
    setActiveView('hub')
  }

  const pinModal = pinModalOpen ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/75 p-4">
      <form
        onSubmit={handlePinSubmit}
        className="w-full max-w-xs rounded-2xl border border-zinc-700 bg-zinc-900 p-5 text-stone-100 shadow-xl space-y-4"
      >
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400">
            Restricted Access
          </p>
          <h2 className="text-lg font-bold text-stone-100">Enter Owner PIN</h2>
          <p className="text-xs text-stone-400 mt-0.5">
            Unlocks CSV Receipt Uploader and SKU Review Queue.
          </p>
        </div>

        <input
          type="password"
          inputMode="numeric"
          autoFocus
          value={pinInput}
          onChange={(e) => {
            setPinInput(e.target.value)
            setPinError('')
          }}
          placeholder="••••"
          className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-center text-lg font-bold tracking-[0.35em] text-stone-100 outline-none focus:border-amber-400"
        />

        {pinError && (
          <p className="text-xs font-bold text-red-400 text-center">{pinError}</p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setPinModalOpen(false)
              setPinInput('')
              setPinError('')
            }}
            className="rounded-xl border border-zinc-700 bg-zinc-800 py-2.5 text-xs font-bold text-stone-300 transition hover:bg-zinc-700 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-zinc-950 transition hover:bg-amber-400 cursor-pointer"
          >
            Unlock
          </button>
        </div>
      </form>
    </div>
  ) : null

  if (activeView === 'hub') {
    return (
      <>
        <HomeHub
          onSelectView={handleSelectView}
          reviewCount={reviewCount}
          activeRole={activeRole}
          onRequestOwnerUnlock={handleOpenPinModal}
          onLockToFloor={handleLockToFloor}
        />
        {pinModal}
      </>
    )
  }

  const effectiveView = canAccessView(activeView) ? activeView : 'inventory'

  if (effectiveView === 'employee-hub') {
    return (
      <>
        <EmployeeHub onBack={handleReturnToHub} />
        {pinModal}
      </>
    )
  }

  const isPrepView = effectiveView === 'prep-build' || effectiveView === 'prep-today'

  const viewTitle =
    effectiveView === 'review'
      ? 'SKU Review Queue'
      : effectiveView === 'receipts'
        ? 'CSV Receipt Uploader'
        : isPrepView
          ? 'Prep Station'
          : effectiveView === 'order-today'
            ? "Today's Order"
            : 'Order List'

  return (
    <div className="w-full min-h-screen bg-stone-100 text-stone-800">
      <div className="bg-zinc-900 border-b border-zinc-800 px-4 py-2.5">
        <div className="w-full max-w-3xl mx-auto flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleReturnToHub}
            className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1 text-xs font-bold text-stone-200 transition hover:bg-zinc-700 cursor-pointer"
          >
            ← Back to Hub
          </button>
          <div className="flex items-center gap-2">
            <span className="rounded bg-zinc-800 border border-zinc-700 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
              {activeRole === 'owner' ? 'Owner' : 'Floor'}
            </span>
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
              {viewTitle}
            </span>
          </div>
        </div>
      </div>

      {effectiveView === 'review' ? (
        <ReviewQueue onQueueChange={setReviewCount} />
      ) : effectiveView === 'receipts' ? (
        <ReceiptUploader onComplete={refreshReviewCount} />
      ) : isPrepView ? (
        <PrepList initialTab={effectiveView === 'prep-build' ? 'build' : 'today'} />
      ) : (
        <BasicInventory initialView={effectiveView === 'order-today' ? 'history' : 'order'} />
      )}

      {pinModal}
    </div>
  )
}