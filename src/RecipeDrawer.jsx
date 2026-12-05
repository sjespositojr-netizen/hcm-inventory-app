import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

function formatScaledQty(rawQty, multiplier = 1) {
  const num = Number(rawQty)
  if (Number.isNaN(num)) return rawQty ?? ''
  const scaled = num * (Number(multiplier) || 1)
  return Number(scaled.toFixed(2)).toString()
}

function splitLines(text) {
  if (!text || typeof text !== 'string') return []
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

function getCheckStorageKey(prepItemId, batchMultiplier) {
  if (!prepItemId) return null
  return `hcm_recipe_checks_${prepItemId}_${Number(batchMultiplier) || 1}`
}

export default function RecipeDrawer({
  isOpen,
  onClose,
  inventoryId,
  itemName,
  batchMultiplier = 1,
  prepItemId = null,
  prepItemStatus = 'need',
  onCompletePrep,
}) {
  const [recipes, setRecipes] = useState([])
  const [selectedRecipeId, setSelectedRecipeId] = useState(null)
  const [ingredients, setIngredients] = useState([])
  const [checkedIngredientIds, setCheckedIngredientIds] = useState(() => new Set())
  const [loading, setLoading] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const storageKey = getCheckStorageKey(prepItemId, batchMultiplier)

  useEffect(() => {
    if (!storageKey) return
    if (prepItemStatus === 'done') {
      try {
        window.localStorage.removeItem(storageKey)
      } catch (err) {
        console.warn('Could not clear recipe check-offs:', err)
      }
      setCheckedIngredientIds(new Set())
    }
  }, [storageKey, prepItemStatus])

  useEffect(() => {
    if (!isOpen) return

    if (!storageKey || prepItemStatus === 'done') {
      setCheckedIngredientIds(new Set())
      return
    }

    try {
      const raw = window.localStorage.getItem(storageKey)
      if (!raw) {
        setCheckedIngredientIds(new Set())
        return
      }
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        setCheckedIngredientIds(new Set(parsed.map(String)))
      } else {
        setCheckedIngredientIds(new Set())
      }
    } catch (err) {
      console.warn('Could not read saved recipe check-offs:', err)
      setCheckedIngredientIds(new Set())
    }
  }, [isOpen, storageKey, prepItemStatus])

  const toggleIngredientCheck = (ingredientId) => {
    const idKey = String(ingredientId)
    setCheckedIngredientIds((prev) => {
      const next = new Set(prev)
      if (next.has(idKey)) {
        next.delete(idKey)
      } else {
        next.add(idKey)
      }

      if (storageKey) {
        try {
          if (next.size === 0) {
            window.localStorage.removeItem(storageKey)
          } else {
            window.localStorage.setItem(storageKey, JSON.stringify([...next]))
          }
        } catch (err) {
          console.warn('Could not save recipe check-offs:', err)
        }
      }

      return next
    })
  }

  useEffect(() => {
    if (!isOpen || !inventoryId) {
      setRecipes([])
      setSelectedRecipeId(null)
      setIngredients([])
      setErrorMsg('')
      return
    }

    let cancelled = false

    async function loadRecipeForInventory() {
      setLoading(true)
      setErrorMsg('')
      setRecipes([])
      setSelectedRecipeId(null)
      setIngredients([])

      try {
        let { data: matchedRecipes, error: recErr } = await supabase
          .from('recipes')
          .select(
            'id, name, recipe_type, output_inventory_id, yield_qty, yield_unit, station, procedure, assembly_steps, cook_notes, allergens, is_active'
          )
          .eq('output_inventory_id', inventoryId)
          .or('is_active.eq.true,is_active.is.null')
          .order('id', { ascending: true })

        if (recErr) throw new Error(recErr.message)

        if (!matchedRecipes || matchedRecipes.length === 0) {
          const { data: itemRefs, error: refErr } = await supabase
            .from('recipe_items')
            .select('recipe_id')
            .eq('inventory_id', inventoryId)

          if (refErr) throw new Error(refErr.message)

          const recipeIds = [...new Set((itemRefs || []).map((r) => r.recipe_id).filter(Boolean))]
          if (recipeIds.length > 0) {
            const { data: fallbackRecipes, error: fbErr } = await supabase
              .from('recipes')
              .select(
                'id, name, recipe_type, output_inventory_id, yield_qty, yield_unit, station, procedure, assembly_steps, cook_notes, allergens, is_active'
              )
              .in('id', recipeIds)
              .or('is_active.eq.true,is_active.is.null')
              .order('id', { ascending: true })

            if (fbErr) throw new Error(fbErr.message)
            matchedRecipes = fallbackRecipes || []
          }
        }

        if (cancelled) return

        setRecipes(matchedRecipes || [])
        if (matchedRecipes && matchedRecipes.length > 0) {
          setSelectedRecipeId(matchedRecipes[0].id)
        }
      } catch (err) {
        if (!cancelled) {
          console.error('RecipeDrawer load error:', err)
          setErrorMsg(err.message || 'Could not load recipe details.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadRecipeForInventory()

    return () => {
      cancelled = true
    }
  }, [isOpen, inventoryId])

  useEffect(() => {
    if (!isOpen || !selectedRecipeId) {
      setIngredients([])
      return
    }

    let cancelled = false

    async function loadIngredients() {
      try {
        const { data: rows, error: rowsErr } = await supabase
          .from('recipe_items')
          .select('id, recipe_id, inventory_id, qty, unit, step_order, is_guest_visible, line_notes')
          .eq('recipe_id', selectedRecipeId)
          .order('step_order', { ascending: true, nullsFirst: false })
          .order('id', { ascending: true })

        if (rowsErr) throw new Error(rowsErr.message)

        const invIds = [...new Set((rows || []).map((r) => r.inventory_id).filter(Boolean))]
        let invNameMap = new Map()

        if (invIds.length > 0) {
          const { data: invRows, error: invErr } = await supabase
            .from('inventory')
            .select('id, name')
            .in('id', invIds)

          if (invErr) throw new Error(invErr.message)
          invNameMap = new Map((invRows || []).map((inv) => [inv.id, inv.name]))
        }

        if (cancelled) return

        const enriched = (rows || []).map((row) => ({
          ...row,
          ingredientName: invNameMap.get(row.inventory_id) || `Inventory #${row.inventory_id}`,
        }))

        setIngredients(enriched)
      } catch (err) {
        if (!cancelled) {
          console.error('RecipeDrawer ingredients error:', err)
          setErrorMsg(err.message || 'Could not load ingredients.')
        }
      }
    }

    loadIngredients()

    return () => {
      cancelled = true
    }
  }, [isOpen, selectedRecipeId])

  if (!isOpen) return null

  const activeRecipe =
    recipes.find((r) => r.id === selectedRecipeId) || recipes[0] || null

  const procedureLines = splitLines(activeRecipe?.procedure)
  const assemblyLines = splitLines(activeRecipe?.assembly_steps)
  const allergenList = Array.isArray(activeRecipe?.allergens)
    ? activeRecipe.allergens.filter(Boolean)
    : []

  const checkedCount = ingredients.filter((row) =>
    checkedIngredientIds.has(String(row.id))
  ).length
  const allIngredientsChecked =
    ingredients.length > 0 && checkedCount === ingredients.length

  const handleFinishRecipePrep = async () => {
    if (!allIngredientsChecked || !onCompletePrep || finishing) return
    setFinishing(true)
    try {
      await onCompletePrep(prepItemId)
      if (storageKey) {
        try {
          window.localStorage.removeItem(storageKey)
        } catch (err) {
          console.warn('Could not clear recipe check-offs on complete:', err)
        }
      }
      setCheckedIngredientIds(new Set())
      onClose()
    } finally {
      setFinishing(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/75 backdrop-blur-[1px]">
      <div className="relative flex h-full w-full max-w-lg flex-col bg-stone-100 text-stone-800 shadow-2xl border-l-4 border-red-700">
        {/* Drawer Header */}
        <header className="bg-zinc-900 px-4 py-4 text-stone-100 border-b-4 border-red-700">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-red-500">
                Prep Recipe &amp; Spec · {batchMultiplier}x Batch
              </p>
              <h2 className="mt-0.5 text-xl font-bold tracking-wide truncate">
                {activeRecipe?.name || itemName || 'Recipe Spec'}
              </h2>
              {activeRecipe && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {activeRecipe.station && (
                    <span className="rounded bg-zinc-800 border border-zinc-700 px-2 py-0.5 text-[10px] font-bold text-stone-300">
                      {activeRecipe.station}
                    </span>
                  )}
                  {activeRecipe.recipe_type && (
                    <span className="rounded bg-red-950/80 border border-red-800/50 px-2 py-0.5 text-[10px] font-bold text-red-300">
                      {activeRecipe.recipe_type}
                    </span>
                  )}
                  {activeRecipe.yield_qty && (
                    <span className="rounded bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                      Yield: {formatScaledQty(activeRecipe.yield_qty, batchMultiplier)}{' '}
                      {activeRecipe.yield_unit || ''}
                    </span>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-xl border border-zinc-700 bg-zinc-800 px-3.5 py-2 text-xs font-bold text-stone-200 transition hover:bg-zinc-700 cursor-pointer"
            >
              Close
            </button>
          </div>
        </header>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {recipes.length > 1 && (
            <div className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-sm space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                Multiple Recipes Match This Item
              </p>
              <div className="flex flex-wrap gap-1.5">
                {recipes.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => setSelectedRecipeId(rec.id)}
                    className={[
                      'rounded-full px-3 py-1.5 text-xs font-bold transition-all cursor-pointer',
                      rec.id === activeRecipe?.id
                        ? 'bg-red-700 text-stone-100 shadow-sm'
                        : 'bg-stone-100 text-zinc-700 hover:bg-stone-200',
                    ].join(' ')}
                  >
                    {rec.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-sm font-semibold text-zinc-600 shadow-sm">
              Loading recipe &amp; scaled ingredients from Supabase...
            </div>
          ) : errorMsg ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 space-y-1 shadow-sm">
              <p className="font-bold">Could not load recipe</p>
              <p className="text-xs">{errorMsg}</p>
            </div>
          ) : !activeRecipe ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-1.5 shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                Inventory / Portion Prep
              </p>
              <p className="text-sm font-bold text-zinc-900">No recipe linked to this prep item</p>
              <p className="text-xs text-stone-600">
                This item is tracked directly as an inventory or portion prep item rather than a
                multi-ingredient recipe.
              </p>
            </div>
          ) : (
            <>
              {/* Allergens Banner */}
              {allergenList.length > 0 && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 shadow-sm">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-900">
                    Allergens
                  </p>
                  <p className="text-xs font-bold text-amber-950 mt-0.5">
                    {allergenList.join(', ')}
                  </p>
                </div>
              )}

              {/* Scaled Ingredients */}
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                      Tap Amount to Check Off
                    </p>
                    <h3 className="text-sm font-bold text-zinc-900">
                      Ingredients ({batchMultiplier}x)
                    </h3>
                  </div>
                  <span className="rounded-full bg-stone-100 border border-stone-300 px-3 py-1 text-xs font-bold text-zinc-700">
                    {checkedCount}/{ingredients.length} checked
                  </span>
                </div>

                {ingredients.length === 0 ? (
                  <p className="text-xs text-stone-500 italic">
                    No recipe_items rows found for this recipe yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {ingredients.map((line) => {
                      const isChecked = checkedIngredientIds.has(String(line.id))

                      return (
                        <div
                          key={line.id}
                          className={[
                            'flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3 border-l-4 shadow-sm transition',
                            isChecked
                              ? 'bg-zinc-900/60 border-emerald-500 text-stone-400 opacity-75'
                              : 'bg-zinc-900 border-red-700 text-stone-100',
                          ].join(' ')}
                        >
                          <div className="min-w-0 flex-1">
                            <p
                              className={[
                                'text-sm font-bold truncate',
                                isChecked ? 'line-through text-stone-400' : 'text-stone-100',
                              ].join(' ')}
                            >
                              {line.ingredientName}
                            </p>
                            {line.line_notes && (
                              <p className="text-xs text-stone-400 mt-0.5">{line.line_notes}</p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleIngredientCheck(line.id)}
                            aria-pressed={isChecked}
                            className={[
                              'shrink-0 rounded-xl px-3 py-1.5 text-xs font-black transition cursor-pointer',
                              isChecked
                                ? 'bg-emerald-500 text-zinc-950 border border-emerald-400'
                                : 'bg-stone-100 text-zinc-900 hover:bg-amber-200 shadow-inner',
                            ].join(' ')}
                          >
                            {isChecked ? '✓ ' : ''}
                            {formatScaledQty(line.qty, batchMultiplier)} {line.unit || ''}
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}

                {allIngredientsChecked && prepItemId && onCompletePrep && (
                  <div className="pt-2 border-t border-stone-200 space-y-2">
                    <p className="text-xs font-semibold text-emerald-800">
                      All ingredients checked off for this batch.
                    </p>
                    <button
                      type="button"
                      disabled={finishing}
                      onClick={handleFinishRecipePrep}
                      className="w-full rounded-2xl bg-emerald-700 py-3.5 text-sm font-bold text-stone-100 shadow-md transition hover:bg-emerald-800 active:scale-[0.99] disabled:opacity-50 cursor-pointer"
                    >
                      {finishing ? 'Marking Done...' : 'Finish Recipe Prep'}
                    </button>
                  </div>
                )}
              </section>

              {/* Procedure Steps */}
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
                <div className="border-b border-stone-200 pb-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                    Execution
                  </p>
                  <h3 className="text-sm font-bold text-zinc-900">Procedure</h3>
                </div>

                {procedureLines.length > 0 ? (
                  <div className="space-y-2 text-sm text-zinc-800 leading-relaxed">
                    {procedureLines.map((step, idx) => (
                      <p
                        key={idx}
                        className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 font-medium text-zinc-800"
                      >
                        {step}
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-stone-500 italic">
                    No procedure text entered yet for this recipe.
                  </p>
                )}
              </section>

              {/* Optional Assembly Steps / Cook Notes */}
              {(assemblyLines.length > 0 || activeRecipe.cook_notes) && (
                <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-2.5">
                  <div className="border-b border-stone-200 pb-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                      Additional Specs
                    </p>
                    <h3 className="text-sm font-bold text-zinc-900">Notes &amp; Assembly</h3>
                  </div>

                  {assemblyLines.map((line, idx) => (
                    <p
                      key={idx}
                      className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs text-zinc-700 leading-relaxed"
                    >
                      {line}
                    </p>
                  ))}

                  {activeRecipe.cook_notes && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                      <span className="font-bold">Cook Note:</span> {activeRecipe.cook_notes}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}