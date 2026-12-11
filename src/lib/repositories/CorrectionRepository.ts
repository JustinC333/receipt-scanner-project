import { BaseRepository } from "./BaseRepository"
import { prisma } from "@/lib/db"
import type { CorrectionRecord } from "@/lib/interfaces"

type PrismaCorrectionRecord = Awaited<
  ReturnType<typeof prisma.correction.findUniqueOrThrow>
>

/**
 * CorrectionRepository — Prisma-backed store for user corrections.
 *
 * Corrections are append-only audit events. Deduplication prevents the same
 * field+correctedValue pair from polluting the few-shot prompt examples.
 */
export class CorrectionRepository extends BaseRepository<
  CorrectionRecord,
  PrismaCorrectionRecord
> {
  protected mapToDomain(record: PrismaCorrectionRecord): CorrectionRecord {
    return {
      id: record.id,
      receiptId: record.receiptId,
      field: record.field,
      originalValue: record.originalValue,
      correctedValue: record.correctedValue,
      createdAt: record.createdAt,
    }
  }

  async save(correction: CorrectionRecord): Promise<CorrectionRecord> {
    return this.withErrorHandling("CorrectionRepository.save", async () => {
      const existing = await this.findDuplicate(
        correction.field,
        correction.correctedValue
      )
      if (existing) return this.mapToDomain(existing)

      const created = await prisma.correction.create({
        data: {
          receiptId: correction.receiptId,
          field: correction.field,
          originalValue: correction.originalValue,
          correctedValue: correction.correctedValue,
        },
      })
      return this.mapToDomain(created)
    })
  }

  async getAll(): Promise<CorrectionRecord[]> {
    return this.withErrorHandling("CorrectionRepository.getAll", async () => {
      const records = await prisma.correction.findMany({
        orderBy: { createdAt: "desc" },
      })
      return records.map((r) => this.mapToDomain(r))
    })
  }

  async getById(id: string): Promise<CorrectionRecord | null> {
    return this.withErrorHandling("CorrectionRepository.getById", async () => {
      const record = await prisma.correction.findUnique({ where: { id } })
      return record ? this.mapToDomain(record) : null
    })
  }

  async delete(id: string): Promise<void> {
    return this.withErrorHandling("CorrectionRepository.delete", async () => {
      await prisma.correction.delete({ where: { id } })
    })
  }

  async getRecent(limit = 10): Promise<CorrectionRecord[]> {
    return this.withErrorHandling("CorrectionRepository.getRecent", async () => {
      const records = await prisma.correction.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
      })
      return records.map((r) => this.mapToDomain(r))
    })
  }

  async deleteAll(): Promise<void> {
    return this.withErrorHandling("CorrectionRepository.deleteAll", async () => {
      await prisma.correction.deleteMany({})
    })
  }

  private async findDuplicate(field: string, correctedValue: string) {
    return prisma.correction.findFirst({ where: { field, correctedValue } })
  }
}
