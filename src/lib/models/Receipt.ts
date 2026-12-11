import { BaseDocument } from "./BaseDocument"
import type { ExtractedReceipt, ExtractedLineItem } from "@/lib/interfaces"

/**
 * Receipt — domain model for a scanned receipt.
 *
 * Wraps ExtractedReceipt with validation, normalization, and serialization logic.
 * Constructed directly from the extractor output — id and timestamp are generated here.
 */
export class Receipt extends BaseDocument {
  readonly merchant: string | null
  readonly date: string | null
  readonly category: string | null
  readonly subtotal: number | null
  readonly tax: number | null
  readonly tip: number | null
  readonly total: number | null
  readonly lineItems: ExtractedLineItem[]
  readonly confidence: number

  constructor(data: ExtractedReceipt) {
    super(crypto.randomUUID(), new Date())
    this.merchant = data.merchant
    this.date = data.date ? this.normalizeDate(data.date) : null
    this.category = data.category ? this.normalizeCategory(data.category) : null
    this.subtotal = data.subtotal
    this.tax = data.tax
    this.tip = data.tip
    this.total = data.total
    this.lineItems = data.lineItems
    this.confidence = data.confidence
  }

  // ─── BaseDocument contract ──────────────────────────────────────────────────

  validate(): void {
    if (!this.merchant || this.merchant.trim() === '') {
      throw new Error('Receipt validation failed: merchant is required')
    }
    if (!this.date) {
      throw new Error('Receipt validation failed: date is required')
    }
    if (this.total === null || this.total === undefined) {
      throw new Error('Receipt validation failed: total is required')
    }
    if (this.total < 0) {
      throw new Error('Receipt validation failed: total cannot be negative')
    }
  }

  // ─── Private normalization helpers ─────────────────────────────────────────

  private normalizeDate(date: string): string {
    const d = new Date(date)
    if (isNaN(d.getTime())) return date
    return d.toISOString().split('T')[0]
  }

  private normalizeCategory(category: string): string {
    return category.toLowerCase().trim()
  }

  // ─── Serialization ─────────────────────────────────────────────────────────

  override toJSON(): Record<string, unknown> {
    return {
      ...super.toJSON(),
      merchant: this.merchant,
      date: this.date,
      category: this.category,
      subtotal: this.subtotal,
      tax: this.tax,
      tip: this.tip,
      total: this.total,
      lineItems: this.lineItems,
      confidence: this.confidence,
    }
  }
}
