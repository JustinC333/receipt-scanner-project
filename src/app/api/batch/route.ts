import { NextRequest, NextResponse } from "next/server"
import { ReceiptExtractor } from "@/lib/extractors/ReceiptExtractor"
import { CorrectionManager } from "@/lib/managers/CorrectionManager"
import { ImageProcessor } from "@/lib/utils/ImageProcessor"
import type { ExtractedReceipt } from "@/lib/interfaces"

const SUPPORTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const
type SupportedMediaType = typeof SUPPORTED_TYPES[number]

interface BatchResult {
  index: number
  status: "success" | "failed" | "not_receipt"
  data?: ExtractedReceipt & { previewUrl: string }
  error?: string
}

export async function POST(req: NextRequest) {
  const formData = await req.formData()
  const results: BatchResult[] = []

  const correctionManager = new CorrectionManager()
  const correctionExamples = await correctionManager.buildExamples()
  const extractor = new ReceiptExtractor()

  let index = 0
  while (true) {
    const file = formData.get(`image_${index}`)
    if (!file) break

    if (!(file instanceof File)) {
      results.push({ index, status: "failed", error: `Invalid file at index ${index}` })
      index++
      continue
    }

    try {
      const rawBuffer = Buffer.from(await file.arrayBuffer())
      if (rawBuffer.length > 4718592) {
        results.push({ index, status: "failed", error: "Image is too large (max 5MB). Compress it at squoosh.app" })
        index++
        continue
      }

      const { buffer, mimeType } = await ImageProcessor.toJpegBuffer(rawBuffer, file.type)
      if (buffer.length > 4718592) {
        results.push({ index, status: "failed", error: "Image is too large (max 5MB). Compress it at squoosh.app" })
        index++
        continue
      }

      const imageBase64 = buffer.toString("base64")
      const mediaType: SupportedMediaType = SUPPORTED_TYPES.includes(mimeType as SupportedMediaType)
        ? (mimeType as SupportedMediaType)
        : "image/jpeg"

      const extracted = await extractor.extract(imageBase64, correctionExamples || undefined, mediaType)

      if (!extracted.merchant && (extracted.total === 0 || extracted.total === null)) {
        results.push({ index, status: "not_receipt" })
      } else {
        const previewUrl = `data:image/jpeg;base64,${imageBase64}`
        results.push({ index, status: "success", data: { ...extracted, previewUrl } })
      }
    } catch (err) {
      results.push({
        index,
        status: "failed",
        error: err instanceof Error ? err.message : "Extraction failed",
      })
    }

    index++
  }

  return NextResponse.json({ results })
}
