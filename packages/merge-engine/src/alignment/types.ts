/**
 * Types for the alignment module
 */

/**
 * Represents a spacer line that should be inserted for visual alignment.
 */
export interface SpacerLine {
  /** The document this spacer appears in */
  document: "base" | "ours" | "theirs" | "result";
  /** The visual row where this spacer appears */
  visualRow: number;
  /** Number of spacer lines to insert */
  count: number;
}

/**
 * An entry in the alignment map that describes how lines align across documents.
 */
export interface AlignmentEntry {
  /** Visual row index (0-indexed) */
  visualRow: number;
  /** Logical line in base document (-1 if spacer) */
  baseLine: number;
  /** Logical line in ours document (-1 if spacer) */
  oursLine: number;
  /** Logical line in theirs document (-1 if spacer) */
  theirsLine: number;
  /** Logical line in result document (-1 if spacer) */
  resultLine: number;
  /** Whether this row is a spacer in base */
  baseIsSpacer: boolean;
  /** Whether this row is a spacer in ours */
  oursIsSpacer: boolean;
  /** Whether this row is a spacer in theirs */
  theirsIsSpacer: boolean;
  /** Whether this row is a spacer in result */
  resultIsSpacer: boolean;
}
