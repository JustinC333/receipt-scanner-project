import type { ICorrector, CorrectionInput, CorrectionRecord } from "@/lib/interfaces"
import { CorrectionRepository } from "@/lib/repositories/CorrectionRepository"

/**
 * CorrectionManager — orchestrates correction persistence and prompt injection.
 *
 * Composes CorrectionRepository (not extends) — corrections need business logic
 * that doesn't belong in the repository layer.
 */
export class CorrectionManager implements ICorrector {
  private readonly repo: CorrectionRepository

  constructor() {
    this.repo = new CorrectionRepository()
  }

  async save(correction: CorrectionInput): Promise<CorrectionRecord> {
    const record: CorrectionRecord = {
      ...correction,
      id: crypto.randomUUID(),
      createdAt: new Date(),
    }
    return this.repo.save(record)
  }

  async getRecent(limit = 10): Promise<CorrectionRecord[]> {
    return this.repo.getRecent(limit)
  }

  async getAll(): Promise<CorrectionRecord[]> {
    return this.repo.getAll()
  }

  async clearAll(): Promise<void> {
    await this.repo.deleteAll()
  }

  async buildExamples(): Promise<string> {
    const all = await this.repo.getAll()
    if (all.length === 0) return ""

    const deduped = this.groupByField(all).slice(0, 10)
    const lines = deduped.map((c) => this.formatCorrection(c))
    return `Past user corrections — treat these as rules for future extractions:\n${lines.join("\n")}`
  }

  private groupByField(corrections: CorrectionRecord[]): CorrectionRecord[] {
    const seen = new Set<string>()
    const result: CorrectionRecord[] = []
    for (const c of corrections) {
      if (!seen.has(c.field)) {
        seen.add(c.field)
        result.push(c)
      }
    }
    return result
  }

  private formatCorrection(correction: CorrectionRecord): string {
    return `- Field "${correction.field}": whenever you see "${correction.originalValue}", use "${correction.correctedValue}" instead`
  }
}
