import React, { useMemo, useRef, useState } from 'react'
import { supabase } from './supabaseClient'

const DEFAULT_VENDOR = 'Restaurant Depot'
const IGNORED_SKUS = new Set(['116', '109'])
const FORCE_CASE_SKUS = new Set()
const SKU_ALIASES = {
  // 'VENDOR_VARIANT_SKU': 'CANONICAL_SKU',
}
const NON_ITEM_LABELS = new Set([
  'sub-total',
  'subtotal',
  'tax',
  'total',
  'balance',
  'previous balance',
])
const BULK_TOKENS = ['/', 'LB', 'GAL', 'CASE', 'CS']

function cleanPrice(rawVal) {
  if (rawVal === null || rawVal === undefined) return null
  const cleaned = String(rawVal).replace(/\$/g, '').replace(/,/g, '').trim()
  if (!cleaned) return null
  const parsed = Number(cleaned)
  return Number.isNaN(parsed) ? null : parsed
}

function cleanQty(rawVal) {
  if (rawVal === null || rawVal === undefined) return 0
  const cleaned = String(rawVal).replace(/,/g, '').trim()
  if (!cleaned) return 0
  const parsed = Number(cleaned)
  return Number.isNaN(parsed) ? 0 : parsed
}

function toFloatOrNull(val) {
  if (val === null || val === undefined || val === '') return null
  const parsed = Number(val)
  return Number.isNaN(parsed) ? null : parsed
}

function formatMoney(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '—'
  return `$${Number(val).toFixed(2)}`
}

function parseCsvRows(text) {
  const rows = []
  let currentRow = []
  let currentField = ''
  let inQuotes = false

  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i]
    const next = normalized[i + 1]

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"'
        i += 1
      } else if (ch === '"') {
        inQuotes = false
      } else {
        currentField += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      currentRow.push(currentField)
      currentField = ''
    } else if (ch === '\n') {
      currentRow.push(currentField)
      rows.push(currentRow)
      currentRow = []
      currentField = ''
    } else {
      currentField += ch
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField)
    rows.push(currentRow)
  }

  return rows
}

function parseReceiptText(csvText, existingBySku = {}) {
  const rows = parseCsvRows(csvText)
  const rawItems = []
  const warnings = []
  let currentInvoice = null
  let inInvoiceBlock = false

  for (const row of rows) {
    if (!row.some((cell) => String(cell || '').trim().length > 0)) {
      continue
    }

    const firstCell = String(row[0] || '').trim()

    if (firstCell.startsWith('Invoice:')) {
      currentInvoice = firstCell.replace('Invoice:', '').trim()
      inInvoiceBlock = true
      continue
    }

    if (!inInvoiceBlock) {
      continue
    }

    if (firstCell === 'UPC') {
      continue
    }

    if (row.length < 5) {
      continue
    }

    const rawSku = firstCell
    const description = String(row[1] || '').trim()
    const descLower = description.toLowerCase()

    if (
      !rawSku ||
      rawSku === '0' ||
      NON_ITEM_LABELS.has(descLower) ||
      descLower.startsWith('debit')
    ) {
      continue
    }

    if (IGNORED_SKUS.has(rawSku) || descLower.includes('bottle deposit')) {
      continue
    }

    const unitQty = cleanQty(row[2])
    const caseQty = cleanQty(row[3])
    const price = cleanPrice(row[4])

    if (price === null) {
      warnings.push(`Skipped SKU ${rawSku} (${description || 'No name'}): missing/invalid price`)
      continue
    }

    if (price < 0) {
      warnings.push(`Skipped negative adjustment ${rawSku} (${description}): $${price.toFixed(2)}`)
      continue
    }

    const canonicalSku = SKU_ALIASES[rawSku] || rawSku
    const existingRow = existingBySku[canonicalSku] || {}
    const dbForceCase = Boolean(existingRow.force_case)

    const descUpper = description.toUpperCase()
    const looksLikeCase = BULK_TOKENS.some((token) => descUpper.includes(token))

    const isCase =
      dbForceCase ||
      FORCE_CASE_SKUS.has(rawSku) ||
      caseQty > 0 ||
      (unitQty > 0 && looksLikeCase)

    rawItems.push({
      vendor_sku: canonicalSku,
      preferred_vendor: DEFAULT_VENDOR,
      name: description,
      case_price: isCase ? price : null,
      piece_price: isCase ? null : price,
      invoice: currentInvoice,
    })
  }

  const dedupedBySku = new Map()
  for (const item of rawItems) {
    const sku = item.vendor_sku
    if (dedupedBySku.has(sku)) {
      const prev = dedupedBySku.get(sku)
      dedupedBySku.set(sku, {
        ...item,
        case_price: item.case_price !== null ? item.case_price : prev.case_price,
        piece_price: item.piece_price !== null ? item.piece_price : prev.piece_price,
      })
    } else {
      dedupedBySku.set(sku, item)
    }
  }

  return {
    stagedRows: Array.from(dedupedBySku.values()),
    warnings,
  }
}

function buildPreview(stagedRows, existingBySku) {
  const previewRows = []
  const upsertPayload = []
  let newCount = 0
  let updateCount = 0
  let sameCount = 0

  for (const item of stagedRows) {
    const sku = item.vendor_sku
    const newCase = item.case_price
    const newPiece = item.piece_price
    const current = existingBySku[sku]

    if (!current) {
      newCount += 1
      const payloadRow = {
        vendor_sku: sku,
        preferred_vendor: item.preferred_vendor,
        name: item.name,
        receipt_name: item.name,
        case_price: newCase,
        piece_price: newPiece,
        is_active: true,
        is_prep_item: false,
        canonical: false,
        needs_review: true,
      }
      upsertPayload.push(payloadRow)
      previewRows.push({
        type: 'NEW',
        sku,
        name: item.name,
        invoice: item.invoice,
        summary: newCase !== null ? `Case: ${formatMoney(newCase)}` : `Piece: ${formatMoney(newPiece)}`,
      })
      continue
    }

    const oldCase = toFloatOrNull(current.case_price)
    const oldPiece = toFloatOrNull(current.piece_price)

    const mergedCase = newCase !== null ? newCase : oldCase
    const mergedPiece = newPiece !== null ? newPiece : oldPiece

    const caseChanged = mergedCase !== oldCase
    const pieceChanged = mergedPiece !== oldPiece

    if (!caseChanged && !pieceChanged) {
      sameCount += 1
      previewRows.push({
        type: 'SAME',
        sku,
        name: current.name || item.name,
        invoice: item.invoice,
        summary: `Case: ${formatMoney(oldCase)} · Piece: ${formatMoney(oldPiece)}`,
      })
      continue
    }

    updateCount += 1
    const changes = []
    if (caseChanged) {
      changes.push(`Case ${formatMoney(oldCase)} → ${formatMoney(mergedCase)}`)
    }
    if (pieceChanged) {
      changes.push(`Piece ${formatMoney(oldPiece)} → ${formatMoney(mergedPiece)}`)
    }

    const updatedRow = {
      vendor_sku: sku,
      preferred_vendor: current.preferred_vendor || item.preferred_vendor,
      name: current.name || item.name,
      receipt_name: item.name,
      case_price: mergedCase,
      piece_price: mergedPiece,
      is_prep_item: current.is_prep_item !== null ? Boolean(current.is_prep_item) : false,
      is_active: current.is_active !== null ? Boolean(current.is_active) : true,
    }
    if (current.id !== null && current.id !== undefined) {
      updatedRow.id = current.id
    }
    upsertPayload.push(updatedRow)

    previewRows.push({
      type: 'UPDATE',
      sku,
      name: current.name || item.name,
      invoice: item.invoice,
      summary: changes.join(' · '),
    })
  }

  return {
    previewRows,
    upsertPayload,
    counts: { newCount, updateCount, sameCount },
  }
}

export default function ReceiptUploader({ onComplete }) {
  const fileInputRef = useRef(null)
  const [isDragging, setIsDragging] = useState(false)
  const [fileName, setFileName] = useState('')
  const [parsing, setParsing] = useState(false)
  const [pushing, setPushing] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [statusBanner, setStatusBanner] = useState('')
  const [warnings, setWarnings] = useState([])
  const [previewRows, setPreviewRows] = useState([])
  const [upsertPayload, setUpsertPayload] = useState([])
  const [counts, setCounts] = useState({ newCount: 0, updateCount: 0, sameCount: 0 })
  const [showUnchanged, setShowUnchanged] = useState(false)

  const handleProcessFile = async (file) => {
    if (!file) return

    setErrorMsg('')
    setStatusBanner('')
    setWarnings([])
    setPreviewRows([])
    setUpsertPayload([])
    setCounts({ newCount: 0, updateCount: 0, sameCount: 0 })
    setFileName(file.name)
    setParsing(true)

    try {
      const text = await file.text()

      const { data, error } = await supabase.from('inventory').select('*')
      if (error) {
        throw new Error(error.message || 'Could not load existing inventory from Supabase.')
      }

      const existingBySku = {}
      for (const row of data || []) {
        const skuKey = String(row.vendor_sku || '').trim()
        if (skuKey) {
          existingBySku[skuKey] = row
        }
      }

      const { stagedRows, warnings: parseWarnings } = parseReceiptText(text, existingBySku)
      setWarnings(parseWarnings)

      if (stagedRows.length === 0) {
        setErrorMsg('No valid item rows found after filtering this CSV.')
        setParsing(false)
        return
      }

      const built = buildPreview(stagedRows, existingBySku)
      setPreviewRows(built.previewRows)
      setUpsertPayload(built.upsertPayload)
      setCounts(built.counts)
    } catch (err) {
      console.error('Receipt parse error:', err)
      setErrorMsg(err.message || 'Failed to parse receipt CSV.')
    } finally {
      setParsing(false)
    }
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer?.files?.[0]
    if (file) {
      handleProcessFile(file)
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      handleProcessFile(file)
    }
    e.target.value = ''
  }

  const handlePushToSupabase = async () => {
    if (upsertPayload.length === 0) return

    setPushing(true)
    setErrorMsg('')
    setStatusBanner('')

    try {
      const newRows = upsertPayload.filter((row) => row.id === undefined)
      const updateRows = upsertPayload.filter((row) => row.id !== undefined)

      if (updateRows.length > 0) {
        const { error: updErr } = await supabase
          .from('inventory')
          .upsert(updateRows, { onConflict: 'vendor_sku' })
        if (updErr) {
          throw new Error(updErr.message || 'Failed updating existing items.')
        }
      }

      if (newRows.length > 0) {
        const { error: insErr } = await supabase
          .from('inventory')
          .upsert(newRows, { onConflict: 'vendor_sku' })
        if (insErr) {
          throw new Error(insErr.message || 'Failed inserting new review items.')
        }
      }

      setStatusBanner(
        `Pushed ${upsertPayload.length} item(s) (${counts.newCount} new to Review Queue, ${counts.updateCount} price updates). Receipt discarded.`
      )
      setPreviewRows([])
      setUpsertPayload([])
      setFileName('')
      setWarnings([])

      if (typeof onComplete === 'function') {
        await onComplete()
      }
    } catch (err) {
      console.error('Upsert error:', err)
      setErrorMsg(err.message || 'Could not push changes to Supabase.')
    } finally {
      setPushing(false)
    }
  }

  const handleDiscard = () => {
    setFileName('')
    setErrorMsg('')
    setStatusBanner('')
    setWarnings([])
    setPreviewRows([])
    setUpsertPayload([])
    setCounts({ newCount: 0, updateCount: 0, sameCount: 0 })
  }

  const visiblePreview = useMemo(() => {
    if (showUnchanged) return previewRows
    return previewRows.filter((row) => row.type !== 'SAME')
  }, [previewRows, showUnchanged])

  return (
    <div className="w-full min-h-screen bg-stone-100 p-3 sm:p-6 text-stone-800">
      <div className="w-full max-w-3xl mx-auto space-y-4">
        <header className="rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-b-4 border-red-700">
          <div className="flex items-center gap-4">
            <img
              src="/icon-192.png"
              alt="Hot Chicken Mama Logo"
              className="h-12 w-12 shrink-0 rounded-xl object-cover"
            />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-red-600">
                Receipt Ingestion
              </p>
              <h1 className="text-xl font-bold tracking-wide">CSV Receipt Uploader</h1>
            </div>
          </div>
        </header>

        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">
              Restaurant Depot CSV
            </p>
            <h2 className="text-base font-bold text-zinc-900">
              Drop a Receipt to Preview &amp; Sync Prices
            </h2>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={[
              'rounded-2xl border-2 border-dashed bg-zinc-900 p-6 text-center text-stone-100 transition cursor-pointer space-y-1.5',
              isDragging
                ? 'border-amber-400 bg-zinc-800'
                : 'border-zinc-700 hover:border-red-700 hover:bg-zinc-800/90',
            ].join(' ')}
          >
            <p className="text-sm font-bold text-stone-100">
              {parsing
                ? `Parsing ${fileName}...`
                : fileName
                  ? `Loaded: ${fileName}`
                  : 'Drag & drop a .csv receipt here, or tap to choose a file'}
            </p>
            <p className="text-xs text-stone-400">
              Updates existing SKU prices, routes unknown SKUs to Review Queue, and discards the file after push.
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-900">
              {errorMsg}
            </div>
          )}

          {statusBanner && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-900">
              {statusBanner}
            </div>
          )}

          {warnings.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 space-y-1">
              <p className="font-bold">Skipped / Skipped-Price Rows ({warnings.length})</p>
              {warnings.map((w, idx) => (
                <p key={idx} className="text-[11px]">
                  {w}
                </p>
              ))}
            </div>
          )}
        </section>

        {previewRows.length > 0 && (
          <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                  Dry-Run Preview
                </p>
                <h2 className="text-base font-bold text-zinc-900">
                  {counts.newCount} New · {counts.updateCount} Price Updates · {counts.sameCount} Unchanged
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowUnchanged((prev) => !prev)}
                className="rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-bold text-stone-200 hover:bg-zinc-800 cursor-pointer"
              >
                {showUnchanged ? 'Hide Unchanged' : `Show Unchanged (${counts.sameCount})`}
              </button>
            </div>

            {visiblePreview.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-5 text-center text-xs font-semibold text-zinc-500">
                All parsed items already match current database prices. Nothing new to push.
              </div>
            ) : (
              <div className="space-y-2.5">
                {visiblePreview.map((row, idx) => (
                  <div
                    key={`${row.sku}-${idx}`}
                    className={[
                      'flex items-center justify-between gap-3 rounded-2xl bg-zinc-900 p-3.5 text-stone-100 shadow-md border-l-4',
                      row.type === 'NEW'
                        ? 'border-amber-500'
                        : row.type === 'UPDATE'
                          ? 'border-emerald-500'
                          : 'border-zinc-700 opacity-75',
                    ].join(' ')}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={[
                            'rounded px-2 py-0.5 text-[10px] font-black uppercase tracking-wider',
                            row.type === 'NEW'
                              ? 'bg-amber-500/20 border border-amber-400/40 text-amber-300'
                              : row.type === 'UPDATE'
                                ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300'
                                : 'bg-zinc-800 text-stone-400',
                          ].join(' ')}
                        >
                          {row.type}
                        </span>
                        <span className="text-xs font-mono text-stone-400">#{row.sku}</span>
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-stone-100 truncate">{row.name}</p>
                    </div>

                    <span className="shrink-0 text-xs font-bold text-amber-300">{row.summary}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-2 pt-3 border-t border-stone-200 sm:flex-row">
              <button
                type="button"
                disabled={pushing || upsertPayload.length === 0}
                onClick={handlePushToSupabase}
                className="flex-1 rounded-xl bg-red-700 py-3 text-sm font-bold text-stone-100 shadow transition hover:bg-red-800 disabled:opacity-40 cursor-pointer"
              >
                {pushing
                  ? 'Pushing to Supabase...'
                  : `Push ${upsertPayload.length} Change(s) to Inventory`}
              </button>
              <button
                type="button"
                disabled={pushing}
                onClick={handleDiscard}
                className="rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm font-bold text-stone-200 transition hover:bg-zinc-800 cursor-pointer"
              >
                Discard CSV
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}