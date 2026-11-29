import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

function formatPrice(value) {
  const num = Number(value)
  if (value === null || value === undefined || value === '' || Number.isNaN(num)) return null
  return `$${num.toFixed(2)}`
}

function ReviewItemCard({ item, onSave, saving }) {
  const [form, setForm] = useState({
    name: item.name || '',
    vendor_sku: item.vendor_sku || '',
    category: item.category || 'Food',
    canonical: Boolean(item.canonical),
    force_case: Boolean(item.force_case),
    is_priority: Boolean(item.is_priority),
    is_active: item.is_active ?? true,
    sort_order: item.sort_order ?? '',
  })

  const formattedCasePrice = formatPrice(item.case_price)
  const formattedPiecePrice = formatPrice(item.piece_price)

  const handleSubmit = (e) => {
    e.preventDefault()
    onSave(item, form)
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-l-4 border-amber-500 space-y-3"
    >
      {/* RECEIPT METADATA */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-400">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-stone-800 px-2 py-0.5 font-bold text-stone-200">
            SKU: {item.vendor_sku || 'None'}
          </span>
          {item.preferred_vendor && (
            <span className="rounded bg-zinc-800 px-2 py-0.5 font-semibold text-stone-300">
              {item.preferred_vendor}
            </span>
          )}
        </div>

        {(formattedCasePrice || formattedPiecePrice) && (
          <span className="font-semibold text-stone-300">
            {formattedCasePrice && `Case: ${formattedCasePrice}`}
            {formattedCasePrice && formattedPiecePrice && ' · '}
            {formattedPiecePrice && `Piece: ${formattedPiecePrice}`}
          </span>
        )}
      </div>

      {item.receipt_name && (
        <p className="rounded-xl bg-zinc-800/80 px-3 py-2 text-xs text-stone-300">
          <span className="font-bold uppercase tracking-wider text-stone-400">Receipt: </span>
          {item.receipt_name}
        </p>
      )}

      {/* CORE TRIAGE FIELDS */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="space-y-1 sm:col-span-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Clean Item Name</span>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-stone-100 outline-none focus:border-amber-500"
          />
        </label>

        <label className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Vendor SKU</span>
          <input
            type="text"
            value={form.vendor_sku}
            onChange={(e) => setForm((prev) => ({ ...prev, vendor_sku: e.target.value }))}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-stone-100 outline-none focus:border-amber-500"
          />
        </label>

        <label className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Category</span>
          <select
            value={form.category}
            onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-stone-100 outline-none focus:border-amber-500"
          >
            <option value="Food">Food</option>
            <option value="Beverage">Beverage</option>
            <option value="Paper/Disposable">Paper/Disposable</option>
            <option value="Cleaning">Cleaning</option>
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Canonical</span>
          <select
            value={String(form.canonical)}
            onChange={(e) => setForm((prev) => ({ ...prev, canonical: e.target.value === 'true' }))}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-stone-100 outline-none focus:border-amber-500"
          >
            <option value="true">True (Show on Tally)</option>
            <option value="false">False (Hide from Tally)</option>
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Force Case</span>
          <select
            value={String(form.force_case)}
            onChange={(e) => setForm((prev) => ({ ...prev, force_case: e.target.value === 'true' }))}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-stone-100 outline-none focus:border-amber-500"
          >
            <option value="false">False</option>
            <option value="true">True</option>
          </select>
        </label>
      </div>

      {/* SECONDARY FLAGS & SAVE */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-stone-300">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_priority}
              onChange={(e) => setForm((prev) => ({ ...prev, is_priority: e.target.checked }))}
              className="h-4 w-4 rounded accent-amber-500"
            />
            Priority
          </label>

          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((prev) => ({ ...prev, is_active: e.target.checked }))}
              className="h-4 w-4 rounded accent-amber-500"
            />
            Active
          </label>

          <label className="flex items-center gap-1.5">
            <span className="text-stone-400">Sort #:</span>
            <input
              type="number"
              inputMode="numeric"
              value={form.sort_order}
              onChange={(e) => setForm((prev) => ({ ...prev, sort_order: e.target.value }))}
              placeholder="—"
              className="w-20 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-stone-100 outline-none focus:border-amber-500"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-red-700 px-4 py-2 text-xs font-bold text-stone-100 shadow transition hover:bg-red-800 disabled:opacity-50 cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save & Clear Review'}
        </button>
      </div>
    </form>
  )
}

export default function ReviewQueue({ onQueueChange }) {
  const [reviewItems, setReviewItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')

  const fetchReviewItems = async () => {
    setLoading(true)
    setErrorMsg('')

    const { data, error } = await supabase
      .from('inventory')
      .select('*')
      .eq('needs_review', true)
      .order('id', { ascending: false })

    if (error) {
      console.error('Supabase review fetch error:', error)
      setErrorMsg(error.message || 'Could not load review queue from Supabase.')
      setLoading(false)
      return
    }

    const rows = data || []
    setReviewItems(rows)
    if (onQueueChange) onQueueChange(rows.length)
    setLoading(false)
  }

  useEffect(() => {
    fetchReviewItems()
  }, [])

  const handleSaveReviewItem = async (item, updates) => {
    setSavingId(item.id)
    setErrorMsg('')

    const payload = {
      name: updates.name.trim() || item.name,
      vendor_sku: updates.vendor_sku.trim() || null,
      category: updates.category || null,
      canonical: Boolean(updates.canonical),
      force_case: Boolean(updates.force_case),
      is_priority: Boolean(updates.is_priority),
      is_active: Boolean(updates.is_active),
      sort_order: updates.sort_order === '' ? null : Number(updates.sort_order),
      needs_review: false,
    }

    const { error } = await supabase.from('inventory').update(payload).eq('id', item.id)

    if (error) {
      console.error('Supabase review update error:', error)
      setErrorMsg(error.message || 'Could not update item in Supabase.')
      setSavingId(null)
      return
    }

    setSavingId(null)
    await fetchReviewItems()
  }

  return (
    <div className="w-full min-h-screen bg-stone-100 p-3 sm:p-6 text-stone-800">
      <div className="w-full max-w-3xl mx-auto space-y-4">
        {/* MATCHED HEADER */}
        <header className="rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-b-4 border-amber-500">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <img src="/icon-192.png" alt="Logo" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-amber-400">
                  Owner Triage
                </p>
                <h1 className="text-xl font-bold tracking-wide">SKU Review Queue</h1>
              </div>
            </div>

            <button
              type="button"
              onClick={fetchReviewItems}
              className="rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-bold text-stone-200 transition hover:bg-zinc-700 cursor-pointer"
            >
              Refresh Queue
            </button>
          </div>
        </header>

        {/* QUEUE LIST */}
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                Unverified Receipt Items
              </p>
              <h2 className="text-base font-bold text-zinc-900">Clean & Classify New SKUs</h2>
            </div>
            <span className="rounded-full bg-amber-500/15 border border-amber-500/40 px-3 py-1 text-xs font-bold text-amber-900">
              {reviewItems.length} waiting
            </span>
          </div>

          {errorMsg && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 space-y-1">
              <p className="font-bold">Database Error</p>
              <p className="text-xs">{errorMsg}</p>
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-6 text-center text-sm font-semibold text-zinc-600">
              Checking review queue...
            </div>
          ) : reviewItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-8 text-center space-y-1">
              <p className="text-sm font-bold text-zinc-800">All caught up!</p>
              <p className="text-xs text-zinc-500">
                No new receipt SKUs are waiting for review right now.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reviewItems.map((item) => (
                <ReviewItemCard
                  key={item.id}
                  item={item}
                  onSave={handleSaveReviewItem}
                  saving={savingId === item.id}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}