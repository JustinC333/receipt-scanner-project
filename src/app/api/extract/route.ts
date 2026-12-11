import { NextRequest, NextResponse } from "next/server"
import { ReceiptExtractor } from "@/lib/extractors/ReceiptExtractor"
import { CorrectionManager } from "@/lib/managers/CorrectionManager"
import { ImageProcessor } from "@/lib/utils/ImageProcessor"

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const file = formData.get("image")

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "Missing image file in form data" }, { status: 400 })
    }

    if (file.size > 4718592) {
      return new Response(JSON.stringify({ error: "FILE_TOO_LARGE" }), { status: 413 })
    }

    console.log('File size:', file.size, 'File type:', file.type)

    const rawBuffer = Buffer.from(await file.arrayBuffer())
    console.log('Buffer created, size:', rawBuffer.length)

    let buffer: Buffer
    let resolvedMimeType: string
    try {
      const result = await ImageProcessor.toJpegBuffer(rawBuffer, file.type)
      buffer = result.buffer
      resolvedMimeType = result.mimeType
    } catch (imgErr) {
      console.error('ImageProcessor.toJpegBuffer failed:', imgErr)
      throw imgErr
    }
    console.log('ImageProcessor done, mimeType:', resolvedMimeType)

    if (buffer.length > 4718592) {
      return NextResponse.json({ error: "FILE_TOO_LARGE" }, { status: 413 })
    }

    const imageBase64 = buffer.toString("base64")

    const supportedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const
    type SupportedMediaType = typeof supportedTypes[number]
    const mediaType: SupportedMediaType = supportedTypes.includes(resolvedMimeType as SupportedMediaType)
      ? (resolvedMimeType as SupportedMediaType)
      : "image/jpeg"

    const correctionManager = new CorrectionManager()
    const correctionExamples = await correctionManager.buildExamples()

    const extractor = new ReceiptExtractor()
    const result = await extractor.extract(imageBase64, correctionExamples || undefined, mediaType)

    if (!result.merchant && (result.total === 0 || result.total === null)) {
      return NextResponse.json({ error: "No receipt detected in this image" }, { status: 422 })
    }

    const previewUrl = `data:image/jpeg;base64,${buffer.toString('base64')}`
    return NextResponse.json({ ...result, previewUrl }, { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Extraction failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
