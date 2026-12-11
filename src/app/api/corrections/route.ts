import { NextRequest, NextResponse } from "next/server"
import { CorrectionManager } from "@/lib/managers/CorrectionManager"

export const dynamic = "force-dynamic"

interface CorrectionPayload {
  receiptId: string
  corrections: { field: string; originalValue: string; correctedValue: string }[]
}

export async function GET() {
  try {
    const manager = new CorrectionManager()
    const corrections = await manager.getAll()
    console.log("[GET /api/corrections] returning", corrections.length, "corrections")
    return NextResponse.json({ corrections }, { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch corrections"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as CorrectionPayload
    console.log("[POST /api/corrections] received receiptId:", body.receiptId, "corrections:", body.corrections?.length)

    if (!body.receiptId || typeof body.receiptId !== "string") {
      return NextResponse.json({ error: "receiptId is required" }, { status: 400 })
    }

    if (!Array.isArray(body.corrections)) {
      return NextResponse.json({ error: "corrections must be an array" }, { status: 400 })
    }

    const manager = new CorrectionManager()
    const saved = await Promise.all(
      body.corrections.map((c) =>
        manager.save({
          receiptId: body.receiptId,
          field: c.field,
          originalValue: c.originalValue,
          correctedValue: c.correctedValue,
        })
      )
    )

    console.log("[POST /api/corrections] saved", saved.length, "corrections")
    return NextResponse.json({ saved }, { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save corrections"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE() {
  try {
    const manager = new CorrectionManager()
    await manager.clearAll()
    return NextResponse.json({ success: true }, { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to clear corrections"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
