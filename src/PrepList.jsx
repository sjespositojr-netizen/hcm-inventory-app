import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabaseClient'
import RecipeDrawer from './RecipeDrawer'

const FOOD_CATEGORIES = new Set([
  'food',
  'prepared items',
  'prepared item',
  'prep',
  'protein',
  'proteins',
  'produce',
  'bread',
  'dairy',
  'dry/pantry',
  'dry pantry',
  'pantry',
  'dry',
  'sauce',
  'sauces',
  'spice',
  'spices',
  'seasoning',
])

const BEV_CATEGORIES = new Set([
  'beverage',
  'beverages',
  'bev',
  'drink',
  'drinks',
])

const NEXT_STATUS = {
  need: 'done',
  done: 'skipped',
  skipped: 'need',
}

function normalizePrepGroup(rawCategory) {
  const cleaned = String(rawCategory || '').trim().toLowerCase()
  if (!cleaned) return 'Food'
  if (BEV_CATEGORIES.has(cleaned)) return 'Beverage'
  if (FOOD_CATEGORIES.has(cleaned)) return 'Food'
  return rawCategory
}

function sortByOrderThenName(a, b) {
  const aOrder = a.sort_order !== null && a.sort_order !== undefined ? Number(a.sort_order) : NaN
  const bOrder = b.sort_order !== null && b.sort_order !== undefined ? Number(b.sort_order) : NaN
  const aValid = !Number.isNaN(aOrder)
  const bValid = !Number.isNaN(bOrder)

  if (!aValid && !bValid) return (a.name || '').localeCompare(b.name || '')
  if (!aValid) return 1
  if (!bValid) return -1
  return aOrder - bOrder || (a.name || '').localeCompare(b.name || '')
}

function getStatusBadge(status) {
  if (status === 'done') {
    return { text: 'Done', className: 'border-emerald-500 bg-emerald-500 text-zinc-950' }
  }
  if (status === 'skipped') {
    return { text: 'Skipped', className: 'border-amber-400 bg-amber-500/20 text-amber-300' }
  }
  return { text: 'Need', className: 'border-zinc-700 bg-zinc-800 text-stone-200' }
}

function clearRecipeCheckStorageForItems(items = []) {
  try {
    items.forEach((item) => {
      const mult = Number(item.target_qty) || 1
      window.localStorage.removeItem(`hcm_recipe_checks_${item.id}_${mult}`)
    })
  } catch (err) {
    console.warn('Could not clear saved recipe check-offs:', err)
  }
}

export default function PrepList({ initialTab = 'today' }) {
  const [activeTab, setActiveTab] = useState(initialTab === 'build' ? 'build' : 'today')
  const [masterItems, setMasterItems] = useState([])
  const [selectedMap, setSelectedMap] = useState(() => new Map())
  const [sheetLabel, setSheetLabel] = useState('Morning Prep Sheet')
  const [publishing, setPublishing] = useState(false)

  const [activeSheet, setActiveSheet] = useState(null)
  const [queueItems, setQueueItems] = useState([])
  const [updatingId, setUpdatingId] = useState(null)
  const [archivingSheet, setArchivingSheet] = useState(false)

  const [recipeInventoryIds, setRecipeInventoryIds] = useState(() => new Set())
  const [drawerTarget, setDrawerTarget] = useState(null)

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [filter, setFilter] = useState('All')

  useEffect(() => {
    setActiveTab(initialTab === 'build' ? 'build' : 'today')
  }, [initialTab])

  const fetchMasterPrepItems = async () => {
    const { data, error } = await supabase
      .from('inventory')
      .select('*')
      .eq('is_prep_item', true)
      .or('is_active.eq.true,is_active.is.null')
      .order('sort_order', { ascending: true, nullsFirst: false })
      .order('name', { ascending: true })

    if (error) {
      throw new Error(error.message || 'Could not load master prep items.')
    }

    const mapped = [...(data || [])]
      .map((row) => ({
        ...row,
        groupCategory: normalizePrepGroup(row.category),
      }))
      .sort(sortByOrderThenName)

    setMasterItems(mapped)
  }

  const fetchTodaySheet = async () => {
    const { data: sheets, error: sheetError } = await supabase
      .from('prep_sheets')
      .select('id, created_at, label, status, notes')
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(1)

    if (sheetError) {
      throw new Error(sheetError.message || 'Could not load active prep sheet.')
    }

    const latest = (sheets || [])[0] || null
    setActiveSheet(latest)

    if (!latest) {
      setQueueItems([])
      return
    }

    const { data: lines, error: linesError } = await supabase
      .from('prep_sheet_items')
      .select('id, prep_sheet_id, inventory_id, item_name, group_category, sort_order, is_priority, target_qty, status')
      .eq('prep_sheet_id', latest.id)
      .order('sort_order', { ascending: true, nullsFirst: false })
      .order('id', { ascending: true })

    if (linesError) {
      throw new Error(linesError.message || 'Could not load prep sheet items.')
    }

    const sortedLines = [...(lines || [])].map((row) => ({
      ...row,
      name: row.item_name,
      groupCategory: normalizePrepGroup(row.group_category),
    }))

    setQueueItems(sortedLines)
  }

  const fetchRecipeLookupIds = async () => {
    const ids = new Set()

    const { data: recRows, error: recErr } = await supabase
      .from('recipes')
      .select('output_inventory_id')
      .not('output_inventory_id', 'is', null)

    if (recErr) {
      throw new Error(recErr.message || 'Could not load recipe output links.')
    }

    ;(recRows || []).forEach((r) => {
      if (r.output_inventory_id) ids.add(Number(r.output_inventory_id))
    })

    const { data: itemRows, error: itemErr } = await supabase
      .from('recipe_items')
      .select('inventory_id')
      .not('inventory_id', 'is', null)

    if (itemErr) {
      throw new Error(itemErr.message || 'Could not load recipe ingredient links.')
    }

    ;(itemRows || []).forEach((r) => {
      if (r.inventory_id) ids.add(Number(r.inventory_id))
    })

    setRecipeInventoryIds(ids)
  }

  const loadData = async () => {
    setLoading(true)
    setLoadError('')
    try {
      await Promise.all([
        fetchMasterPrepItems(),
        fetchTodaySheet(),
        fetchRecipeLookupIds(),
      ])
    } catch (err) {
      console.error('PrepList load error:', err)
      setLoadError(err.message || 'Failed to sync prep data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const toggleSelectItem = (item) => {
    setSelectedMap((prev) => {
      const next = new Map(prev)
      if (next.has(item.id)) {
        next.delete(item.id)
      } else {
        next.set(item.id, 1)
      }
      return next
    })
  }

  const adjustBatchQty = (e, itemId, delta) => {
    e.stopPropagation()
    setSelectedMap((prev) => {
      const next = new Map(prev)
      const current = next.get(itemId) || 1
      const updated = Math.max(0.5, current + delta)
      next.set(itemId, updated)
      return next
    })
  }

  const handlePublishSheet = async () => {
    if (selectedMap.size === 0) {
      alert('Select at least one prep item before publishing.')
      return
    }

    setPublishing(true)
    const cleanLabel = sheetLabel.trim() || 'Daily Prep Sheet'

    const { data: createdSheet, error: sheetErr } = await supabase
      .from('prep_sheets')
      .insert({ label: cleanLabel, status: 'active' })
      .select('id')
      .single()

    if (sheetErr || !createdSheet) {
      console.error('Publish sheet error:', sheetErr)
      alert(`Could not create prep sheet: ${sheetErr?.message || 'Unknown error'}`)
      setPublishing(false)
      return
    }

    const chosenRows = masterItems
      .filter((item) => selectedMap.has(item.id))
      .map((item) => ({
        prep_sheet_id: createdSheet.id,
        inventory_id: item.id,
        item_name: item.name,
        group_category: item.groupCategory || 'Food',
        sort_order: item.sort_order ?? null,
        is_priority: Boolean(item.is_priority),
        target_qty: selectedMap.get(item.id) || 1,
        status: 'need',
      }))

    const { error: itemsErr } = await supabase
      .from('prep_sheet_items')
      .insert(chosenRows)

    if (itemsErr) {
      console.error('Publish sheet items error:', itemsErr)
      alert(`Sheet created, but items failed to save: ${itemsErr.message}`)
      setPublishing(false)
      return
    }

    setSelectedMap(new Map())
    setPublishing(false)
    await fetchTodaySheet()
    setActiveTab('today')
  }

  const handleCycleStatus = async (row) => {
    const nextStatus = NEXT_STATUS[row.status] || 'done'
    setUpdatingId(row.id)

    setQueueItems((prev) =>
      prev.map((item) => (item.id === row.id ? { ...item, status: nextStatus } : item))
    )

    if (nextStatus === 'done') {
      try {
        const mult = Number(row.target_qty) || 1
        window.localStorage.removeItem(`hcm_recipe_checks_${row.id}_${mult}`)
      } catch (err) {
        console.warn('Could not clear recipe check-offs on done:', err)
      }
    }

    const { error } = await supabase
      .from('prep_sheet_items')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', row.id)

    if (error) {
      console.error('Status update error:', error)
      await fetchTodaySheet()
    }

    setUpdatingId(null)
  }

  const handleMarkPrepItemDone = async (targetPrepItemId) => {
    if (!targetPrepItemId) return
    setUpdatingId(targetPrepItemId)

    setQueueItems((prev) =>
      prev.map((item) =>
        item.id === targetPrepItemId ? { ...item, status: 'done' } : item
      )
    )

    const { error } = await supabase
      .from('prep_sheet_items')
      .update({ status: 'done', updated_at: new Date().toISOString() })
      .eq('id', targetPrepItemId)

    if (error) {
      console.error('Finish recipe prep status error:', error)
      await fetchTodaySheet()
    }

    setUpdatingId(null)
  }

  const allResolved =
    queueItems.length > 0 &&
    queueItems.every((item) => item.status === 'done' || item.status === 'skipped' || item.status === 'out_of_stock')

  const handleArchivePrepSheet = async () => {
    if (!activeSheet || !allResolved) return

    setArchivingSheet(true)
    const archivedAt = new Date().toISOString()

    const { error } = await supabase
      .from('prep_sheets')
      .update({
        status: 'archived',
        archived_at: archivedAt,
      })
      .eq('id', activeSheet.id)

    setArchivingSheet(false)

    if (error) {
      console.error('Archive prep sheet error:', error)
      alert(`Could not archive prep sheet: ${error.message}`)
      return
    }

    clearRecipeCheckStorageForItems(queueItems)
    setDrawerTarget(null)
    setActiveSheet(null)
    setQueueItems([])
  }

  const sourceList = activeTab === 'build' ? masterItems : queueItems

  const filterOptions = useMemo(() => {
    const options = ['All', 'Priority', 'Food', 'Beverage']
    sourceList.forEach((item) => {
      if (item.groupCategory && !options.includes(item.groupCategory)) {
        options.push(item.groupCategory)
      }
    })
    return options
  }, [sourceList])

  const visibleItems = useMemo(() => {
    if (filter === 'All') return sourceList
    if (filter === 'Priority') return sourceList.filter((item) => Boolean(item.is_priority))
    return sourceList.filter((item) => item.groupCategory === filter)
  }, [sourceList, filter])

  const groupedSections = useMemo(() => {
    if (filter !== 'All') {
      return [{ title: filter, items: visibleItems }]
    }

    const foodItems = visibleItems.filter((item) => item.groupCategory === 'Food')
    const bevItems = visibleItems.filter((item) => item.groupCategory === 'Beverage')
    const otherItems = visibleItems.filter(
      (item) => item.groupCategory !== 'Food' && item.groupCategory !== 'Beverage'
    )

    const sections = []
    if (foodItems.length > 0) sections.push({ title: 'Food Prep', items: foodItems })
    if (bevItems.length > 0) sections.push({ title: 'Bev Prep', items: bevItems })
    if (otherItems.length > 0) sections.push({ title: 'Other Prep', items: otherItems })
    return sections
  }, [filter, visibleItems])

  const doneCount = queueItems.filter((item) => item.status === 'done').length
  const skippedCount = queueItems.filter((item) => item.status === 'skipped').length
  const needCount = queueItems.filter((item) => (item.status || 'need') === 'need').length

  const liveDrawerItem = drawerTarget?.prepItemId
    ? queueItems.find((q) => q.id === drawerTarget.prepItemId)
    : null

  return (
    <div className="w-full min-h-screen bg-stone-100 p-3 sm:p-6 text-stone-800">
      <div className="w-full max-w-3xl mx-auto space-y-4">
        {/* HEADER */}
        <header className="rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-b-4 border-red-700 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <img src="/icon-192.png" alt="Logo" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-red-600">
                  {activeTab === 'build' ? 'Prep Planning' : 'Shared Line Queue'}
                </p>
                <h1 className="text-xl font-bold tracking-wide">
                  {activeTab === 'build' ? 'Build Prep Sheet' : "Today's Prep"}
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={loadData}
              className="rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-bold text-stone-200 transition hover:bg-zinc-700 cursor-pointer"
            >
              Sync Supabase
            </button>
          </div>

          {/* UNIFIED TAB SWITCHER */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-zinc-950/80 p-1.5 border border-zinc-800">
            <button
              type="button"
              onClick={() => setActiveTab('today')}
              className={[
                'flex items-center justify-center gap-2 rounded-lg py-2.5 px-3 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer',
                activeTab === 'today'
                  ? 'bg-amber-500 text-zinc-950 shadow'
                  : 'text-stone-400 hover:text-stone-200 hover:bg-zinc-900',
              ].join(' ')}
            >
              <span>Today&apos;s Prep</span>
              {needCount > 0 && (
                <span
                  className={[
                    'rounded-full px-2 py-0.5 text-[10px] font-black',
                    activeTab === 'today'
                      ? 'bg-zinc-950 text-amber-400'
                      : 'bg-zinc-800 text-amber-300',
                  ].join(' ')}
                >
                  {needCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('build')}
              className={[
                'flex items-center justify-center gap-2 rounded-lg py-2.5 px-3 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer',
                activeTab === 'build'
                  ? 'bg-red-700 text-stone-100 shadow'
                  : 'text-stone-400 hover:text-stone-200 hover:bg-zinc-900',
              ].join(' ')}
            >
              <span>Build Prep Sheet</span>
              {selectedMap.size > 0 && (
                <span
                  className={[
                    'rounded-full px-2 py-0.5 text-[10px] font-black',
                    activeTab === 'build'
                      ? 'bg-stone-100 text-red-800'
                      : 'bg-zinc-800 text-red-300',
                  ].join(' ')}
                >
                  {selectedMap.size}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* BUILDER BAR (ONLY IN BUILD TAB) */}
        {activeTab === 'build' && (
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">Handoff Setup</p>
                <h2 className="text-base font-bold text-zinc-900">Publish Next Prep Sheet</h2>
              </div>
              <span className="rounded-full bg-stone-100 border border-stone-300 px-3 py-1 text-xs font-bold text-zinc-700">
                {selectedMap.size} selected
              </span>
            </div>

            <input
              value={sheetLabel}
              onChange={(e) => setSheetLabel(e.target.value)}
              placeholder="Sheet label (e.g. Morning Prep Sheet)"
              className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm outline-none focus:border-red-700 focus:bg-white"
            />

            <button
              type="button"
              disabled={publishing || selectedMap.size === 0}
              onClick={handlePublishSheet}
              className="w-full rounded-xl bg-red-700 py-3 text-sm font-bold text-stone-100 shadow transition hover:bg-red-800 disabled:opacity-40 cursor-pointer"
            >
              {publishing ? "Publishing to Today's Prep..." : "Publish to Today's Prep"}
            </button>
          </div>
        )}

        {/* MAIN LIST SECTION */}
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                {activeTab === 'build' ? 'Select Items to Prep' : activeSheet?.label || 'Active Queue'}
              </p>
              <h2 className="text-base font-bold text-zinc-900">
                {activeTab === 'build'
                  ? `${masterItems.length} active prep items available`
                  : `${doneCount} done · ${skippedCount} skipped · ${queueItems.length} total`}
              </h2>
            </div>

            {activeTab === 'today' && (
              <p className="text-[11px] font-semibold text-stone-500">
                Tap row: Need → Done → Skipped
              </p>
            )}
          </div>

          {/* FILTER PILLS */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {filterOptions.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setFilter(option)}
                className={[
                  'rounded-full px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap cursor-pointer',
                  filter === option
                    ? 'bg-red-700 text-stone-100 shadow-sm'
                    : 'bg-stone-100 text-zinc-600 hover:bg-stone-200',
                ].join(' ')}
              >
                {option === 'Beverage' ? 'Bev' : option}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-6 text-center text-sm font-semibold text-zinc-600">
              Loading prep data from Supabase...
            </div>
          ) : loadError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 space-y-1">
              <p className="font-bold">Could not load prep data</p>
              <p className="text-xs">{loadError}</p>
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-sm font-semibold text-zinc-500">
              {activeTab === 'build'
                ? 'No active prep items found in this filter.'
                : 'No active prep sheet right now. Switch to Build Prep Sheet to publish one.'}
            </div>
          ) : (
            <div className="space-y-5">
              {groupedSections.map((section) => (
                <div key={section.title} className="space-y-2.5">
                  <div className="flex items-center justify-between border-b border-stone-200 pb-1.5">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-800">
                      {section.title}
                    </h3>
                    <span className="text-[11px] font-bold text-stone-500">
                      {section.items.length} item(s)
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {section.items.map((item) => {
                      if (activeTab === 'build') {
                        const isSelected = selectedMap.has(item.id)
                        const batchQty = selectedMap.get(item.id) || 1

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => toggleSelectItem(item)}
                            className={[
                              'w-full text-left flex items-center justify-between gap-3 rounded-2xl p-3.5 shadow-md border-l-4 transition cursor-pointer',
                              isSelected
                                ? 'bg-zinc-900 border-red-600 text-stone-100 ring-1 ring-red-700/60'
                                : 'bg-zinc-900/90 border-zinc-700 text-stone-200 hover:bg-zinc-800',
                            ].join(' ')}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {item.sort_order !== null && item.sort_order !== undefined && (
                                  <span className="rounded bg-stone-800 px-2 py-0.5 text-[10px] font-bold text-stone-300">
                                    #{item.sort_order}
                                  </span>
                                )}
                                <span className="rounded bg-red-950/80 border border-red-800/50 px-2 py-0.5 text-[10px] font-bold text-red-300">
                                  {item.groupCategory === 'Beverage' ? 'Bev' : item.groupCategory}
                                </span>
                                {item.is_priority && (
                                  <span className="rounded bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                    Priority
                                  </span>
                                )}
                              </div>
                              <h4 className="mt-1.5 text-base font-bold text-stone-100 truncate">
                                {item.name}
                              </h4>
                            </div>

                            {isSelected ? (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => adjustBatchQty(e, item.id, -1)}
                                  className="h-8 w-8 rounded-lg bg-zinc-800 border border-zinc-600 text-sm font-bold text-stone-100 cursor-pointer"
                                >
                                  −
                                </button>
                                <span className="min-w-[36px] text-center text-xs font-black text-amber-300">
                                  {batchQty}x
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => adjustBatchQty(e, item.id, 1)}
                                  className="h-8 w-8 rounded-lg bg-red-700 text-sm font-bold text-stone-100 cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                            ) : (
                              <span className="rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-bold text-stone-400 shrink-0">
                                + Add
                              </span>
                            )}
                          </button>
                        )
                      }

                      const status = item.status || 'need'
                      const badge = getStatusBadge(status)
                      const isDone = status === 'done'
                      const isSkipped = status === 'skipped'
                      const hasRecipe =
                        item.inventory_id && recipeInventoryIds.has(Number(item.inventory_id))

                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={updatingId === item.id}
                          onClick={() => handleCycleStatus(item)}
                          className={[
                            'w-full text-left flex items-center justify-between gap-3 rounded-2xl p-3.5 shadow-md border-l-4 transition cursor-pointer',
                            isDone
                              ? 'bg-zinc-900/60 border-emerald-500 text-stone-400 opacity-75'
                              : isSkipped
                                ? 'bg-zinc-900/75 border-amber-400 text-stone-300 opacity-80'
                                : 'bg-zinc-900 border-red-700 text-stone-100 hover:bg-zinc-800',
                          ].join(' ')}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {item.sort_order !== null && item.sort_order !== undefined && (
                                <span className="rounded bg-stone-800 px-2 py-0.5 text-[10px] font-bold text-stone-300">
                                  #{item.sort_order}
                                </span>
                              )}
                              <span className="rounded bg-red-950/80 border border-red-800/50 px-2 py-0.5 text-[10px] font-bold text-red-300">
                                {item.groupCategory === 'Beverage' ? 'Bev' : item.groupCategory}
                              </span>
                              {item.target_qty > 1 && (
                                <span className="rounded bg-zinc-800 border border-zinc-700 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                  {item.target_qty}x Batch
                                </span>
                              )}
                              {item.is_priority && (
                                <span className="rounded bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                  Priority
                                </span>
                              )}
                            </div>

                            <h4
                              className={[
                                'mt-1.5 text-base font-bold truncate',
                                isDone
                                  ? 'line-through text-stone-400'
                                  : isSkipped
                                    ? 'line-through decoration-amber-400/70 text-stone-300'
                                    : 'text-stone-100',
                              ].join(' ')}
                            >
                              {item.name}
                            </h4>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {hasRecipe && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setDrawerTarget({
                                    prepItemId: item.id,
                                    prepItemStatus: status,
                                    inventoryId: Number(item.inventory_id),
                                    itemName: item.name,
                                    batchMultiplier: item.target_qty || 1,
                                  })
                                }}
                                className="rounded-xl border border-amber-400/50 bg-amber-500/20 px-2.5 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/30 cursor-pointer"
                              >
                                Recipe
                              </button>
                            )}

                            <span
                              className={[
                                'rounded-xl border px-3 py-1.5 text-xs font-black uppercase tracking-wider',
                                badge.className,
                              ].join(' ')}
                            >
                              {badge.text}
                            </span>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'today' && allResolved && activeSheet && (
            <div className="pt-3 border-t border-stone-200 space-y-2">
              <p className="text-xs font-semibold text-emerald-800">
                Every item on {activeSheet.label} is marked Done or Skipped.
              </p>
              <button
                type="button"
                disabled={archivingSheet}
                onClick={handleArchivePrepSheet}
                className="w-full rounded-2xl bg-emerald-700 py-3.5 text-sm font-bold text-stone-100 shadow-md transition hover:bg-emerald-800 active:scale-[0.99] disabled:opacity-50 cursor-pointer"
              >
                {archivingSheet ? 'Archiving Prep Sheet...' : 'Archive Prep Sheet'}
              </button>
            </div>
          )}
        </section>
      </div>

      <RecipeDrawer
        isOpen={Boolean(drawerTarget)}
        onClose={() => setDrawerTarget(null)}
        inventoryId={drawerTarget?.inventoryId}
        itemName={drawerTarget?.itemName}
        batchMultiplier={drawerTarget?.batchMultiplier || 1}
        prepItemId={drawerTarget?.prepItemId}
        prepItemStatus={liveDrawerItem?.status || drawerTarget?.prepItemStatus || 'need'}
        onCompletePrep={handleMarkPrepItemDone}
      />
    </div>
  )
}