"use client"

import { useState } from "react"
import Link from "next/link"
import UploadZone from "@/components/UploadZone"
import ReceiptReview from "@/components/ReceiptReview"
import CorrectionHistory from "@/components/CorrectionHistory"
import BatchUpload from "@/components/BatchUpload"
import type { ExtractedReceipt } from "@/lib/interfaces"

type UploadMode = "single" | "batch"

export default function Home() {
  const [mode, setMode] = useState<UploadMode>("single")
  const [extractedReceipt, setExtractedReceipt] = useState<ExtractedReceipt | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [correctionRefreshKey, setCorrectionRefreshKey] = useState(0)

  function handleExtracted(result: ExtractedReceipt, url: string) {
    setExtractedReceipt(result)
    setImageUrl(url)
    setSuccessMessage(null)
  }

  function handleSaved() {
    setExtractedReceipt(null)
    setImageUrl(null)
    setSuccessMessage("Receipt saved successfully!")
    setCorrectionRefreshKey((k) => k + 1)
  }

  function handleDiscard() {
    setExtractedReceipt(null)
    setImageUrl(null)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Receipt Scanner</h1>
            <p className="text-sm text-gray-500 mt-0.5">Upload a receipt image and review the extracted data</p>
          </div>
          <Link
            href="/dashboard"
            className="flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors"
          >
            View Dashboard
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10 space-y-6">
        {/* Mode toggle */}
        <div className="flex justify-center">
          <div className="inline-flex rounded-lg border border-gray-200 bg-white p-1 shadow-sm">
            <button
              onClick={() => setMode("single")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                mode === "single"
                  ? "bg-blue-600 text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Single Upload
            </button>
            <button
              onClick={() => setMode("batch")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                mode === "batch"
                  ? "bg-blue-600 text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Batch Upload
            </button>
          </div>
        </div>

        {mode === "single" && (
          <>
            {successMessage && (
              <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-800 rounded-lg px-4 py-3 text-sm">
                <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                {successMessage}
              </div>
            )}

            {extractedReceipt && imageUrl ? (
              <ReceiptReview
                extracted={extractedReceipt}
                imageUrl={imageUrl}
                onSaved={handleSaved}
                onDiscard={handleDiscard}
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-16">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 w-full max-w-lg">
                  <h2 className="text-base font-semibold text-gray-700 mb-4 text-center">Upload a Receipt</h2>
                  <UploadZone
                    onExtracted={handleExtracted}
                    isLoading={isLoading}
                    setIsLoading={setIsLoading}
                  />
                </div>
              </div>
            )}

            <CorrectionHistory refreshKey={correctionRefreshKey} />
          </>
        )}

        {mode === "batch" && <BatchUpload />}
      </main>
    </div>
  )
}
