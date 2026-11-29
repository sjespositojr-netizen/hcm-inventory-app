import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabaseClient'

const categoryOptions = ['Priority', 'Food', 'Beverage', 'Paper/Disposable', 'Cleaning', 'All']

const PREFERRED_FOOD_SUBFILTERS = ['All Food', 'Frozen', 'Produce', 'Dairy', 'Protein', 'Dry/Pantry']

const ORDER_ITEM_STATUSES = ['need', 'done', 'skipped']

const FOOD_SUBCATEGORIES = new Set([
  'food',
  'frozen',
  'produce',
  'dairy',
  'protein',
  'proteins',
  'dry/pantry',
  'dry pantry',
  'pantry',
  'bread',
  'sauce',
  'sauces',
  'spice',
  'spices',
])

function getNextItemStatus(currentStatus) {
  const idx = ORDER_ITEM_STATUSES.indexOf(currentStatus)
  if (idx === -1) return 'done'
  return ORDER_ITEM_STATUSES[(idx + 1) % ORDER_ITEM_STATUSES.length]
}

function getStatusBadge(status) {
  if (status === 'done') {
    return {
      label: 'Grabbed',
      pillClass: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40',
      rowClass: 'opacity-65 border-l-emerald-500',
      textClass: 'line-through text-stone-400',
    }
  }
  if (status === 'skipped') {
    return {
      label: 'Skipped',
      pillClass: 'bg-amber-500/20 text-amber-300 border border-amber-400/40',
      rowClass: 'opacity-75 border-l-amber-400',
      textClass: 'text-amber-200',
    }
  }
  return {
    label: 'Need',
    pillClass: 'bg-zinc-800 text-stone-300 border border-zinc-700',
    rowClass: 'border-l-red-700',
    textClass: 'text-stone-100',
  }
}

function normalizeGroup(rawCategory) {
  const cleaned = String(rawCategory || '').trim().toLowerCase()
  if (!cleaned) return 'Food'
  if (FOOD_SUBCATEGORIES.has(cleaned)) return 'Food'
  if (cleaned === 'beverage' || cleaned === 'beverages' || cleaned === 'bev') return 'Beverage'
  if (
    cleaned === 'paper/disposable' ||
    cleaned === 'non-food – paper/disposable' ||
    cleaned === 'non-food - paper/disposable' ||
    cleaned === 'disposables' ||
    cleaned === 'paper'
  ) {
    return 'Paper/Disposable'
  }
  if (
    cleaned === 'cleaning' ||
    cleaned === 'cleaning supplies' ||
    cleaned === 'non-food – cleaning' ||
    cleaned === 'non-food - cleaning'
  ) {
    return 'Cleaning'
  }
  return rawCategory
}

function mapSupabaseRowToItem(row) {
  const forceCase = Boolean(row.force_case)
  const hasCaseInfo =
    (row.case_price !== null && row.case_price !== undefined && row.case_price !== '') ||
    (row.case_size !== null && row.case_size !== undefined && row.case_size !== '')

  const canCountCase = forceCase || hasCaseInfo
  const canCountPiece = !forceCase

  return {
    id: row.id,
    itemName: row.name || 'Unnamed Item',
    itemCode: row.sort_order ?? row.id,
    rawCategory: row.category || '',
    groupCategory: normalizeGroup(row.category),
    isPriority: Boolean(row.is_priority),
    canCountCase: canCountCase || (!canCountCase && !canCountPiece),
    canCountPiece,
    casePrice: row.case_price ?? null,
    piecePrice: row.piece_price ?? null,
    caseCount: 0,
    pieceCount: 0,
  }
}

function sortItems(items) {
  return [...items].sort((a, b) => {
    const aCode = typeof a.itemCode === 'number' ? a.itemCode : Number(a.itemCode)
    const bCode = typeof b.itemCode === 'number' ? b.itemCode : Number(b.itemCode)
    const aValid = !Number.isNaN(aCode)
    const bValid = !Number.isNaN(bCode)

    if (!aValid && !bValid) return a.itemName.localeCompare(b.itemName)
    if (!aValid) return 1
    if (!bValid) return -1
    return aCode - bCode || a.itemName.localeCompare(b.itemName)
  })
}

function createId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function formatTimestamp(dateValue) {
  if (!dateValue) return ''
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(dateValue))
}

function formatPrice(value) {
  const num = Number(value)
  if (value === null || value === undefined || value === '' || Number.isNaN(num)) return null
  return `$${num.toFixed(2)}`
}

export default function BasicInventory() {
  const [orderItems, setOrderItems] = useState([])
  const [loadingInventory, setLoadingInventory] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [pastOrders, setPastOrders] = useState([])
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [historyError, setHistoryError] = useState('')
  const [savingOrder, setSavingOrder] = useState(false)
  const [view, setView] = useState('order')
  const [filter, setFilter] = useState('All')
  const [subFilter, setSubFilter] = useState('All Food')
  const [formState, setFormState] = useState({
    itemName: '',
    itemCode: '',
    category: 'Food',
    case: false,
    unit: false,
  })
  const [formError, setFormError] = useState('')
  const [expandedOrder, setExpandedOrder] = useState(null)

  const fetchInventory = async () => {
    setLoadingInventory(true)
    setLoadError('')

    const { data, error } = await supabase
      .from('inventory')
      .select('*')
      .or('is_active.eq.true,is_active.is.null')
      .eq('canonical', true)
      .or('is_prep_item.is.null,is_prep_item.eq.false')
      .order('sort_order', { ascending: true, nullsFirst: false })
      .order('name', { ascending: true })

    if (error) {
      console.error('Supabase fetch error:', error)
      setLoadError(error.message || 'Could not load vendor items from Supabase.')
      setLoadingInventory(false)
      return
    }

    const mapped = sortItems((data || []).map(mapSupabaseRowToItem))
    setOrderItems(mapped)
    setLoadingInventory(false)
  }

  const fetchPastOrders = async () => {
    setLoadingHistory(true)
    setHistoryError('')

    const { data: orderRows, error: ordersError } = await supabase
      .from('order_lists')
      .select('id, created_at, label, notes')
      .order('created_at', { ascending: false })
      .limit(20)

    if (ordersError) {
      console.error('Supabase order_lists error:', ordersError)
      setHistoryError(ordersError.message || 'Could not load past orders from Supabase.')
      setLoadingHistory(false)
      return
    }

    const orders = orderRows || []
    if (orders.length === 0) {
      setPastOrders([])
      setLoadingHistory(false)
      return
    }

    const orderIds = orders.map((row) => row.id)
    const { data: lineRows, error: linesError } = await supabase
      .from('order_list_items')
      .select('id, order_list_id, inventory_id, item_name, case_qty, piece_qty, status')
      .in('order_list_id', orderIds)
      .order('id', { ascending: true })

    if (linesError) {
      console.error('Supabase order_list_items error:', linesError)
      setHistoryError(linesError.message || 'Could not load order line items.')
      setLoadingHistory(false)
      return
    }

    const itemsByOrderId = new Map()
    for (const line of lineRows || []) {
      const existing = itemsByOrderId.get(line.order_list_id) || []
      existing.push({
        id: line.id,
        itemName: line.item_name,
        caseCount: Number(line.case_qty || 0),
        pieceCount: Number(line.piece_qty || 0),
        status: ORDER_ITEM_STATUSES.includes(line.status) ? line.status : 'need',
      })
      itemsByOrderId.set(line.order_list_id, existing)
    }

    const formattedOrders = orders.map((row) => ({
      id: row.id,
      label: row.label || 'Untitled Order',
      timestamp: row.created_at,
      items: itemsByOrderId.get(row.id) || [],
    }))

    setPastOrders(formattedOrders)
    setLoadingHistory(false)
  }

  const syncAll = async () => {
    await Promise.all([fetchInventory(), fetchPastOrders()])
  }

  useEffect(() => {
    syncAll()
  }, [])

  const foodSubFilters = useMemo(() => {
    const presentByLower = new Map()
    orderItems.forEach((item) => {
      if (item.groupCategory === 'Food' && item.rawCategory) {
        const trimmed = item.rawCategory.trim()
        const lower = trimmed.toLowerCase()
        if (lower && lower !== 'food' && !presentByLower.has(lower)) {
          presentByLower.set(lower, trimmed)
        }
      }
    })

    const ordered = ['All Food']
    PREFERRED_FOOD_SUBFILTERS.forEach((label) => {
      if (label === 'All Food') return
      const match = presentByLower.get(label.toLowerCase())
      if (match && !ordered.includes(match)) {
        ordered.push(match)
        presentByLower.delete(label.toLowerCase())
      }
    })

    presentByLower.forEach((label) => {
      if (!ordered.includes(label)) {
        ordered.push(label)
      }
    })

    return ordered
  }, [orderItems])

  const visibleItems = useMemo(() => {
    const sortedItems = sortItems(orderItems)
    if (filter === 'All') return sortedItems
    if (filter === 'Priority') return sortedItems.filter((item) => item.isPriority === true)
    if (filter === 'Food') {
      const foodItems = sortedItems.filter((item) => item.groupCategory === 'Food')
      if (subFilter === 'All Food') return foodItems
      return foodItems.filter(
        (item) => (item.rawCategory || '').trim().toLowerCase() === subFilter.toLowerCase()
      )
    }
    return sortedItems.filter((item) => item.groupCategory === filter)
  }, [orderItems, filter, subFilter])

  const handleSelectTopFilter = (option) => {
    setFilter(option)
    if (option !== 'Food') {
      setSubFilter('All Food')
    }
  }

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target
    setFormState((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const handleAddItem = (event) => {
    event.preventDefault()
    if (!formState.itemName.trim()) {
      setFormError('Add an item name before saving.')
      return
    }
    if (!formState.case && !formState.unit) {
      setFormError('Choose at least one unit type.')
      return
    }

    const newItem = {
      id: createId(),
      itemName: formState.itemName.trim(),
      itemCode: formState.itemCode ? Number(formState.itemCode) : '',
      rawCategory: formState.category,
      groupCategory: normalizeGroup(formState.category),
      isPriority: false,
      canCountCase: Boolean(formState.case),
      canCountPiece: Boolean(formState.unit),
      casePrice: null,
      piecePrice: null,
      caseCount: 0,
      pieceCount: 0,
    }

    setOrderItems((prev) => sortItems([...prev, newItem]))
    setFormState({ itemName: '', itemCode: '', category: 'Food', case: false, unit: false })
    setFormError('')
  }

  const updateItemCount = (id, unitKey, change) => {
    setOrderItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item
        const currentVal = Number(item[unitKey] || 0)
        return {
          ...item,
          [unitKey]: Math.max(0, currentVal + change),
        }
      })
    )
  }

  const handleCycleLineItemStatus = async (orderId, lineItem) => {
    const nextStatus = getNextItemStatus(lineItem.status)

    setPastOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order
        return {
          ...order,
          items: order.items.map((row) =>
            row.id === lineItem.id ? { ...row, status: nextStatus } : row
          ),
        }
      })
    )

    const { error } = await supabase
      .from('order_list_items')
      .update({ status: nextStatus })
      .eq('id', lineItem.id)

    if (error) {
      console.error('Failed to update order line item status:', error)
      setPastOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order
          return {
            ...order,
            items: order.items.map((row) =>
              row.id === lineItem.id ? { ...row, status: lineItem.status } : row
            ),
          }
        })
      )
    }
  }

  const handleSaveOrder = async () => {
    const itemsToSave = orderItems.filter(
      (item) => (item.caseCount || 0) > 0 || (item.pieceCount || 0) > 0
    )

    if (itemsToSave.length === 0) {
      alert('No items entered yet! Add Case or Piece quantities before saving the order.')
      return
    }

    const promptValue = window.prompt('Name this order list', 'Morning Depot Order')
    if (promptValue === null) return
    const label = promptValue.trim() || 'Untitled Order'

    setSavingOrder(true)

    const { data: createdOrder, error: orderError } = await supabase
      .from('order_lists')
      .insert({ label })
      .select('id')
      .single()

    if (orderError || !createdOrder) {
      console.error('Failed to save order header:', orderError)
      alert(`Could not save order to Supabase: ${orderError?.message || 'Unknown error'}`)
      setSavingOrder(false)
      return
    }

    const linePayload = itemsToSave.map((item) => ({
      order_list_id: createdOrder.id,
      inventory_id: typeof item.id === 'number' ? item.id : null,
      item_name: item.itemName,
      case_qty: Number(item.caseCount || 0),
      piece_qty: Number(item.pieceCount || 0),
      status: 'need',
    }))

    const { error: itemsError } = await supabase
      .from('order_list_items')
      .insert(linePayload)

    if (itemsError) {
      console.error('Failed to save order line items:', itemsError)
      alert(`Order started, but line items failed to save: ${itemsError.message}`)
      setSavingOrder(false)
      return
    }

    setOrderItems((prev) => prev.map((item) => ({ ...item, caseCount: 0, pieceCount: 0 })))
    setSavingOrder(false)
    await fetchPastOrders()
    setExpandedOrder(createdOrder.id)
    setView('history')
  }

  const toggleOrder = (orderId) => {
    setExpandedOrder((prev) => (prev === orderId ? null : orderId))
  }

  const tabs = [
    { id: 'order', label: 'Order List' },
    { id: 'history', label: 'Past Orders' },
  ]

  return (
    <div className="w-full min-h-screen bg-stone-100 p-3 sm:p-6 text-stone-800">
      <div className="w-full max-w-3xl mx-auto space-y-4">
        {/* HEADER */}
        <header className="rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-b-4 border-red-700">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <img src="/icon-192.png" alt="Logo" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-red-600">Purchasing & Runs</p>
                <h1 className="text-xl font-bold tracking-wide">Order List Builder</h1>
              </div>
            </div>

            <button
              type="button"
              onClick={syncAll}
              className="rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-bold text-stone-200 transition hover:bg-zinc-700 cursor-pointer"
            >
              Sync Supabase
            </button>
          </div>
        </header>

        {/* VIEW NAVIGATION */}
        <nav className="flex rounded-2xl border border-stone-200 bg-stone-200/60 p-1.5 shadow-inner">
          {tabs.map((tab) => {
            const isActive = view === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition-all cursor-pointer ${
                  isActive ? 'bg-red-700 text-stone-100 shadow-md' : 'text-zinc-700 hover:text-zinc-900'
                }`}
              >
                <span>{tab.label}</span>
              </button>
            )
          })}
        </nav>

        {view === 'order' ? (
          <section className="space-y-4">
            {/* QUICK ADD FORM */}
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">Quick Setup</p>
                  <h2 className="text-base font-bold text-zinc-900">Add One-Off Order Item</h2>
                </div>
                <span className="rounded-full bg-stone-100 border border-stone-300 px-3 py-1 text-xs font-bold text-zinc-700">
                  {orderItems.length} items
                </span>
              </div>

              <form onSubmit={handleAddItem} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    name="itemName"
                    value={formState.itemName}
                    onChange={handleChange}
                    placeholder="Item Name (e.g. Ribeye)"
                    className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-3 text-sm outline-none focus:border-red-700 focus:bg-white"
                  />
                  <input
                    name="itemCode"
                    type="number"
                    inputMode="numeric"
                    value={formState.itemCode}
                    onChange={handleChange}
                    placeholder="Sort Order # (optional)"
                    className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-3 text-sm outline-none focus:border-red-700 focus:bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <select
                    name="category"
                    value={formState.category}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-3 text-sm font-medium outline-none focus:border-red-700"
                  >
                    <option value="Food">Food</option>
                    <option value="Frozen">Frozen</option>
                    <option value="Produce">Produce</option>
                    <option value="Dairy">Dairy</option>
                    <option value="Beverage">Beverage</option>
                    <option value="Paper/Disposable">Paper/Disposable</option>
                    <option value="Cleaning">Cleaning</option>
                  </select>

                  <div className="flex items-center gap-4 rounded-xl border border-stone-300 bg-stone-50 px-4 py-2.5">
                    <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Units:</span>
                    <label className="flex items-center gap-2 text-sm font-semibold text-zinc-800 cursor-pointer">
                      <input
                        type="checkbox"
                        name="case"
                        checked={formState.case}
                        onChange={handleChange}
                        className="h-4 w-4 rounded accent-red-700"
                      />
                      Case
                    </label>
                    <label className="flex items-center gap-2 text-sm font-semibold text-zinc-800 cursor-pointer">
                      <input
                        type="checkbox"
                        name="unit"
                        checked={formState.unit}
                        onChange={handleChange}
                        className="h-4 w-4 rounded accent-red-700"
                      />
                      Piece
                    </label>
                  </div>
                </div>

                {formError && <p className="text-xs font-bold text-red-700">{formError}</p>}

                <button
                  type="submit"
                  className="w-full rounded-xl bg-zinc-900 py-3 text-sm font-bold text-stone-100 shadow transition hover:bg-zinc-800 active:scale-[0.99] cursor-pointer"
                >
                  + Add Item to Current Order
                </button>
              </form>
            </div>

            {/* LIST AREA */}
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">Order Quantities</p>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {categoryOptions.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => handleSelectTopFilter(option)}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                        filter === option
                          ? 'bg-red-700 text-stone-100 shadow-sm'
                          : 'bg-stone-100 text-zinc-600 hover:bg-stone-200'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              {filter === 'Food' && (
                <div className="flex items-center gap-1.5 overflow-x-auto rounded-xl bg-stone-50 border border-stone-200 px-2.5 py-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mr-1 shrink-0">
                    Food Section:
                  </span>
                  {foodSubFilters.map((subOption) => (
                    <button
                      key={subOption}
                      type="button"
                      onClick={() => setSubFilter(subOption)}
                      className={`rounded-full px-2.5 py-1 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                        subFilter === subOption
                          ? 'bg-zinc-900 text-amber-300 shadow-sm'
                          : 'bg-white text-zinc-600 border border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {subOption}
                    </button>
                  ))}
                </div>
              )}

              {loadingInventory ? (
                <div className="rounded-2xl border border-stone-200 bg-stone-50 p-6 text-center text-sm font-semibold text-zinc-600">
                  Loading order items from Supabase...
                </div>
              ) : loadError ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 space-y-2">
                  <p className="font-bold">Could not load order items from Supabase</p>
                  <p className="text-xs">{loadError}</p>
                </div>
              ) : visibleItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-sm font-semibold text-zinc-500">
                  No matching items found in this filter.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {visibleItems.map((item) => {
                    const formattedCasePrice = formatPrice(item.casePrice)
                    const formattedPiecePrice = formatPrice(item.piecePrice)

                    return (
                      <article
                        key={item.id}
                        className="flex flex-col gap-3 rounded-2xl bg-zinc-900 p-3.5 text-stone-100 shadow-md border-l-4 border-red-700 sm:flex-row sm:items-center sm:justify-between"
                      >
                        {/* ITEM INFO */}
                        <div className="min-w-0 flex-1 text-center sm:text-left">
                          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                            {item.itemCode !== '' && item.itemCode !== null && (
                              <span className="rounded bg-stone-800 px-2 py-0.5 text-[10px] font-bold text-stone-300">
                                #{item.itemCode}
                              </span>
                            )}
                            <span className="rounded bg-red-950/80 border border-red-800/50 px-2 py-0.5 text-[10px] font-bold text-red-300">
                              {item.groupCategory}
                            </span>
                            {item.rawCategory && item.rawCategory.toLowerCase() !== item.groupCategory.toLowerCase() && (
                              <span className="rounded bg-zinc-800 px-2 py-0.5 text-[10px] font-semibold text-stone-400">
                                {item.rawCategory}
                              </span>
                            )}
                            {item.isPriority && (
                              <span className="rounded bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                Priority
                              </span>
                            )}
                          </div>

                          <h3 className="mt-1.5 text-base font-bold text-stone-100 truncate">{item.itemName}</h3>

                          {(formattedCasePrice || formattedPiecePrice) && (
                            <p className="mt-0.5 text-xs font-medium text-stone-400">
                              {formattedCasePrice && `Case: ${formattedCasePrice}`}
                              {formattedCasePrice && formattedPiecePrice && ' · '}
                              {formattedPiecePrice && `Piece: ${formattedPiecePrice}`}
                            </p>
                          )}
                        </div>

                        {/* FIXED 2-LANE COUNTER CONTROLS (Left = Case, Right = Piece) */}
                        <div className="grid grid-cols-2 gap-3 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t border-zinc-800 sm:border-t-0">
                          {/* LEFT LANE: CASE */}
                          <div className="flex flex-col items-center justify-center">
                            {item.canCountCase ? (
                              <div className="flex flex-col items-center gap-1">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                                  Case
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => updateItemCount(item.id, 'caseCount', -1)}
                                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-700 text-xl font-bold text-stone-100 shadow transition active:scale-90 hover:bg-red-800 cursor-pointer"
                                  >
                                    −
                                  </button>
                                  <div className="flex h-10 min-w-[44px] items-center justify-center rounded-xl bg-stone-100 px-2 text-zinc-900 shadow-inner">
                                    <span className="text-base font-black leading-none">{item.caseCount || 0}</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => updateItemCount(item.id, 'caseCount', 1)}
                                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-700 text-xl font-bold text-stone-100 shadow transition active:scale-90 hover:bg-red-800 cursor-pointer"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center gap-1 opacity-30 select-none">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                                  Case
                                </span>
                                <div className="flex h-10 w-[136px] items-center justify-center rounded-xl border border-dashed border-zinc-700 text-[11px] font-semibold text-zinc-500">
                                  —
                                </div>
                              </div>
                            )}
                          </div>

                          {/* RIGHT LANE: PIECE */}
                          <div className="flex flex-col items-center justify-center">
                            {item.canCountPiece ? (
                              <div className="flex flex-col items-center gap-1">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                                  Piece
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => updateItemCount(item.id, 'pieceCount', -1)}
                                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-700 text-xl font-bold text-stone-100 shadow transition active:scale-90 hover:bg-zinc-600 cursor-pointer"
                                  >
                                    −
                                  </button>
                                  <div className="flex h-10 min-w-[44px] items-center justify-center rounded-xl bg-stone-100 px-2 text-zinc-900 shadow-inner">
                                    <span className="text-base font-black leading-none">{item.pieceCount || 0}</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => updateItemCount(item.id, 'pieceCount', 1)}
                                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-700 text-xl font-bold text-stone-100 shadow transition active:scale-90 hover:bg-zinc-600 cursor-pointer"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center gap-1 opacity-30 select-none">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                                  Piece
                                </span>
                                <div className="flex h-10 w-[136px] items-center justify-center rounded-xl border border-dashed border-zinc-700 text-[11px] font-semibold text-zinc-500">
                                  —
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}

              {/* SAVE ORDER CTA */}
              <div className="pt-2">
                <button
                  type="button"
                  disabled={savingOrder}
                  onClick={handleSaveOrder}
                  className="w-full rounded-2xl bg-red-700 py-3.5 text-sm font-bold text-stone-100 shadow-md transition hover:bg-red-800 active:scale-[0.99] disabled:opacity-50 cursor-pointer"
                >
                  {savingOrder ? 'Saving Order to Supabase...' : 'Save Order to Supabase'}
                </button>
              </div>
            </div>
          </section>
        ) : (
          /* PAST ORDERS VIEW WITH 3-STATE TAP CYCLE */
          <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">Shared Database Log</p>
                <h2 className="text-base font-bold text-zinc-900">Past Orders</h2>
              </div>
              <button
                type="button"
                onClick={fetchPastOrders}
                className="rounded-xl border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-bold text-zinc-700 transition hover:bg-stone-100 cursor-pointer"
              >
                Refresh Orders
              </button>
            </div>

            {historyError && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 space-y-1">
                <p className="font-bold">Could not load past orders</p>
                <p className="text-xs">{historyError}</p>
              </div>
            )}

            {loadingHistory ? (
              <div className="rounded-2xl border border-stone-200 bg-stone-50 p-6 text-center text-sm font-semibold text-zinc-600">
                Loading past orders from Supabase...
              </div>
            ) : pastOrders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-sm font-semibold text-zinc-500">
                No saved orders in Supabase yet. Enter quantities on the Order List and save to see them here.
              </div>
            ) : (
              <div className="space-y-2.5">
                {pastOrders.map((order) => {
                  const isExpanded = expandedOrder === order.id
                  const needCount = order.items.filter((i) => i.status === 'need').length
                  const doneCount = order.items.filter((i) => i.status === 'done').length
                  const skippedCount = order.items.filter((i) => i.status === 'skipped').length

                  return (
                    <div
                      key={order.id}
                      className="rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-l-4 border-red-700 space-y-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => toggleOrder(order.id)}
                        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <div>
                          <h3 className="text-base font-bold text-stone-100">{order.label}</h3>
                          <p className="text-xs text-stone-400">
                            {formatTimestamp(order.timestamp)} · {needCount} need · {doneCount} grabbed · {skippedCount} skipped
                          </p>
                        </div>
                        <span className="text-xs font-bold text-amber-400 shrink-0">
                          {isExpanded ? 'Hide ▲' : 'Shop / Details ▼'}
                        </span>
                      </button>

                      {isExpanded && (
                        <div className="pt-2.5 border-t border-zinc-800 space-y-1.5">
                          <p className="text-[11px] text-stone-400">
                            Tap any item to cycle: Need → Grabbed → Skipped
                          </p>
                          <ul className="space-y-1.5 text-xs">
                            {order.items.map((item) => {
                              const badge = getStatusBadge(item.status)
                              const qtyLabel = [
                                item.caseCount > 0 ? `${item.caseCount} Case` : null,
                                item.pieceCount > 0 ? `${item.pieceCount} Piece` : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')

                              return (
                                <li key={item.id}>
                                  <button
                                    type="button"
                                    onClick={() => handleCycleLineItemStatus(order.id, item)}
                                    className={`w-full flex items-center justify-between gap-2 rounded-xl bg-zinc-800/80 px-3 py-2 text-left border-l-4 transition hover:bg-zinc-800 cursor-pointer ${badge.rowClass}`}
                                  >
                                    <span className={`font-semibold ${badge.textClass}`}>{item.itemName}</span>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <span className="font-bold text-stone-200">{qtyLabel}</span>
                                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.pillClass}`}>
                                        {badge.label}
                                      </span>
                                    </div>
                                  </button>
                                </li>
                              )
                            })}
                          </ul>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  )
}