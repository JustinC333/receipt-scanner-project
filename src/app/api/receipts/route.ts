import { NextRequest, NextResponse } from "next/server"
import { ReceiptRepository } from "@/lib/repositories/ReceiptRepository"
import type { ExtractedReceipt } from "@/lib/interfaces"
import fs from "fs"
import path from "path"

const repo = new ReceiptRepository()

export async function GET() {
  try {
    const receipts = await repo.getAll()
    return NextResponse.json(receipts, { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch receipts"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as ExtractedReceipt

    if (!body.merchant && body.total === null) {
      return NextResponse.json({ error: "Receipt must have merchant or total" }, { status: 400 })
    }

    if (!Array.isArray(body.lineItems)) {
      return NextResponse.json({ error: "lineItems must be an array" }, { status: 400 })
    }

    const saved = await repo.save(body)

    try {
      const labelsDir = path.join(process.cwd(), "eval", "labels")
      const label = {
        merchant: saved.merchant,
        date: saved.date,
        category: saved.category,
        subtotal: saved.subtotal,
        tax: saved.tax,
        tip: saved.tip,
        total: saved.total,
        lineItems: saved.lineItems,
      }
      fs.writeFileSync(
        path.join(labelsDir, `receipt_${saved.id}.json`),
        JSON.stringify(label, null, 2)
      )
    } catch (labelErr) {
      console.error("Failed to write eval label file:", labelErr)
    }

    return NextResponse.json(saved, { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save receipt"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
