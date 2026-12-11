import { NextRequest, NextResponse } from "next/server"
import { ReceiptRepository } from "@/lib/repositories/ReceiptRepository"
import type { ExtractedReceipt } from "@/lib/interfaces"
import fs from "fs"
import path from "path"

const repo = new ReceiptRepository()

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const receipt = await repo.getById(id)
    if (!receipt) {
      return NextResponse.json({ error: "Receipt not found" }, { status: 404 })
    }
    return NextResponse.json(receipt, { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch receipt"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const existing = await repo.getById(id)
    if (!existing) {
      return NextResponse.json({ error: "Receipt not found" }, { status: 404 })
    }
    const body = await req.json() as ExtractedReceipt
    const updated = await repo.update(id, body)
    return NextResponse.json(updated, { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update receipt"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const existing = await repo.getById(id)
    if (!existing) {
      return NextResponse.json({ error: "Receipt not found" }, { status: 404 })
    }
    await repo.delete(id)

    const projectRoot = path.join(process.cwd())
    const labelPath = path.join(projectRoot, "eval", "labels", `receipt_${id}.json`)
    const imagePath = path.join(projectRoot, "eval", "dataset", `receipt_${id}.jpg`)

    for (const filePath of [labelPath, imagePath]) {
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath)
        } catch (err) {
          console.error(`Failed to delete eval file ${filePath}:`, err)
        }
      }
    }

    return NextResponse.json({ success: true }, { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete receipt"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
