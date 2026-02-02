/**
 * Types for the conflict module
 */

/**
 * Status of a conflict resolution
 */
export type ConflictStatus =
  /** Conflict has not been resolved */
  | "unresolved"
  /** Resolved by accepting ours */
  | "resolved-ours"
  /** Resolved by accepting theirs */
  | "resolved-theirs"
  /** Resolved by accepting both (ours first) */
  | "resolved-both-ours-first"
  /** Resolved by accepting both (theirs first) */
  | "resolved-both-theirs-first"
  /** Resolved by manual edit */
  | "resolved-manual";

/**
 * Represents a resolution action that can be applied to a conflict
 */
export interface Resolution {
  /** The chunk ID this resolution applies to */
  chunkId: string;
  /** How the conflict was resolved */
  status: ConflictStatus;
  /** The resulting lines after resolution */
  resultLines: string[];
}

/**
 * State of a single conflict
 */
export interface ConflictState {
  /** The chunk ID */
  chunkId: string;
  /** Current resolution status */
  status: ConflictStatus;
  /** The base lines for this conflict */
  baseLines: string[];
  /** The ours lines for this conflict */
  oursLines: string[];
  /** The theirs lines for this conflict */
  theirsLines: string[];
  /** The current result lines (may be edited) */
  currentResultLines: string[];
  /** Whether this conflict has been manually edited */
  wasManuallyEdited: boolean;
}
