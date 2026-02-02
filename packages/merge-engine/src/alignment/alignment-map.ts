/**
 * Alignment map - builds visual to logical line mappings for synchronized scrolling.
 *
 * The alignment map ensures that corresponding lines across all four documents
 * are displayed at the same vertical position by inserting virtual spacer lines
 * where necessary.
 */

import type { Chunk } from "../diff/types.js";
import type { AlignmentEntry, SpacerLine } from "./types.js";

/**
 * AlignmentMap manages the visual-to-logical line mapping across all documents.
 */
export class AlignmentMap {
  private entries: AlignmentEntry[] = [];
  private baseTotalLines: number;
  private oursTotalLines: number;
  private theirsTotalLines: number;
  private resultTotalLines: number;

  constructor(
    baseTotalLines: number,
    oursTotalLines: number,
    theirsTotalLines: number,
    resultTotalLines: number,
    chunks: Chunk[],
  ) {
    this.baseTotalLines = baseTotalLines;
    this.oursTotalLines = oursTotalLines;
    this.theirsTotalLines = theirsTotalLines;
    this.resultTotalLines = resultTotalLines;
    this.buildAlignmentMap(chunks);
  }

  /**
   * Build the alignment map from chunks.
   */
  private buildAlignmentMap(chunks: Chunk[]): void {
    this.entries = [];

    // Track current position in each document
    let baseLine = 0;
    let oursLine = 0;
    let theirsLine = 0;
    let resultLine = 0;
    let visualRow = 0;

    for (const chunk of chunks) {
      // First, handle any lines before this chunk (should be handled by unchanged chunks)
      // The chunks should be contiguous, so we process each chunk's lines

      const baseCount = chunk.baseRange.end - chunk.baseRange.start;
      const oursCount = chunk.oursRange.end - chunk.oursRange.start;
      const theirsCount = chunk.theirsRange.end - chunk.theirsRange.start;
      const resultCount = chunk.resultRange.end - chunk.resultRange.start;

      // Find the maximum line count for this chunk to determine visual rows needed
      const maxCount = Math.max(baseCount, oursCount, theirsCount, resultCount);

      for (let i = 0; i < maxCount; i++) {
        const hasBase = i < baseCount;
        const hasOurs = i < oursCount;
        const hasTheirs = i < theirsCount;
        const hasResult = i < resultCount;

        this.entries.push({
          visualRow,
          baseLine: hasBase ? baseLine + i : -1,
          oursLine: hasOurs ? oursLine + i : -1,
          theirsLine: hasTheirs ? theirsLine + i : -1,
          resultLine: hasResult ? resultLine + i : -1,
          baseIsSpacer: !hasBase,
          oursIsSpacer: !hasOurs,
          theirsIsSpacer: !hasTheirs,
          resultIsSpacer: !hasResult,
        });

        visualRow++;
      }

      baseLine += baseCount;
      oursLine += oursCount;
      theirsLine += theirsCount;
      resultLine += resultCount;
    }
  }

  /**
   * Get the total number of visual rows.
   */
  get totalVisualRows(): number {
    return this.entries.length;
  }

  /**
   * Get the alignment entry for a visual row.
   */
  getEntryAtVisualRow(visualRow: number): AlignmentEntry | undefined {
    return this.entries[visualRow];
  }

  /**
   * Get the visual row for a logical line in a document.
   */
  visualRowAtLogicalLine(document: "base" | "ours" | "theirs" | "result", logicalLine: number): number {
    const field =
      document === "base" ? "baseLine" : document === "ours" ? "oursLine" : document === "theirs" ? "theirsLine" : "resultLine";

    for (let i = 0; i < this.entries.length; i++) {
      if (this.entries[i][field] === logicalLine) {
        return i;
      }
    }

    // If not found, return the last visual row
    return this.entries.length - 1;
  }

  /**
   * Get the logical line for a visual row in a document.
   * Returns -1 if the visual row is a spacer in that document.
   */
  logicalLineAtVisualRow(document: "base" | "ours" | "theirs" | "result", visualRow: number): number {
    if (visualRow < 0 || visualRow >= this.entries.length) {
      return -1;
    }

    const entry = this.entries[visualRow];
    switch (document) {
      case "base":
        return entry.baseLine;
      case "ours":
        return entry.oursLine;
      case "theirs":
        return entry.theirsLine;
      case "result":
        return entry.resultLine;
    }
  }

  /**
   * Get all spacers for a document.
   */
  getSpacersForDocument(document: "base" | "ours" | "theirs" | "result"): SpacerLine[] {
    const spacers: SpacerLine[] = [];
    const spacerField = `${document}IsSpacer` as keyof AlignmentEntry;

    let currentSpacerStart = -1;
    let currentSpacerCount = 0;

    for (let i = 0; i < this.entries.length; i++) {
      const isSpacer = this.entries[i][spacerField] as boolean;

      if (isSpacer) {
        if (currentSpacerStart === -1) {
          currentSpacerStart = i;
          currentSpacerCount = 1;
        } else {
          currentSpacerCount++;
        }
      } else {
        if (currentSpacerStart !== -1) {
          spacers.push({
            document,
            visualRow: currentSpacerStart,
            count: currentSpacerCount,
          });
          currentSpacerStart = -1;
          currentSpacerCount = 0;
        }
      }
    }

    // Handle trailing spacer
    if (currentSpacerStart !== -1) {
      spacers.push({
        document,
        visualRow: currentSpacerStart,
        count: currentSpacerCount,
      });
    }

    return spacers;
  }

  /**
   * Get all entries.
   */
  getAllEntries(): readonly AlignmentEntry[] {
    return this.entries;
  }

  /**
   * Find the logical line that should be inserted before for a spacer.
   * Useful for placing spacer widgets in CodeMirror.
   */
  getSpacerInsertPosition(document: "base" | "ours" | "theirs" | "result", visualRow: number): number {
    // Find the next non-spacer line in this document
    for (let i = visualRow; i < this.entries.length; i++) {
      const line = this.logicalLineAtVisualRow(document, i);
      if (line !== -1) {
        return line;
      }
    }

    // If no line after, insert at the end
    switch (document) {
      case "base":
        return this.baseTotalLines;
      case "ours":
        return this.oursTotalLines;
      case "theirs":
        return this.theirsTotalLines;
      case "result":
        return this.resultTotalLines;
    }
  }
}
