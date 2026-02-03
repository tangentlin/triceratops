/**
 * Types for the diff module
 */

/**
 * Represents a range of lines in a document.
 * Lines are 0-indexed.
 */
export interface LineRange {
  /** Starting line index (inclusive) */
  start: number;
  /** Ending line index (exclusive) */
  end: number;
}

/**
 * Character-level diff within a line
 */
export interface CharDiff {
  /** Type of change */
  type: "equal" | "insert" | "delete";
  /** The text content */
  text: string;
}

/**
 * Classification of a chunk based on 3-way diff analysis
 */
export type ChunkKind =
  /** Lines are identical in all three documents */
  | "unchanged"
  /** Only ours changed relative to base (theirs matches base) */
  | "ours-only"
  /** Only theirs changed relative to base (ours matches base) */
  | "theirs-only"
  /** Both ours and theirs changed identically relative to base */
  | "both-same"
  /** Both ours and theirs changed differently relative to base - requires manual resolution */
  | "conflict";

/**
 * A chunk represents a contiguous region that differs between documents.
 * Each chunk has corresponding ranges in all four documents (base, ours, theirs, result).
 */
export interface Chunk {
  /** Unique identifier for this chunk */
  id: string;
  /** Classification of this chunk */
  kind: ChunkKind;
  /** Line range in the base document */
  baseRange: LineRange;
  /** Line range in ours document */
  oursRange: LineRange;
  /** Line range in theirs document */
  theirsRange: LineRange;
  /** Line range in the result document (may change as resolutions are applied) */
  resultRange: LineRange;
  /** Character-level diffs for ours vs base (for inline highlighting) */
  oursCharDiffs?: CharDiff[][];
  /** Character-level diffs for theirs vs base (for inline highlighting) */
  theirsCharDiffs?: CharDiff[][];
}

/**
 * Result of a 2-way diff operation (e.g., base vs ours)
 */
export interface DiffResult {
  /** Type of change */
  type: "equal" | "insert" | "delete" | "replace";
  /** Lines in the old/base document (for equal, delete, replace) */
  oldLines: string[];
  /** Lines in the new document (for equal, insert, replace) */
  newLines: string[];
  /** Range in the old document */
  oldRange: LineRange;
  /** Range in the new document */
  newRange: LineRange;
}

/**
 * Result of a 3-way diff/merge operation
 */
export interface Diff3Result {
  /** All chunks from the 3-way diff */
  chunks: Chunk[];
  /** Lines of the merged result (with non-conflicting changes applied) */
  mergedLines: string[];
  /** Whether there are any conflicts */
  hasConflicts: boolean;
  /** Number of conflicts */
  conflictCount: number;
}
