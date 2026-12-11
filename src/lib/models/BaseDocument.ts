/**
 * BaseDocument — root of the domain model hierarchy.
 *
 * Every persisted entity (Receipt, LineItem, Correction) extends this class
 * so they all share the same identity and timestamp shape that Prisma stores.
 * Subclasses must implement `validate()` to enforce their own business rules
 * before a save is attempted.
 */
export abstract class BaseDocument {
  readonly id: string;
  readonly createdAt: Date;

  constructor(id: string, createdAt: Date) {
    this.id = id;
    this.createdAt = createdAt;
  }

  /**
   * Enforce model-level invariants (required fields, value ranges, etc.).
   * Called by the repository before persisting.
   * Should throw a descriptive Error when validation fails.
   */
  abstract validate(): void;

  /** Returns a plain-object snapshot — useful for logging and API responses. */
  toJSON(): Record<string, unknown> {
    return { id: this.id, createdAt: this.createdAt };
  }
}
