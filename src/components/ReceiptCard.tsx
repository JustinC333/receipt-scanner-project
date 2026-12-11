"use client"

import { useState } from "react"
import Link from "next/link"
import type { ExtractedReceipt } from "@/lib/interfaces"

const BADGE_CLASSES: Record<string, string> = {
  groceries: "bg-green-100 text-green-800",
  electronics: "bg-blue-100 text-blue-800",
  dining: "bg-orange-100 text-orange-800",
  restaurant: "bg-orange-100 text-orange-800",
  clothing: "bg-purple-100 text-purple-800",
  travel: "bg-indigo-100 text-indigo-800",
  entertainment: "bg-pink-100 text-pink-800",
  health: "bg-teal-100 text-teal-800",
}

function getBadgeClass(category: string | null): string {
  if (!category) return "bg-gray-100 text-gray-800"
  return BADGE_CLASSES[category.toLowerCase()] ?? "bg-gray-100 text-gray-800"
}

interface ReceiptCardProps {
  receipt: ExtractedReceipt & { id: string }
  onDelete: (id: string) => void
}

export default function ReceiptCard({ receipt, onDelete }: ReceiptCardProps) {
  const [deleting, setDeleting] = useState(false)

  async function handleDelete(e: React.MouseEvent) {
    e.stopPropagation()
    setDeleting(true)
    try {
      const res = await fetch(`/api/receipts/${receipt.id}`, { method: "DELETE" })
      if (res.ok) onDelete(receipt.id)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow flex items-start justify-between gap-4">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="font-semibold text-gray-900 truncate">
            {receipt.merchant ?? "Unknown Merchant"}
          </p>
          {receipt.category && (
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-medium ${getBadgeClass(receipt.category)}`}
            >
              {receipt.category}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
          {receipt.date && <span>{receipt.date}</span>}
          <span>
            {receipt.lineItems.length} item
            {receipt.lineItems.length !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 flex-shrink-0">
        <p className="text-base font-mono font-semibold text-gray-900">
          {receipt.total != null ? `$${receipt.total.toFixed(2)}` : "—"}
        </p>
        <Link
          href={`/dashboard/${receipt.id}`}
          onClick={(e) => e.stopPropagation()}
          className="text-xs text-gray-500 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 transition-colors px-2.5 py-1 rounded-md font-medium"
        >
          View
        </Link>
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="text-gray-400 hover:text-red-500 transition-colors disabled:opacity-50"
          aria-label="Delete receipt"
        >
          {deleting ? (
            <svg
              className="w-4 h-4 animate-spin"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
          ) : (
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          )}
        </button>
      </div>
    </div>
  )
}
