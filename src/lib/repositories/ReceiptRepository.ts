import { BaseRepository } from "./BaseRepository"
import { prisma } from "@/lib/db"
import type { ExtractedReceipt, SpendingByCategory, SpendingByMonth, SpendingSummary } from "@/lib/interfaces"

type PrismaReceiptRecord = {
  id: string
  imagePath: string
  imageBase64: string | null
  merchant: string | null
  date: Date | null
  category: string | null
  subtotal: number | null
  tax: number | null
  tip: number | null
  total: number | null
  rawJSON: string | null
  createdAt: Date
  updatedAt: Date
  lineItems?: Array<{
    id: string
    receiptId: string
    name: string
    quantity: number
    price: number
    category: string | null
  }>
}

type SummaryRecord = {
  category: string | null
  total: number | null
  date: Date | null
}

/**
 * ReceiptRepository — Prisma-backed store for Receipt records.
 *
 * Works with ExtractedReceipt as the domain type. Line items are always
 * saved and loaded in the same transaction/query.
 */
export class ReceiptRepository extends BaseRepository<
  ExtractedReceipt,
  PrismaReceiptRecord
> {
  protected mapToDomain(record: PrismaReceiptRecord): ExtractedReceipt {
    return {
      merchant: record.merchant,
      date: record.date ? record.date.toISOString().split("T")[0] : null,
      category: record.category,
      subtotal: record.subtotal,
      tax: record.tax,
      tip: record.tip,
      total: record.total,
      lineItems: (record.lineItems ?? []).map((li) => ({
        name: li.name,
        quantity: li.quantity,
        price: li.price,
        category: li.category ?? "",
      })),
      confidence: 1,
      imageBase64: record.imageBase64,
    }
  }

  async save(item: ExtractedReceipt): Promise<ExtractedReceipt & { id: string }> {
    return this.withErrorHandling("ReceiptRepository.save", async () => {
      const created = await prisma.receipt.create({
        data: {
          imagePath: "",
          imageBase64: item.imageBase64 ?? null,
          merchant: item.merchant,
          date: item.date ? new Date(item.date) : null,
          category: item.category,
          subtotal: item.subtotal,
          tax: item.tax,
          tip: item.tip,
          total: item.total,
          rawJSON: JSON.stringify(item),
          lineItems: {
            create: item.lineItems.map((li) => ({
              name: li.name,
              quantity: li.quantity,
              price: li.price,
              category: li.category,
            })),
          },
        },
        include: { lineItems: true },
      })
      return { ...this.mapToDomain(created), id: created.id }
    })
  }

  async getAll(): Promise<Array<ExtractedReceipt & { id: string }>> {
    return this.withErrorHandling("ReceiptRepository.getAll", async () => {
      const records = await prisma.receipt.findMany({
        include: { lineItems: true },
        orderBy: { createdAt: "desc" },
      })
      return records.map((r) => ({ ...this.mapToDomain(r), id: r.id }))
    })
  }

  async getById(id: string): Promise<(ExtractedReceipt & { id: string; imagePath: string }) | null> {
    return this.withErrorHandling("ReceiptRepository.getById", async () => {
      const record = await prisma.receipt.findUnique({
        where: { id },
        include: { lineItems: true, corrections: true },
      })
      return record
        ? { ...this.mapToDomain(record), id: record.id, imagePath: record.imagePath }
        : null
    })
  }

  async update(id: string, data: ExtractedReceipt): Promise<ExtractedReceipt & { id: string }> {
    return this.withErrorHandling("ReceiptRepository.update", async () => {
      const updated = await prisma.$transaction(async (tx) => {
        await tx.lineItem.deleteMany({ where: { receiptId: id } })
        return tx.receipt.update({
          where: { id },
          data: {
            merchant: data.merchant,
            date: data.date ? new Date(data.date) : null,
            category: data.category,
            subtotal: data.subtotal,
            tax: data.tax,
            tip: data.tip,
            total: data.total,
            rawJSON: JSON.stringify(data),
            lineItems: {
              create: data.lineItems.map((li) => ({
                name: li.name,
                quantity: li.quantity,
                price: li.price,
                category: li.category,
              })),
            },
          },
          include: { lineItems: true },
        })
      })
      return { ...this.mapToDomain(updated), id: updated.id }
    })
  }

  async delete(id: string): Promise<void> {
    return this.withErrorHandling("ReceiptRepository.delete", async () => {
      await prisma.receipt.delete({ where: { id } })
    })
  }

  async getByCategory(category: string): Promise<ExtractedReceipt[]> {
    return this.withErrorHandling(
      "ReceiptRepository.getByCategory",
      async () => {
        const records = await prisma.receipt.findMany({
          where: { category },
          include: { lineItems: true },
          orderBy: { createdAt: "desc" },
        })
        return records.map((r) => this.mapToDomain(r))
      }
    )
  }

  async getSpendingSummary(): Promise<{ category: string; total: number }[]> {
    return this.withErrorHandling(
      "ReceiptRepository.getSpendingSummary",
      async () => {
        const records = await prisma.receipt.findMany({
          select: { category: true, total: true },
        })

        const grouped = new Map<string, number>()
        for (const record of records) {
          const cat = record.category ?? "uncategorized"
          grouped.set(cat, (grouped.get(cat) ?? 0) + (record.total ?? 0))
        }

        return Array.from(grouped.entries()).map(([category, total]) => ({
          category,
          total,
        }))
      }
    )
  }

  async getSummary(): Promise<SpendingSummary> {
    return this.withErrorHandling("ReceiptRepository.getSummary", async () => {
      const records = await prisma.receipt.findMany({
        select: { category: true, total: true, date: true },
      })

      const byCategory = this.groupByCategory(records)
      const byMonth = this.groupByMonth(records)

      const totalReceipts = records.length
      const totalSpent = records.reduce((sum, r) => sum + (r.total ?? 0), 0)
      const averageTotal = totalReceipts > 0 ? totalSpent / totalReceipts : 0
      const topCategory = byCategory.length > 0 ? byCategory[0].category : null

      return { totalReceipts, totalSpent, byCategory, byMonth, averageTotal, topCategory }
    })
  }

  private groupByCategory(records: SummaryRecord[]): SpendingByCategory[] {
    const grouped = this.aggregate(records, (r) => r.category ?? "Uncategorized")
    return Array.from(grouped.entries())
      .map(([category, items]) => ({
        category,
        total: items.reduce((sum, r) => sum + (r.total ?? 0), 0),
        count: items.length,
      }))
      .sort((a, b) => b.total - a.total)
  }

  private groupByMonth(records: SummaryRecord[]): SpendingByMonth[] {
    const withDates = records.filter(
      (r): r is SummaryRecord & { date: Date } => r.date != null
    )
    const grouped = this.aggregate(
      withDates,
      (r) => r.date.toISOString().slice(0, 7)
    )
    return Array.from(grouped.entries())
      .map(([month, items]) => ({
        month,
        total: items.reduce((sum, r) => sum + (r.total ?? 0), 0),
        count: items.length,
      }))
      .sort((a, b) => a.month.localeCompare(b.month))
  }
}
