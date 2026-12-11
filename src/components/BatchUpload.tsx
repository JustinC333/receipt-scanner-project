"use client"

import { useState, useCallback } from "react"
import { useDropzone } from "react-dropzone"
import Link from "next/link"
import ReceiptReview from "@/components/ReceiptReview"
import type { ExtractedReceipt } from "@/lib/interfaces"

interface BatchItem {
  id: string
  file: File
  imageUrl: string
  status: "queued" | "processing" | "pending_review" | "saved" | "discarded" | "failed"
  extracted?: ExtractedReceipt
  error?: string
}

interface BatchApiResult {
  results: Array<{
    index: number
    status: "success" | "failed" | "not_receipt"
    data?: ExtractedReceipt & { previewUrl: string }
    error?: string
  }>
}

export default function BatchUpload() {
  const [items, setItems] = useState<BatchItem[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [totalToProcess, setTotalToProcess] = useState(0)
  const [processedCount, setProcessedCount] = useState(0)
  const [reviewingId, setReviewingId] = useState<string | null>(null)

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      const remaining = 10 - items.length
      const toAdd = acceptedFiles.slice(0, remaining)
      const newItems: BatchItem[] = toAdd.map((file) => ({
        id: crypto.randomUUID(),
        file,
        imageUrl: URL.createObjectURL(file),
        status: "queued" as const,
      }))
      setItems((prev) => [...prev, ...newItems])
    },
    [items.length]
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"] },
    multiple: true,
    disabled: isProcessing || items.length >= 10,
  })

  function updateItemStatus(id: string, status: BatchItem["status"], update?: Partial<BatchItem>) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status, ...update } : item))
    )
  }

  async function processQueue() {
    const queued = items.filter((i) => i.status === "queued")
    if (queued.length === 0) return

    setIsProcessing(true)
    setTotalToProcess(queued.length)
    setProcessedCount(0)

    for (let i = 0; i < queued.length; i++) {
      const item = queued[i]
      updateItemStatus(item.id, "processing")

      try {
        const formData = new FormData()
        formData.append("image_0", item.file)

        const response = await fetch("/api/batch", {
          method: "POST",
          body: formData,
        })

        if (!response.ok) {
          updateItemStatus(item.id, "failed", { error: "Server error" })
        } else {
          const { results }: BatchApiResult = await response.json()
          const result = results[0]
          if (!result) {
            updateItemStatus(item.id, "failed", { error: "Empty response" })
          } else if (result.status === "success" && result.data) {
            updateItemStatus(item.id, "pending_review", {
              extracted: result.data,
              imageUrl: result.data.previewUrl,
            })
          } else if (result.status === "not_receipt") {
            updateItemStatus(item.id, "failed", { error: "No receipt detected" })
          } else {
            updateItemStatus(item.id, "failed", { error: result.error ?? "Extraction failed" })
          }
        }
      } catch {
        updateItemStatus(item.id, "failed", { error: "Network error" })
      }

      setProcessedCount(i + 1)
    }

    setIsProcessing(false)
  }

  function handleSaved(id: string) {
    updateItemStatus(id, "saved")
    setReviewingId(null)
  }

  function handleDiscarded(id: string) {
    updateItemStatus(id, "discarded")
    setReviewingId(null)
  }

  function handleRestored(id: string) {
    updateItemStatus(id, "pending_review")
  }

  const reviewingItem = reviewingId ? items.find((i) => i.id === reviewingId) : null
  const queuedCount = items.filter((i) => i.status === "queued").length
  const reviewed = items.filter((i) => i.status === "saved").length
  const processedItems = items.filter((i) => i.status !== "queued")
  const allDone =
    items.length > 0 &&
    items.every((i) => ["saved", "discarded", "failed"].includes(i.status))

  if (reviewingItem?.extracted) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => setReviewingId(null)}
          className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to queue
        </button>
        <ReceiptReview
          extracted={reviewingItem.extracted}
          imageUrl={reviewingItem.imageUrl}
          onSaved={() => handleSaved(reviewingItem.id)}
          onDiscard={() => handleDiscarded(reviewingItem.id)}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center justify-center py-8 w-full">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 w-full max-w-2xl space-y-6">
        <h2 className="text-base font-semibold text-gray-700 text-center">Batch Upload Receipts</h2>

        {/* Drop zone */}
        {!isProcessing && items.length < 10 && (
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
              isDragActive
                ? "border-blue-400 bg-blue-50"
                : "border-gray-300 hover:border-blue-400 hover:bg-blue-50"
            }`}
          >
            <input {...getInputProps()} />
            <div className="flex flex-col items-center gap-2">
              <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                />
              </svg>
              {isDragActive ? (
                <p className="text-sm text-blue-600 font-medium">Drop images here...</p>
              ) : (
                <>
                  <p className="text-sm font-medium text-gray-700">
                    Drop multiple receipt images here, or click to select
                  </p>
                  <p className="text-xs text-gray-500">
                    Up to {10 - items.length} more — JPEG, PNG, WebP, HEIC
                  </p>
                </>
              )}
            </div>
          </div>
        )}

        {items.length >= 10 && !isProcessing && (
          <p className="text-xs text-center text-gray-500">Maximum of 10 images reached</p>
        )}

        {/* Image preview grid */}
        {items.length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-lg overflow-hidden border border-gray-200 bg-white shadow-sm"
              >
                <img src={item.imageUrl} alt={item.file.name} className="w-full h-20 object-cover" />
                <div className="p-1">
                  <p className="text-xs text-gray-500 truncate" title={item.file.name}>
                    {item.file.name}
                  </p>
                  <StatusBadge status={item.status} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Progress bar */}
        {isProcessing && (
          <div className="space-y-1.5">
            <p className="text-sm text-gray-600">
              Processing {Math.min(processedCount + 1, totalToProcess)} of {totalToProcess}...
            </p>
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div
                className="bg-blue-500 h-2.5 rounded-full transition-all duration-500"
                style={{
                  width: totalToProcess > 0 ? `${(processedCount / totalToProcess) * 100}%` : "0%",
                }}
              />
            </div>
          </div>
        )}

        {/* Start Processing button */}
        {!isProcessing && queuedCount > 0 && (
          <button
            onClick={processQueue}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 px-4 rounded-lg transition-colors"
          >
            Start Processing ({queuedCount} image{queuedCount !== 1 ? "s" : ""})
          </button>
        )}

        {/* Summary bar */}
        {processedItems.length > 0 && (
          <div className="flex items-center justify-between bg-gray-50 rounded-lg px-4 py-2.5">
            <span className="text-sm text-gray-600">
              {reviewed} of {items.length} receipts reviewed
            </span>
            {allDone && (
              <Link
                href="/dashboard"
                className="flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-800"
              >
                View Dashboard
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            )}
          </div>
        )}

        {/* Review queue */}
        {processedItems.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-gray-700">Review Queue</h3>
            {processedItems.map((item) => (
              <QueueItem
                key={item.id}
                item={item}
                onReview={() => setReviewingId(item.id)}
                onDiscard={() => handleDiscarded(item.id)}
                onRestore={() => handleRestored(item.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: BatchItem["status"] }) {
  const configs: Record<BatchItem["status"], { label: string; className: string }> = {
    queued: { label: "Queued", className: "bg-gray-100 text-gray-600" },
    processing: { label: "Processing...", className: "bg-blue-100 text-blue-700" },
    pending_review: { label: "Pending", className: "bg-yellow-100 text-yellow-700" },
    saved: { label: "Saved", className: "bg-green-100 text-green-700" },
    discarded: { label: "Discarded", className: "bg-gray-100 text-gray-500" },
    failed: { label: "Failed", className: "bg-red-100 text-red-700" },
  }
  const { label, className } = configs[status]
  return (
    <span className={`inline-block mt-0.5 text-xs px-1.5 py-0.5 rounded-full font-medium ${className}`}>
      {label}
    </span>
  )
}

function QueueItem({ item, onReview, onDiscard, onRestore }: { item: BatchItem; onReview: () => void; onDiscard: () => void; onRestore: () => void }) {
  const borderClass: Record<BatchItem["status"], string> = {
    queued: "border-gray-200 bg-white",
    processing: "border-blue-200 bg-blue-50",
    pending_review: "border-yellow-300 bg-yellow-50",
    saved: "border-green-200 bg-green-50",
    discarded: "border-gray-200 bg-gray-50",
    failed: "border-red-200 bg-red-50",
  }

  const dotClass: Record<BatchItem["status"], string> = {
    queued: "bg-gray-400",
    processing: "bg-blue-400 animate-pulse",
    pending_review: "bg-yellow-400",
    saved: "bg-green-500",
    discarded: "bg-gray-400",
    failed: "bg-red-500",
  }

  const textClass: Record<BatchItem["status"], string> = {
    queued: "text-gray-600",
    processing: "text-blue-600",
    pending_review: "text-yellow-700",
    saved: "text-green-700",
    discarded: "text-gray-500",
    failed: "text-red-600",
  }

  const statusLabels: Record<BatchItem["status"], string> = {
    queued: "Queued",
    processing: "Processing...",
    pending_review: "Pending Review",
    saved: "Saved",
    discarded: "Discarded",
    failed: "Failed",
  }

  return (
    <div className={`flex items-center gap-3 rounded-lg border px-4 py-3 ${borderClass[item.status]}`}>
      <img
        src={item.imageUrl}
        alt={item.file.name}
        className="w-12 h-12 object-cover rounded-md flex-shrink-0"
      />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-800 truncate">
          {item.extracted?.merchant ??
            (item.status === "processing" ? "Processing..." : item.file.name)}
        </p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className={`w-2 h-2 rounded-full flex-shrink-0 ${dotClass[item.status]}`} />
          <span className={`text-xs font-medium ${textClass[item.status]}`}>
            {statusLabels[item.status]}
          </span>
          {item.error && (
            <span className="text-xs text-red-500 truncate">— {item.error}</span>
          )}
        </div>
      </div>
      {item.status === "pending_review" && (
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={onReview}
            className="text-sm font-medium text-blue-600 hover:text-blue-800 px-3 py-1.5 rounded-md hover:bg-blue-100 transition-colors"
          >
            Review
          </button>
          <button
            onClick={onDiscard}
            className="text-sm font-medium text-gray-500 hover:text-gray-700 px-3 py-1.5 rounded-md hover:bg-gray-100 transition-colors"
          >
            Discard
          </button>
        </div>
      )}
      {item.status === "discarded" && (
        <button
          onClick={onRestore}
          className="flex-shrink-0 text-sm font-medium text-blue-600 hover:text-blue-800 px-3 py-1.5 rounded-md hover:bg-blue-100 transition-colors"
        >
          Restore
        </button>
      )}
    </div>
  )
}
