import Anthropic from "@anthropic-ai/sdk"
import type { IExtractor, ExtractedReceipt } from "@/lib/interfaces"

/**
 * BaseExtractor — shared scaffolding for all vision-based extractors.
 *
 * Owns the Anthropic client instance and handles the raw API call so that
 * concrete subclasses only need to supply a domain-specific prompt via
 * `buildPrompt()`. The response parsing and error handling live here too,
 * keeping subclasses focused on their prompt engineering.
 */
export abstract class BaseExtractor implements IExtractor {
  private readonly client: Anthropic
  protected readonly model: string = "claude-sonnet-4-5"

  constructor() {
    // Client reads ANTHROPIC_API_KEY from the environment automatically.
    this.client = new Anthropic()
  }

  // ─── Public contract (IExtractor) ──────────────────────────────────────────

  /**
   * Orchestrates the full flow: buildPrompt → callAPI → parseResponse.
   * Subclasses should not override this; customise `buildPrompt()` instead.
   */
  public async extract(imageBase64: string, correctionExamples?: string, mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif" = "image/jpeg"): Promise<ExtractedReceipt> {
    const prompt = this.buildPrompt(imageBase64, correctionExamples ?? '')
    const rawResponse = await this.callAPI(imageBase64, prompt, mediaType)
    return this.parseResponse(rawResponse)
  }

  // ─── Abstract hooks (subclass responsibility) ───────────────────────────────

  /**
   * Return the system/user prompt string that instructs the model how to
   * interpret the image and what JSON schema to output.
   */
  protected abstract buildPrompt(imageBase64: string, correctionExamples: string): string

  // ─── Private implementation details ────────────────────────────────────────

  private async callAPI(imageBase64: string, prompt: string, mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif" = "image/jpeg"): Promise<string> {
    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 4096,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: {
                  type: "base64",
                  media_type: mediaType,
                  data: imageBase64,
                },
              },
              {
                type: "text",
                text: prompt,
              },
            ],
          },
        ],
      })

      const block = response.content[0]
      if (block.type !== "text") {
        throw new Error("Unexpected non-text response block from Claude API")
      }
      return block.text
    } catch (error) {
      console.error('Claude API error:', JSON.stringify(error, null, 2))
      throw new Error(
        `Claude API call failed: ${error instanceof Error ? error.message : String(error)}`
      )
    }
  }

  private parseResponse(raw: string): ExtractedReceipt {
    const cleaned = raw
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```\s*$/i, "")
      .trim()

    let parsed: unknown
    try {
      parsed = JSON.parse(cleaned)
    } catch {
      throw new Error(`Failed to parse Claude response as JSON: ${raw}`)
    }

    const data = parsed as Record<string, unknown>

    const required = ["merchant", "date", "total", "lineItems"]
    for (const field of required) {
      if (!(field in data)) {
        throw new Error(`Missing required field in extraction response: "${field}"`)
      }
    }

    return {
      merchant: (data.merchant as string | null) ?? null,
      date: (data.date as string | null) ?? null,
      category: (data.category as string | null) ?? null,
      subtotal: (data.subtotal as number | null) ?? null,
      tax: (data.tax as number | null) ?? null,
      tip: (data.tip as number | null) ?? null,
      total: (data.total as number | null) ?? null,
      lineItems: Array.isArray(data.lineItems)
        ? (data.lineItems as ExtractedReceipt["lineItems"])
        : [],
      confidence:
        typeof data.confidence === "number" ? data.confidence : 0.5,
    }
  }
}
