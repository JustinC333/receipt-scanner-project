import { NextResponse } from "next/server"
import { ReceiptRepository } from "@/lib/repositories/ReceiptRepository"

const repo = new ReceiptRepository()

export async function GET() {
  try {
    const summary = await repo.getSummary()
    return NextResponse.json(summary, { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch summary"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
