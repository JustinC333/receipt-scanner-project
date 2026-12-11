"use client"

import { useCallback, useState } from "react"
import { useDropzone } from "react-dropzone"
import type { ExtractedReceipt } from "@/lib/interfaces"

interface UploadZoneProps {
  onExtracted: (result: ExtractedReceipt, imageUrl: string) => void
  isLoading: boolean
  setIsLoading: (loading: boolean) => void
}

const MAX_FILE_SIZE = 4.5 * 1024 * 1024

function isSizeError(message: string): boolean {
  const lower = message.toLowerCase()
  return (
    lower.includes("5 mb") ||
    lower.includes("5mb") ||
    lower.includes("exceeds") ||
    lower.includes("invalid_request_error")
  )
}

export default function UploadZone({ onExtracted, isLoading, setIsLoading }: UploadZoneProps) {
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [noReceipt, setNoReceipt] = useState(false)
  const [tooLarge, setTooLarge] = useState(false)

  const resetUpload = useCallback(() => {
    setPreview(null)
    setError(null)
    setNoReceipt(false)
    setTooLarge(false)
  }, [])

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const file = acceptedFiles[0]
      if (!file) return

      setError(null)
      setNoReceipt(false)
      setTooLarge(false)

      if (file.size > MAX_FILE_SIZE) {
        setPreview(URL.createObjectURL(file))
        setTooLarge(true)
        return
      }

      setPreview(URL.createObjectURL(file))
      setIsLoading(true)

      try {
        const formData = new FormData()
        formData.append("image", file)

        const res = await fetch("/api/extract", { method: "POST", body: formData })
        if (res.status === 422) {
          setNoReceipt(true)
          return
        }
        if (res.status === 413) {
          setTooLarge(true)
          return
        }
        if (!res.ok) {
          const data = await res.json()
          if (data.error === "FILE_TOO_LARGE" || isSizeError(data.error ?? "")) {
            setTooLarge(true)
            return
          }
          throw new Error(data.error ?? "Extraction failed")
        }

        const data: ExtractedReceipt & { previewUrl?: string } = await res.json()
        const { previewUrl, ...result } = data
        onExtracted(result, previewUrl ?? URL.createObjectURL(file))
      } catch (err) {
        const message = err instanceof Error ? err.message : "Extraction failed"
        if (isSizeError(message)) {
          setTooLarge(true)
        } else {
          setError(message)
        }
      } finally {
        setIsLoading(false)
      }
    },
    [onExtracted, setIsLoading]
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "image/jpeg": [],
      "image/png": [],
      "image/webp": [],
      "image/heic": [".heic"],
      "image/heif": [".heif"],
    },
    multiple: false,
    disabled: isLoading,
  })

  return (
    <div className="w-full max-w-lg mx-auto">
      <div
        {...getRootProps()}
        className={`relative flex flex-col items-center justify-center w-full min-h-48 border-2 border-dashed rounded-xl cursor-pointer transition-colors
          ${isDragActive ? "border-blue-500 bg-blue-50" : "border-gray-300 bg-gray-50 hover:bg-gray-100"}
          ${isLoading ? "cursor-not-allowed opacity-60" : ""}`}
      >
        <input {...getInputProps()} />

        {preview ? (
          <img
            src={preview}
            alt="Receipt preview"
            className="max-h-48 max-w-full rounded-lg object-contain"
          />
        ) : (
          <div className="flex flex-col items-center gap-3 p-8 text-center">
            <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
            </svg>
            <p className="text-gray-600 font-medium">
              {isDragActive ? "Drop your receipt here" : "Drop your receipt here or click to browse"}
            </p>
            <p className="text-sm text-gray-400">JPG, PNG, WebP, or HEIC</p>
          </div>
        )}

        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/80 rounded-xl">
            <div className="flex flex-col items-center gap-2">
              <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-sm text-gray-600">Extracting receipt data...</p>
            </div>
          </div>
        )}
      </div>

      {tooLarge && (
        <div className="mt-3 rounded-lg border border-yellow-300 bg-yellow-50 p-4 text-center">
          <p className="text-sm font-medium text-yellow-800">
            Image is too large (max 5MB). Compress it at{" "}
            <a
              href="https://squoosh.app"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 underline hover:text-blue-800"
            >
              squoosh.app
            </a>{" "}
            then try again.
          </p>
          <button
            onClick={resetUpload}
            className="mt-2 text-sm font-medium text-yellow-700 underline hover:text-yellow-900"
          >
            Try Another Image
          </button>
        </div>
      )}

      {noReceipt && (
        <div className="mt-3 rounded-lg border border-yellow-300 bg-yellow-50 p-4 text-center">
          <p className="text-sm font-medium text-yellow-800">
            No receipt detected. Please upload a clear photo of a receipt.
          </p>
          <button
            onClick={resetUpload}
            className="mt-2 text-sm font-medium text-yellow-700 underline hover:text-yellow-900"
          >
            Try Another Image
          </button>
        </div>
      )}

      {error && (
        <p className="mt-3 text-sm text-red-600 text-center">{error}</p>
      )}
    </div>
  )
}
