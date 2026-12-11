"use client"

import { useState } from "react"
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core"
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import type { ExtractedReceipt, ExtractedLineItem } from "@/lib/interfaces"

interface ReceiptReviewProps {
  extracted: ExtractedReceipt
  imageUrl: string
  onSaved: () => void
  onDiscard: () => void
}

interface Correction {
  field: string
  originalValue: string
  correctedValue: string
}

interface SortableLineItem extends ExtractedLineItem {
  id: string
}

function ConfidenceBadge({ score }: { score: number }) {
  const label = score > 0.8 ? "High" : score >= 0.5 ? "Medium" : "Low"
  const color = score > 0.8
    ? "bg-green-100 text-green-800"
    : score >= 0.5
    ? "bg-yellow-100 text-yellow-800"
    : "bg-red-100 text-red-800"
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${color}`}>
      Confidence: {label} ({Math.round(score * 100)}%)
    </span>
  )
}

function detectChanges(
  original: ExtractedReceipt,
  edited: ExtractedReceipt
): Correction[] {
  const corrections: Correction[] = []
  const scalarFields = ["merchant", "date", "category", "subtotal", "tax", "tip", "total"] as const

  for (const field of scalarFields) {
    const orig = String(original[field] ?? "")
    const curr = String(edited[field] ?? "")
    if (orig !== curr) {
      corrections.push({ field, originalValue: orig, correctedValue: curr })
    }
  }

  const lineItemFields = ["name", "quantity", "price", "category"] as const
  for (let i = 0; i < Math.max(original.lineItems.length, edited.lineItems.length); i++) {
    const origItem = original.lineItems[i]
    const editedItem = edited.lineItems[i]
    if (!origItem || !editedItem) {
      // Item was added or removed — record as correction
      if (!origItem && editedItem) {
        corrections.push({ field: `lineItem.${i}.added`, originalValue: "", correctedValue: JSON.stringify(editedItem) })
      } else if (origItem && !editedItem) {
        corrections.push({ field: `lineItem.${i}.removed`, originalValue: JSON.stringify(origItem), correctedValue: "" })
      }
      continue
    }
    for (const key of lineItemFields) {
      const orig = String(origItem[key] ?? "")
      const curr = String(editedItem[key] ?? "")
      if (orig !== curr) {
        corrections.push({ field: `lineItem.${i}.${key}`, originalValue: orig, correctedValue: curr })
      }
    }
  }

  return corrections
}

interface SortableRowProps {
  item: SortableLineItem
  index: number
  correctedFields: Set<string>
  inputClass: (field: string) => string
  onChangeItem: (index: number, key: keyof ExtractedLineItem, value: string | number) => void
  onRemove: (index: number) => void
}

function SortableRow({ item, index, correctedFields, inputClass, onChangeItem, onRemove }: SortableRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <tr ref={setNodeRef} style={style}>
      {/* Drag handle */}
      <td className="px-2 py-1.5 w-6 text-center cursor-grab text-gray-400 hover:text-gray-600 select-none" {...attributes} {...listeners}>
        ⋮⋮
      </td>
      <td className="px-2 py-1.5">
        <input
          className={inputClass(`lineItem.${index}.name`)}
          value={item.name}
          onChange={(e) => onChangeItem(index, "name", e.target.value)}
        />
      </td>
      <td className="px-2 py-1.5">
        <input
          className={`${inputClass(`lineItem.${index}.quantity`)} w-20`}
          type="number"
          step="1"
          value={item.quantity}
          onChange={(e) => onChangeItem(index, "quantity", parseFloat(e.target.value))}
        />
      </td>
      <td className="px-2 py-1.5">
        <input
          className={`${inputClass(`lineItem.${index}.price`)} w-24`}
          type="number"
          step="0.01"
          value={item.price}
          onChange={(e) => onChangeItem(index, "price", parseFloat(e.target.value))}
        />
      </td>
      <td className="px-2 py-1.5 text-sm text-gray-700 whitespace-nowrap">
        ${((item.quantity ?? 1) * (item.price ?? 0)).toFixed(2)}
      </td>
      <td className="px-2 py-1.5">
        <input
          className={inputClass(`lineItem.${index}.category`)}
          value={item.category}
          onChange={(e) => onChangeItem(index, "category", e.target.value)}
        />
      </td>
      {/* Delete button */}
      <td className="px-2 py-1.5 w-8 text-center">
        <button
          onClick={() => onRemove(index)}
          className="text-red-400 hover:text-red-600 font-bold text-base leading-none"
          title="Remove item"
        >
          ×
        </button>
      </td>
    </tr>
  )
}

export default function ReceiptReview({ extracted, imageUrl, onSaved, onDiscard }: ReceiptReviewProps) {
  const [form, setForm] = useState<ExtractedReceipt>({ ...extracted })
  const [lineItems, setLineItems] = useState<SortableLineItem[]>(
    extracted.lineItems.map((li, i) => ({ ...li, id: `item-${i}` }))
  )
  const [nextId, setNextId] = useState(extracted.lineItems.length)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sensors = useSensors(useSensor(PointerSensor))

  const plainItems = lineItems.map(({ id: _id, ...rest }) => rest as ExtractedLineItem)
  const corrections = detectChanges(extracted, { ...form, lineItems: plainItems })
  const correctedFields = new Set(corrections.map((c) => c.field))

  function setField<K extends keyof ExtractedReceipt>(key: K, value: ExtractedReceipt[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function setLineItem(index: number, key: keyof ExtractedLineItem, value: string | number) {
    setLineItems((prev) => {
      const next = [...prev]
      next[index] = { ...next[index], [key]: value }
      return next
    })
  }

  // Private helper: reorder items using dnd indices
  function reorderItems(items: SortableLineItem[], fromIndex: number, toIndex: number): SortableLineItem[] {
    return arrayMove(items, fromIndex, toIndex)
  }

  // Private helper: remove item at index
  function removeItem(index: number) {
    setLineItems((prev) => prev.filter((_, i) => i !== index))
  }

  // Private helper: add a new blank item
  function addEmptyItem() {
    const newItem: SortableLineItem = {
      id: `item-${nextId}`,
      name: "",
      quantity: 1,
      price: 0,
      category: "",
    }
    setNextId((n) => n + 1)
    setLineItems((prev) => [...prev, newItem])
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    setLineItems((prev) => {
      const oldIndex = prev.findIndex((item) => item.id === active.id)
      const newIndex = prev.findIndex((item) => item.id === over.id)
      return reorderItems(prev, oldIndex, newIndex)
    })
  }

  async function handleSave() {
    setSaving(true)
    setError(null)
    try {
      const finalReceipt: ExtractedReceipt = { ...form, lineItems: plainItems, imageBase64: imageUrl }

      const receiptRes = await fetch("/api/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(finalReceipt),
      })
      if (!receiptRes.ok) {
        const data = await receiptRes.json()
        throw new Error(data.error ?? "Failed to save receipt")
      }
      const savedReceipt = await receiptRes.json() as { id: string }

      const finalCorrections = detectChanges(extracted, finalReceipt)
      console.log("[ReceiptReview] receiptId:", savedReceipt.id, "corrections to save:", finalCorrections.length)
      if (finalCorrections.length > 0) {
        const corrRes = await fetch("/api/corrections", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ receiptId: savedReceipt.id, corrections: finalCorrections }),
        })
        if (!corrRes.ok) {
          const errData = await corrRes.json().catch(() => ({}))
          console.error("[ReceiptReview] corrections POST failed:", corrRes.status, errData)
        }
      }

      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed")
    } finally {
      setSaving(false)
    }
  }

  const baseInputClass = "w-full border rounded-md px-3 py-1.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
  const labelClass = "block text-xs font-medium text-gray-600 mb-1"

  function inputClass(field: string) {
    return correctedFields.has(field)
      ? `${baseInputClass} border-yellow-400 bg-yellow-50`
      : `${baseInputClass} border-gray-300`
  }

  return (
    <div className="w-full max-w-5xl mx-auto">
      <div className="flex flex-col md:flex-row gap-6 items-start">
        {/* Left column: receipt image */}
        <div className="w-full md:w-80 md:flex-shrink-0 md:sticky md:top-6">
          <p className="text-xs font-medium text-gray-500 mb-2 uppercase tracking-wide">Original Receipt</p>
          <div className="overflow-y-auto max-h-[80vh] rounded-xl border border-gray-200 bg-white shadow-sm">
            <img
              src={imageUrl}
              alt="Original receipt"
              className="w-full object-contain rounded-xl"
            />
          </div>
        </div>

        {/* Right column: form */}
        <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Review Extracted Receipt</h2>
            <ConfidenceBadge score={extracted.confidence} />
          </div>

          {corrections.length > 0 && (
            <p className="text-xs text-yellow-700 bg-yellow-50 border border-yellow-200 rounded-md px-3 py-2">
              {corrections.length} field{corrections.length > 1 ? "s" : ""} corrected — these will improve future extractions
            </p>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Merchant</label>
              <input
                className={inputClass("merchant")}
                value={form.merchant ?? ""}
                onChange={(e) => setField("merchant", e.target.value || null)}
              />
            </div>
            <div>
              <label className={labelClass}>Date</label>
              <input
                className={inputClass("date")}
                type="date"
                value={form.date ?? ""}
                onChange={(e) => setField("date", e.target.value || null)}
              />
            </div>
            <div>
              <label className={labelClass}>Category</label>
              <input
                className={inputClass("category")}
                value={form.category ?? ""}
                onChange={(e) => setField("category", e.target.value || null)}
              />
            </div>
            <div>
              <label className={labelClass}>Subtotal ($)</label>
              <input
                className={inputClass("subtotal")}
                type="number"
                step="0.01"
                value={form.subtotal ?? ""}
                onChange={(e) => setField("subtotal", e.target.value ? parseFloat(e.target.value) : null)}
              />
            </div>
            <div>
              <label className={labelClass}>Tax ($)</label>
              <input
                className={inputClass("tax")}
                type="number"
                step="0.01"
                value={form.tax ?? ""}
                onChange={(e) => setField("tax", e.target.value ? parseFloat(e.target.value) : null)}
              />
            </div>
            <div>
              <label className={labelClass}>Tip ($)</label>
              <input
                className={inputClass("tip")}
                type="number"
                step="0.01"
                value={form.tip ?? ""}
                onChange={(e) => setField("tip", e.target.value ? parseFloat(e.target.value) : null)}
              />
            </div>
            <div className="col-span-2">
              <label className={labelClass}>Total ($)</label>
              <input
                className={inputClass("total")}
                type="number"
                step="0.01"
                value={form.total ?? ""}
                onChange={(e) => setField("total", e.target.value ? parseFloat(e.target.value) : null)}
              />
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-gray-700 mb-2">Line Items</h3>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={lineItems.map((li) => li.id)} strategy={verticalListSortingStrategy}>
                <div className="overflow-x-auto rounded-lg border border-gray-200">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-2 py-2 w-6"></th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Name</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Qty</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Unit Price</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Total</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Category</th>
                        <th className="px-2 py-2 w-8"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {lineItems.map((item, i) => (
                        <SortableRow
                          key={item.id}
                          item={item}
                          index={i}
                          correctedFields={correctedFields}
                          inputClass={inputClass}
                          onChangeItem={setLineItem}
                          onRemove={removeItem}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              </SortableContext>
            </DndContext>
            <div className="flex items-center justify-between mt-1.5">
              <button
                onClick={addEmptyItem}
                className="text-xs text-blue-600 hover:text-blue-800 font-medium"
              >
                + Add Item
              </button>
              <p className="text-xs text-gray-400">
                Total item(s): {lineItems.reduce((sum, item) => sum + item.quantity, 0)} &nbsp;|&nbsp; Sum: ${plainItems.reduce((sum, item) => sum + (item.quantity ?? 1) * (item.price ?? 0), 0).toFixed(2)}
              </p>
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-600">{error}</p>
          )}

          <div className="flex gap-3 pt-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-medium py-2 px-4 rounded-lg transition-colors"
            >
              {saving ? "Saving..." : "Save Receipt"}
            </button>
            <button
              onClick={onDiscard}
              disabled={saving}
              className="flex-1 bg-gray-100 hover:bg-gray-200 disabled:opacity-50 text-gray-700 font-medium py-2 px-4 rounded-lg transition-colors"
            >
              Discard
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
