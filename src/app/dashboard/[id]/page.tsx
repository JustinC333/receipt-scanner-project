"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import type { ExtractedReceipt, ExtractedLineItem } from "@/lib/interfaces"

interface Correction {
  field: string
  originalValue: string
  correctedValue: string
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
    if (!origItem || !editedItem) continue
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

type ReceiptWithMeta = ExtractedReceipt & { id: string; imagePath: string }

export default function ReceiptDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()

  const [receipt, setReceipt] = useState<ReceiptWithMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<ExtractedReceipt | null>(null)
  const [lineItems, setLineItems] = useState<ExtractedLineItem[]>([])
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/receipts/${id}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        setReceipt(data as ReceiptWithMeta)
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [id])

  function startEdit() {
    if (!receipt) return
    setForm({ ...receipt })
    setLineItems(receipt.lineItems.map((li) => ({ ...li })))
    setEditing(true)
    setSaveError(null)
  }

  function cancelEdit() {
    setEditing(false)
    setForm(null)
    setSaveError(null)
  }

  function setField<K extends keyof ExtractedReceipt>(key: K, value: ExtractedReceipt[K]) {
    setForm((prev) => prev ? { ...prev, [key]: value } : prev)
  }

  function setLineItem(index: number, key: keyof ExtractedLineItem, value: string | number) {
    setLineItems((prev) => {
      const next = [...prev]
      next[index] = { ...next[index], [key]: value }
      return next
    })
  }

  async function handleSave() {
    if (!form || !receipt) return
    setSaving(true)
    setSaveError(null)
    try {
      const updated: ExtractedReceipt = { ...form, lineItems }
      const res = await fetch(`/api/receipts/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error ?? "Failed to save")
      }
      const saved = await res.json() as ReceiptWithMeta

      const corrections = detectChanges(receipt, updated)
      if (corrections.length > 0) {
        await fetch("/api/corrections", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ receiptId: id, corrections }),
        })
      }

      setReceipt({ ...saved, id, imagePath: receipt.imagePath })
      setEditing(false)
      setForm(null)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Save failed")
    } finally {
      setSaving(false)
    }
  }

  const baseInputClass = "w-full border rounded-md px-3 py-1.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
  const labelClass = "block text-xs font-medium text-gray-600 mb-1"

  const corrections = form && receipt ? detectChanges(receipt, { ...form, lineItems }) : []
  const correctedFields = new Set(corrections.map((c) => c.field))

  function inputClass(field: string) {
    return correctedFields.has(field)
      ? `${baseInputClass} border-yellow-400 bg-yellow-50`
      : `${baseInputClass} border-gray-300`
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (error || !receipt) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-red-600">{error ?? "Receipt not found"}</p>
        <button onClick={() => router.push("/dashboard")} className="text-sm text-blue-600 underline">
          Back to dashboard
        </button>
      </div>
    )
  }

  const display = editing && form ? form : receipt
  const displayLineItems = editing ? lineItems : receipt.lineItems

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="w-full max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => router.push("/dashboard")}
            className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>
          <div className="flex items-center gap-2">
            {!editing ? (
              <button
                onClick={startEdit}
                className="text-sm bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-1.5 rounded-lg transition-colors"
              >
                Edit
              </button>
            ) : (
              <>
                <button
                  onClick={cancelEdit}
                  disabled={saving}
                  className="text-sm bg-gray-100 hover:bg-gray-200 disabled:opacity-50 text-gray-700 font-medium px-4 py-1.5 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="text-sm bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-medium px-4 py-1.5 rounded-lg transition-colors"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Correction notice */}
        {editing && corrections.length > 0 && (
          <p className="text-xs text-yellow-700 bg-yellow-50 border border-yellow-200 rounded-md px-3 py-2">
            {corrections.length} field{corrections.length > 1 ? "s" : ""} corrected — these will improve future extractions
          </p>
        )}

        {/* Side-by-side layout */}
        <div className="flex flex-col md:flex-row gap-6 items-start">
          {/* Left column: original receipt image */}
          <div className="w-full md:w-80 md:flex-shrink-0 md:sticky md:top-6">
            <p className="text-xs font-medium text-gray-500 mb-2 uppercase tracking-wide">Original Receipt</p>
            {receipt.imageBase64 ? (
              <div className="overflow-y-auto max-h-[80vh] rounded-xl border border-gray-200 bg-white shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={receipt.imageBase64}
                  alt="Original receipt"
                  className="w-full object-contain rounded-xl"
                />
              </div>
            ) : (
              <div className="flex items-center justify-center rounded-xl border border-gray-200 bg-white shadow-sm h-48">
                <p className="text-sm text-gray-400">No image available</p>
              </div>
            )}
          </div>

          {/* Right column: details */}
          <div className="flex-1 space-y-6">
            {/* Main fields */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Receipt Details</h2>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Merchant</label>
                  {editing ? (
                    <input
                      className={inputClass("merchant")}
                      value={form?.merchant ?? ""}
                      onChange={(e) => setField("merchant", e.target.value || null)}
                    />
                  ) : (
                    <p className="text-sm text-gray-900">{display.merchant ?? <span className="text-gray-400">—</span>}</p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Date</label>
                  {editing ? (
                    <input
                      className={inputClass("date")}
                      type="date"
                      value={form?.date ?? ""}
                      onChange={(e) => setField("date", e.target.value || null)}
                    />
                  ) : (
                    <p className="text-sm text-gray-900">{display.date ?? <span className="text-gray-400">—</span>}</p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Category</label>
                  {editing ? (
                    <input
                      className={inputClass("category")}
                      value={form?.category ?? ""}
                      onChange={(e) => setField("category", e.target.value || null)}
                    />
                  ) : (
                    <p className="text-sm text-gray-900">{display.category ?? <span className="text-gray-400">—</span>}</p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Subtotal ($)</label>
                  {editing ? (
                    <input
                      className={inputClass("subtotal")}
                      type="number"
                      step="0.01"
                      value={form?.subtotal ?? ""}
                      onChange={(e) => setField("subtotal", e.target.value ? parseFloat(e.target.value) : null)}
                    />
                  ) : (
                    <p className="text-sm text-gray-900">{display.subtotal != null ? `$${display.subtotal.toFixed(2)}` : <span className="text-gray-400">—</span>}</p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Tax ($)</label>
                  {editing ? (
                    <input
                      className={inputClass("tax")}
                      type="number"
                      step="0.01"
                      value={form?.tax ?? ""}
                      onChange={(e) => setField("tax", e.target.value ? parseFloat(e.target.value) : null)}
                    />
                  ) : (
                    <p className="text-sm text-gray-900">{display.tax != null ? `$${display.tax.toFixed(2)}` : <span className="text-gray-400">—</span>}</p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Tip ($)</label>
                  {editing ? (
                    <input
                      className={inputClass("tip")}
                      type="number"
                      step="0.01"
                      value={form?.tip ?? ""}
                      onChange={(e) => setField("tip", e.target.value ? parseFloat(e.target.value) : null)}
                    />
                  ) : (
                    <p className="text-sm text-gray-900">{display.tip != null ? `$${display.tip.toFixed(2)}` : <span className="text-gray-400">—</span>}</p>
                  )}
                </div>
                <div className="col-span-2">
                  <label className={labelClass}>Total ($)</label>
                  {editing ? (
                    <input
                      className={inputClass("total")}
                      type="number"
                      step="0.01"
                      value={form?.total ?? ""}
                      onChange={(e) => setField("total", e.target.value ? parseFloat(e.target.value) : null)}
                    />
                  ) : (
                    <p className="text-sm font-semibold text-gray-900">{display.total != null ? `$${display.total.toFixed(2)}` : <span className="text-gray-400">—</span>}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Line items */}
            {displayLineItems.length > 0 && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <h3 className="text-sm font-semibold text-gray-700 mb-3">Line Items</h3>
                <div className="overflow-x-auto rounded-lg border border-gray-200">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Name</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Qty</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Price</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Category</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {displayLineItems.map((item, i) => (
                        <tr key={i}>
                          <td className="px-3 py-2">
                            {editing ? (
                              <input
                                className={inputClass(`lineItem.${i}.name`)}
                                value={lineItems[i]?.name ?? ""}
                                onChange={(e) => setLineItem(i, "name", e.target.value)}
                              />
                            ) : (
                              <span className="text-gray-900">{item.name}</span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {editing ? (
                              <input
                                className={`${inputClass(`lineItem.${i}.quantity`)} w-20`}
                                type="number"
                                step="1"
                                value={lineItems[i]?.quantity ?? ""}
                                onChange={(e) => setLineItem(i, "quantity", parseFloat(e.target.value))}
                              />
                            ) : (
                              <span className="text-gray-700">{item.quantity}</span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {editing ? (
                              <input
                                className={`${inputClass(`lineItem.${i}.price`)} w-24`}
                                type="number"
                                step="0.01"
                                value={lineItems[i]?.price ?? ""}
                                onChange={(e) => setLineItem(i, "price", parseFloat(e.target.value))}
                              />
                            ) : (
                              <span className="text-gray-700 font-mono">${item.price.toFixed(2)}</span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {editing ? (
                              <input
                                className={inputClass(`lineItem.${i}.category`)}
                                value={lineItems[i]?.category ?? ""}
                                onChange={(e) => setLineItem(i, "category", e.target.value)}
                              />
                            ) : (
                              <span className="text-gray-500 text-xs">{item.category}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-gray-400 text-right mt-1.5">
                  Total item(s): {displayLineItems.length} &nbsp;|&nbsp; Sum: ${displayLineItems.reduce((sum, item) => sum + (item.price ?? 0), 0).toFixed(2)}
                </p>
              </div>
            )}

            {saveError && (
              <p className="text-sm text-red-600">{saveError}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
