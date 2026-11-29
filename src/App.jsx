import React, { useEffect, useState } from 'react'
import HomeHub from './HomeHub'
import BasicInventory from './BasicInventory'
import ReviewQueue from './ReviewQueue'
import PrepList from './PrepList'
import { supabase } from './supabaseClient'

export default function App() {
  const [activeView, setActiveView] = useState('hub')
  const [reviewCount, setReviewCount] = useState(0)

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

  if (activeView === 'hub') {
    return <HomeHub onSelectView={setActiveView} reviewCount={reviewCount} />
  }

  const viewTitle =
    activeView === 'review'
      ? 'SKU Review Queue'
      : activeView === 'prep-build'
        ? 'Build Prep Sheet'
        : activeView === 'prep-today'
          ? "Today's Prep"
          : 'Order List'

  return (
    <div className="w-full min-h-screen bg-stone-100 text-stone-800">
      <div className="bg-zinc-900 border-b border-zinc-800 px-4 py-2.5">
        <div className="w-full max-w-3xl mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              refreshReviewCount()
              setActiveView('hub')
            }}
            className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1 text-xs font-bold text-stone-200 transition hover:bg-zinc-700 cursor-pointer"
          >
            ← Back to Hub
          </button>
          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
            {viewTitle}
          </span>
        </div>
      </div>

      {activeView === 'review' ? (
        <ReviewQueue onQueueChange={setReviewCount} />
      ) : activeView === 'prep-build' ? (
        <PrepList mode="build" onPublished={() => setActiveView('prep-today')} />
      ) : activeView === 'prep-today' ? (
        <PrepList mode="today" />
      ) : (
        <BasicInventory />
      )}
    </div>
  )
}