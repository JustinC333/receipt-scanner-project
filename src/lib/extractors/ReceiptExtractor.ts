import { BaseExtractor } from "./BaseExtractor"
import type { ExtractedReceipt, ExtractedLineItem } from "@/lib/interfaces"

/**
 * ReceiptExtractor — concrete extractor for grocery/restaurant receipts.
 *
 * Inherits the Anthropic client, the `extract()` orchestration, and the
 * private callAPI / parseResponse helpers from BaseExtractor.
 * This class only supplies the receipt-specific prompt via `buildPrompt()`.
 */
export class ReceiptExtractor extends BaseExtractor {
  public override async extract(
    imageBase64: string,
    correctionExamples?: string,
    mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif" = "image/jpeg"
  ): Promise<ExtractedReceipt> {
    const result = await super.extract(imageBase64, correctionExamples, mediaType)
    return { ...result, lineItems: this.groupDuplicateItems(result.lineItems) }
  }

  private groupDuplicateItems(lineItems: ExtractedLineItem[]): ExtractedLineItem[] {
    const groups = new Map<string, ExtractedLineItem[]>()
    const order: string[] = []

    for (const item of lineItems) {
      const key = `${item.name.toLowerCase().trim()}__${item.price}`
      if (!groups.has(key)) {
        groups.set(key, [])
        order.push(key)
      }
      groups.get(key)!.push(item)
    }

    return order.map((key) => {
      const items = groups.get(key)!
      return { ...items[0], quantity: items.reduce((sum, i) => sum + i.quantity, 0) }
    })
  }

  protected buildPrompt(imageBase64: string, correctionExamples: string): string {
    const system = this.buildSystemInstructions()
    const corrections = this.buildCorrectionSection(correctionExamples)
    return `${system}${corrections}`
  }

  private buildSystemInstructions(): string {
    return `You are a receipt data extraction assistant. Analyze the receipt image and extract all visible information.

Return ONLY valid JSON — no markdown, no code fences, no explanation before or after. The JSON must exactly match this structure:
{
  "merchant": "store name as a string, or null if unreadable",
  "date": "YYYY-MM-DD string, or null if missing",
  "category": "top-level spend category (e.g. groceries, restaurant, pharmacy), or null",
  "subtotal": number or null,
  "tax": number or null,
  "tip": number or null,
  "total": number or null,
  "lineItems": [
    {
      "name": "item description",
      "quantity": number,
      "price": number,
      "category": "item category string"
    }
  ],
  "confidence": number between 0 and 1
}

Field rules:
- Use null for any text field that is missing or illegible
- Use 0 for any numeric field that is missing or illegible
- All prices must be plain numbers with no currency symbols
- Dates must be formatted as YYYY-MM-DD
- confidence should reflect image quality and how certain you are: 1.0 = perfectly legible, 0.0 = unreadable
- Extract every visible line item; omit nothing`
  }

  private buildCorrectionSection(examples: string): string {
    if (!examples || examples.trim() === "") return ""
    return `\n\n${examples}`
  }
}

// Usage example:
// const extractor = new ReceiptExtractor()
// const correctionManager = new CorrectionManager()
// const examples = await correctionManager.buildExamples()
// const result = await extractor.extract(imageBase64, examples)
// const receipt = new Receipt(result)
// receipt.validate()
// const repo = new ReceiptRepository()
// await repo.save(result)
