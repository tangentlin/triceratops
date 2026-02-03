/**
 * 3-way merge algorithm.
 *
 * Given base, ours, and theirs texts, computes:
 * - A list of chunks with classifications
 * - A merged result with non-conflicting changes applied
 */

import { diffLines } from "./lcs.js";
import type { Chunk, ChunkKind, Diff3Result, DiffResult, LineRange } from "./types.js";

let chunkIdCounter = 0;

function generateChunkId(): string {
  return `chunk-${++chunkIdCounter}`;
}

/**
 * Reset chunk ID counter (useful for testing)
 */
export function resetChunkIdCounter(): void {
  chunkIdCounter = 0;
}

/**
 * Perform a 3-way diff/merge on base, ours, and theirs texts.
 */
export function diff3(base: string, ours: string, theirs: string): Diff3Result {
  const baseLines = splitLines(base);
  const oursLines = splitLines(ours);
  const theirsLines = splitLines(theirs);

  // Compute pairwise diffs
  const baseOursDiffs = diffLines(base, ours);
  const baseTheirsDiffs = diffLines(base, theirs);

  // Convert diffs to hunks (change regions)
  const oursHunks = diffsToHunks(baseOursDiffs);
  const theirsHunks = diffsToHunks(baseTheirsDiffs);

  // Merge hunks to find overlap and classify
  const { chunks, mergedLines } = mergeHunks(baseLines, oursLines, theirsLines, oursHunks, theirsHunks);

  const conflictCount = chunks.filter((c) => c.kind === "conflict").length;

  return {
    chunks,
    mergedLines,
    hasConflicts: conflictCount > 0,
    conflictCount,
  };
}

function splitLines(text: string): string[] {
  if (text === "") return [];
  return text.split("\n");
}

/**
 * A hunk represents a change region
 */
interface Hunk {
  /** Start line in base (inclusive) */
  baseStart: number;
  /** End line in base (exclusive) */
  baseEnd: number;
  /** Start line in new doc (inclusive) */
  newStart: number;
  /** End line in new doc (exclusive) */
  newEnd: number;
  /** Lines in the new document for this hunk */
  newLines: string[];
}

/**
 * Convert diff operations to hunks (non-equal regions)
 */
function diffsToHunks(diffs: DiffResult[]): Hunk[] {
  const hunks: Hunk[] = [];

  for (const diff of diffs) {
    if (diff.type !== "equal") {
      hunks.push({
        baseStart: diff.oldRange.start,
        baseEnd: diff.oldRange.end,
        newStart: diff.newRange.start,
        newEnd: diff.newRange.end,
        newLines: diff.newLines,
      });
    }
  }

  return hunks;
}

interface MergeResult {
  chunks: Chunk[];
  mergedLines: string[];
}

/**
 * Merge hunks from ours and theirs to produce chunks and merged output.
 * Uses a sweep-line algorithm over base line positions.
 */
function mergeHunks(
  baseLines: string[],
  oursLines: string[],
  theirsLines: string[],
  oursHunks: Hunk[],
  theirsHunks: Hunk[],
): MergeResult {
  const chunks: Chunk[] = [];
  const mergedLines: string[] = [];

  // Build a map of base positions to hunks
  // For each position in base, we need to know what ours/theirs do there
  let oursIdx = 0;
  let theirsIdx = 0;
  let basePos = 0;
  let oursPos = 0;
  let theirsPos = 0;
  let resultPos = 0;

  while (basePos <= baseLines.length || oursIdx < oursHunks.length || theirsIdx < theirsHunks.length) {
    // Get current hunks that start at or before basePos
    const oursHunk = oursIdx < oursHunks.length ? oursHunks[oursIdx] : null;
    const theirsHunk = theirsIdx < theirsHunks.length ? theirsHunks[theirsIdx] : null;

    // Find the next interesting position
    const oursStart = oursHunk?.baseStart ?? Infinity;
    const theirsStart = theirsHunk?.baseStart ?? Infinity;
    const nextPos = Math.min(baseLines.length, oursStart, theirsStart);

    // If we're past the end and no more hunks, we're done
    if (basePos >= baseLines.length && oursHunk === null && theirsHunk === null) {
      break;
    }

    // Handle unchanged region before next hunk
    if (basePos < nextPos) {
      const unchangedLines = baseLines.slice(basePos, nextPos);
      const unchangedCount = nextPos - basePos;

      if (unchangedCount > 0) {
        chunks.push(createChunk(
          "unchanged",
          { start: basePos, end: nextPos },
          { start: oursPos, end: oursPos + unchangedCount },
          { start: theirsPos, end: theirsPos + unchangedCount },
          { start: resultPos, end: resultPos + unchangedCount },
        ));
        mergedLines.push(...unchangedLines);
        oursPos += unchangedCount;
        theirsPos += unchangedCount;
        resultPos += unchangedCount;
      }
      basePos = nextPos;
      continue;
    }

    // Now we're at a hunk position - determine overlap
    const oursActive = oursHunk !== null && oursHunk.baseStart <= basePos && basePos < Math.max(oursHunk.baseEnd, oursHunk.baseStart + 1);
    const theirsActive = theirsHunk !== null && theirsHunk.baseStart <= basePos && basePos < Math.max(theirsHunk.baseEnd, theirsHunk.baseStart + 1);

    // Determine the extent of this change region
    let regionEnd = basePos;
    if (oursActive && theirsActive) {
      // Both have changes - find overlapping region
      regionEnd = Math.max(oursHunk!.baseEnd, theirsHunk!.baseEnd);
    } else if (oursActive) {
      regionEnd = oursHunk!.baseEnd;
    } else if (theirsActive) {
      regionEnd = theirsHunk!.baseEnd;
    } else {
      // No hunks active at this position - move forward
      basePos++;
      continue;
    }

    // For insertions, baseEnd == baseStart, handle that case
    if (regionEnd === basePos) {
      regionEnd = basePos;
    }

    // Get the content for this region from each side
    const baseContent = baseLines.slice(basePos, Math.max(basePos, regionEnd));

    let oursContent: string[];
    let oursNewStart: number;
    let oursNewEnd: number;
    if (oursActive && oursHunk) {
      oursContent = oursHunk.newLines;
      oursNewStart = oursPos;
      oursNewEnd = oursPos + oursHunk.newLines.length;
    } else {
      oursContent = baseContent;
      oursNewStart = oursPos;
      oursNewEnd = oursPos + baseContent.length;
    }

    let theirsContent: string[];
    let theirsNewStart: number;
    let theirsNewEnd: number;
    if (theirsActive && theirsHunk) {
      theirsContent = theirsHunk.newLines;
      theirsNewStart = theirsPos;
      theirsNewEnd = theirsPos + theirsHunk.newLines.length;
    } else {
      theirsContent = baseContent;
      theirsNewStart = theirsPos;
      theirsNewEnd = theirsPos + baseContent.length;
    }

    // Classify this region
    let kind: ChunkKind;
    let resultContent: string[];

    if (!oursActive && !theirsActive) {
      kind = "unchanged";
      resultContent = baseContent;
    } else if (oursActive && !theirsActive) {
      kind = "ours-only";
      resultContent = oursContent;
    } else if (!oursActive && theirsActive) {
      kind = "theirs-only";
      resultContent = theirsContent;
    } else {
      // Both changed - check if identical
      if (arraysEqual(oursContent, theirsContent)) {
        kind = "both-same";
        resultContent = oursContent;
      } else {
        kind = "conflict";
        resultContent = oursContent; // Default to ours for conflicts
      }
    }

    chunks.push(createChunk(
      kind,
      { start: basePos, end: Math.max(basePos, regionEnd) },
      { start: oursNewStart, end: oursNewEnd },
      { start: theirsNewStart, end: theirsNewEnd },
      { start: resultPos, end: resultPos + resultContent.length },
    ));
    mergedLines.push(...resultContent);

    // Update positions
    if (oursActive && oursHunk) {
      oursPos += oursHunk.newLines.length;
      oursIdx++;
    } else {
      oursPos += baseContent.length;
    }

    if (theirsActive && theirsHunk) {
      theirsPos += theirsHunk.newLines.length;
      theirsIdx++;
    } else {
      theirsPos += baseContent.length;
    }

    resultPos += resultContent.length;
    basePos = Math.max(basePos + 1, regionEnd);
  }

  return { chunks, mergedLines };
}

function createChunk(
  kind: ChunkKind,
  baseRange: LineRange,
  oursRange: LineRange,
  theirsRange: LineRange,
  resultRange: LineRange,
): Chunk {
  return {
    id: generateChunkId(),
    kind,
    baseRange,
    oursRange,
    theirsRange,
    resultRange,
  };
}

function arraysEqual<T>(a: T[], b: T[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}
