// ─── Shared Data Shape ────────────────────────────────────────────────────────

export interface ExtractedLineItem {
  name: string
  quantity: number
  price: number
  category: string
}

export interface ExtractedReceipt {
  merchant: string | null
  date: string | null       // ISO 8601 date string
  category: string | null
  subtotal: number | null
  tax: number | null
  tip: number | null
  total: number | null
  lineItems: ExtractedLineItem[]
  confidence: number        // 0-1 score Claude gives its own extraction
  imageBase64?: string | null
}

export interface CorrectionInput {
  receiptId: string
  field: string
  originalValue: string
  correctedValue: string
}

export interface CorrectionRecord extends CorrectionInput {
  id: string
  createdAt: Date
}

export interface CorrectionExample {
  field: string
  wrong: string
  correct: string
}

// ─── IExtractor ───────────────────────────────────────────────────────────────

/** Contract for any class that extracts structured data from a raw image. */
export interface IExtractor {
  /**
   * Accepts a base-64 encoded image and returns structured receipt data.
   * Implementations call the Anthropic vision API and parse the response.
   */
  extract(imageBase64: string, correctionExamples?: string): Promise<ExtractedReceipt>
}

// ─── IRepository ──────────────────────────────────────────────────────────────

/** Generic CRUD contract for Prisma-backed repositories. */
export interface IRepository<T> {
  /** Persist a new item and return the saved record. */
  save(item: T): Promise<T>

  /** Return every record of this type. */
  getAll(): Promise<T[]>

  /** Return a single record by primary key, or null if not found. */
  getById(id: string): Promise<T | null>

  /** Hard-delete a record by primary key. */
  delete(id: string): Promise<void>
}

// ─── Spending Summary ─────────────────────────────────────────────────────────

export interface SpendingByCategory {
  category: string
  total: number
  count: number
}

export interface SpendingByMonth {
  month: string
  total: number
  count: number
}

export interface SpendingSummary {
  totalReceipts: number
  totalSpent: number
  byCategory: SpendingByCategory[]
  byMonth: SpendingByMonth[]
  averageTotal: number
  topCategory: string | null
}

// ─── ICorrector ───────────────────────────────────────────────────────────────

/** Contract for managing user corrections to extracted receipt data. */
export interface ICorrector {
  /** Persist a correction made by the user. */
  save(correction: CorrectionInput): Promise<CorrectionRecord>

  /**
   * Return the N most-recent corrections across all receipts.
   * Used to surface patterns for few-shot prompt construction.
   */
  getRecent(limit?: number): Promise<CorrectionRecord[]>

  /**
   * Convert recent corrections into few-shot examples suitable
   * for injecting into the extraction prompt.
   */
  buildExamples(): Promise<string>
}
