"use client"

import { useState, useEffect, useCallback } from "react"
import type { CorrectionRecord } from "@/lib/interfaces"

interface CorrectionHistoryProps {
  refreshKey: number
}

export default function CorrectionHistory({ refreshKey }: CorrectionHistoryProps) {
  const [expanded, setExpanded] = useState(false)
  const [corrections, setCorrections] = useState<CorrectionRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [clearing, setClearing] = useState(false)

  const fetchCorrections = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/corrections", { cache: "no-store" })
      if (!res.ok) throw new Error(`GET /api/corrections returned ${res.status}`)
      const data = await res.json() as { corrections: CorrectionRecord[] }
      console.log("[CorrectionHistory] fetched", data.corrections.length, "corrections")
      setCorrections(data.corrections)
    } catch (err) {
      console.error("CorrectionHistory fetch failed:", err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchCorrections()
  }, [fetchCorrections, refreshKey])

  async function handleClearAll() {
    setClearing(true)
    try {
      await fetch("/api/corrections", { method: "DELETE" })
      setCorrections([])
    } finally {
      setClearing(false)
    }
  }

  return (
    <div className="w-full bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
      >
        <span>Active Correction Rules ({corrections.length})</span>
        <svg
          className={`w-4 h-4 text-gray-400 transition-transform ${expanded ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {expanded && (
        <div className="border-t border-gray-100 px-5 py-4 space-y-3">
          {loading ? (
            <p className="text-sm text-gray-400">Loading...</p>
          ) : corrections.length === 0 ? (
            <p className="text-sm text-gray-400">No corrections saved yet. Edit a field after extraction to create one.</p>
          ) : (
            <>
              <ul className="divide-y divide-gray-100">
                {corrections.map((c) => (
                  <li key={c.id} className="py-2.5 flex items-start justify-between gap-4">
                    <div className="text-sm">
                      <span className="font-medium text-gray-700 capitalize">{c.field}</span>
                      <span className="text-gray-400 mx-2">·</span>
                      <span className="text-red-500 line-through">{c.originalValue || "(empty)"}</span>
                      <span className="text-gray-400 mx-1.5">→</span>
                      <span className="text-green-700 font-medium">{c.correctedValue || "(empty)"}</span>
                    </div>
                    <span className="text-xs text-gray-400 whitespace-nowrap shrink-0">
                      {new Date(c.createdAt).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="pt-1">
                <button
                  onClick={handleClearAll}
                  disabled={clearing}
                  className="text-xs text-red-500 hover:text-red-700 disabled:opacity-50 transition-colors"
                >
                  {clearing ? "Clearing..." : "Clear All"}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
