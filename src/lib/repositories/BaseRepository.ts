import type { IRepository } from "@/lib/interfaces"

/**
 * BaseRepository<T, PrismaModel> — shared CRUD scaffolding for all repositories.
 *
 * T            = the domain type returned to callers (e.g. ExtractedReceipt)
 * PrismaModel  = the raw Prisma record shape (e.g. Prisma receipt row)
 *
 * Subclasses implement the abstract methods with table-specific Prisma calls
 * and implement mapToDomain() to convert raw rows into the domain type T.
 */
export abstract class BaseRepository<T, PrismaModel> implements IRepository<T> {
  // ─── Abstract hooks (subclass responsibility) ───────────────────────────────

  /** Convert a raw Prisma record into the domain type T. */
  protected abstract mapToDomain(record: PrismaModel): T

  abstract save(item: T): Promise<T>
  abstract getAll(): Promise<T[]>
  abstract getById(id: string): Promise<T | null>
  abstract delete(id: string): Promise<void>

  // ─── Shared helpers ─────────────────────────────────────────────────────────

  /** Wraps any DB operation in try/catch and re-throws with operation context. */
  protected async withErrorHandling<R>(
    operation: string,
    fn: () => Promise<R>
  ): Promise<R> {
    try {
      return await fn()
    } catch (error) {
      throw new Error(
        `${operation} failed: ${error instanceof Error ? error.message : String(error)}`
      )
    }
  }

  /** Groups an array of items by a string key. Subclasses use this for aggregations. */
  protected aggregate<R>(
    items: R[],
    keyFn: (item: R) => string
  ): Map<string, R[]> {
    const map = new Map<string, R[]>()
    for (const item of items) {
      const key = keyFn(item)
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(item)
    }
    return map
  }
}
