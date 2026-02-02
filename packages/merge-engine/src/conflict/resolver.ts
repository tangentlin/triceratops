/**
 * Conflict resolver - applies resolutions to the result document.
 */

import type { Chunk } from "../diff/types.js";
import type { ConflictState, Resolution } from "./types.js";

/**
 * Apply resolutions to the merged lines to produce the final result.
 */
export function applyResolutions(
  initialMergedLines: string[],
  chunks: Chunk[],
  conflictStates: Map<string, ConflictState>,
): string[] {
  // Sort chunks by result range start position
  const sortedChunks = [...chunks].sort((a, b) => a.resultRange.start - b.resultRange.start);

  // Build the result by replacing conflict regions
  const result: string[] = [...initialMergedLines];

  // We need to track offset changes as we replace regions
  let offset = 0;

  for (const chunk of sortedChunks) {
    if (chunk.kind !== "conflict") continue;

    const state = conflictStates.get(chunk.id);
    if (!state) continue;

    const adjustedStart = chunk.resultRange.start + offset;
    const adjustedEnd = chunk.resultRange.end + offset;
    const originalLength = adjustedEnd - adjustedStart;

    // Replace the region
    result.splice(adjustedStart, originalLength, ...state.currentResultLines);

    // Update offset
    offset += state.currentResultLines.length - originalLength;
  }

  return result;
}

/**
 * Calculate the new result ranges after resolutions are applied.
 */
export function recalculateResultRanges(
  chunks: Chunk[],
  conflictStates: Map<string, ConflictState>,
): Map<string, { start: number; end: number }> {
  const newRanges = new Map<string, { start: number; end: number }>();
  let offset = 0;

  for (const chunk of chunks) {
    const adjustedStart = chunk.resultRange.start + offset;

    if (chunk.kind === "conflict") {
      const state = conflictStates.get(chunk.id);
      if (state) {
        const newLength = state.currentResultLines.length;
        const originalLength = chunk.resultRange.end - chunk.resultRange.start;
        newRanges.set(chunk.id, {
          start: adjustedStart,
          end: adjustedStart + newLength,
        });
        offset += newLength - originalLength;
      } else {
        newRanges.set(chunk.id, {
          start: adjustedStart,
          end: adjustedStart + (chunk.resultRange.end - chunk.resultRange.start),
        });
      }
    } else {
      const length = chunk.resultRange.end - chunk.resultRange.start;
      newRanges.set(chunk.id, {
        start: adjustedStart,
        end: adjustedStart + length,
      });
    }
  }

  return newRanges;
}

/**
 * Get the lines that should be displayed in the result for a chunk.
 */
export function getResultLinesForChunk(
  chunk: Chunk,
  mergedLines: string[],
  conflictStates: Map<string, ConflictState>,
): string[] {
  if (chunk.kind === "conflict") {
    const state = conflictStates.get(chunk.id);
    if (state) {
      return state.currentResultLines;
    }
  }

  return mergedLines.slice(chunk.resultRange.start, chunk.resultRange.end);
}
