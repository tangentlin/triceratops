/**
 * Line-level diff using Longest Common Subsequence (LCS) algorithm.
 * Uses diff-match-patch for the core diffing logic.
 */

import DiffMatchPatch from "diff-match-patch";
import type { DiffResult, LineRange } from "./types.js";

const dmp = new DiffMatchPatch();

/**
 * Compute line-level diff between two texts.
 * Returns a list of diff operations (equal, insert, delete, replace).
 */
export function diffLines(oldText: string, newText: string): DiffResult[] {
  const oldLines = splitLines(oldText);
  const newLines = splitLines(newText);

  // Convert lines to characters for diff-match-patch
  // This is a standard technique to do line-level diffs
  const { chars1, chars2, lineArray } = linesToChars(oldLines, newLines);

  // Run the diff on the character representation
  const diffs = dmp.diff_main(chars1, chars2, false);
  dmp.diff_cleanupSemantic(diffs);

  // Convert back to line-level diffs
  return charsToLineDiffs(diffs, lineArray, oldLines, newLines);
}

/**
 * Split text into lines, preserving line endings.
 */
function splitLines(text: string): string[] {
  if (text === "") return [];
  // Split on newlines but keep track of line content
  const lines = text.split("\n");
  return lines;
}

/**
 * Convert arrays of lines to single-char representations for diffing.
 * Each unique line gets mapped to a unique character.
 */
function linesToChars(
  oldLines: string[],
  newLines: string[],
): {
  chars1: string;
  chars2: string;
  lineArray: string[];
} {
  const lineArray: string[] = [];
  const lineHash = new Map<string, number>();

  function encodeLines(lines: string[]): string {
    let chars = "";
    for (const line of lines) {
      if (lineHash.has(line)) {
        chars += String.fromCharCode(lineHash.get(line)!);
      } else {
        const charCode = lineArray.length;
        lineArray.push(line);
        lineHash.set(line, charCode);
        chars += String.fromCharCode(charCode);
      }
    }
    return chars;
  }

  const chars1 = encodeLines(oldLines);
  const chars2 = encodeLines(newLines);

  return { chars1, chars2, lineArray };
}

/**
 * Convert character-level diffs back to line-level DiffResults.
 */
function charsToLineDiffs(
  diffs: [number, string][],
  lineArray: string[],
  oldLines: string[],
  newLines: string[],
): DiffResult[] {
  const results: DiffResult[] = [];
  let oldIndex = 0;
  let newIndex = 0;

  // Group consecutive operations
  let i = 0;
  while (i < diffs.length) {
    const [op, chars] = diffs[i];
    const lines = Array.from(chars).map((c) => lineArray[c.charCodeAt(0)]);
    const lineCount = lines.length;

    if (op === DiffMatchPatch.DIFF_EQUAL) {
      // Equal - lines are the same in both
      if (lineCount > 0) {
        results.push({
          type: "equal",
          oldLines: lines,
          newLines: lines,
          oldRange: { start: oldIndex, end: oldIndex + lineCount },
          newRange: { start: newIndex, end: newIndex + lineCount },
        });
      }
      oldIndex += lineCount;
      newIndex += lineCount;
      i++;
    } else if (op === DiffMatchPatch.DIFF_DELETE) {
      // Check if next operation is an insert (which makes this a replace)
      if (i + 1 < diffs.length && diffs[i + 1][0] === DiffMatchPatch.DIFF_INSERT) {
        const [, insertChars] = diffs[i + 1];
        const insertLines = Array.from(insertChars).map((c) => lineArray[c.charCodeAt(0)]);
        const insertCount = insertLines.length;

        results.push({
          type: "replace",
          oldLines: lines,
          newLines: insertLines,
          oldRange: { start: oldIndex, end: oldIndex + lineCount },
          newRange: { start: newIndex, end: newIndex + insertCount },
        });

        oldIndex += lineCount;
        newIndex += insertCount;
        i += 2;
      } else {
        // Pure delete
        results.push({
          type: "delete",
          oldLines: lines,
          newLines: [],
          oldRange: { start: oldIndex, end: oldIndex + lineCount },
          newRange: { start: newIndex, end: newIndex },
        });
        oldIndex += lineCount;
        i++;
      }
    } else if (op === DiffMatchPatch.DIFF_INSERT) {
      // Pure insert
      results.push({
        type: "insert",
        oldLines: [],
        newLines: lines,
        oldRange: { start: oldIndex, end: oldIndex },
        newRange: { start: newIndex, end: newIndex + lineCount },
      });
      newIndex += lineCount;
      i++;
    } else {
      i++;
    }
  }

  return results;
}

/**
 * Find which lines in newText correspond to which lines in oldText.
 * Returns an array where result[newLineIndex] = oldLineIndex or -1 if inserted.
 */
export function computeLineMapping(oldText: string, newText: string): number[] {
  const diffs = diffLines(oldText, newText);
  const oldLines = splitLines(oldText);
  const newLines = splitLines(newText);
  const mapping: number[] = new Array(newLines.length).fill(-1);

  for (const diff of diffs) {
    if (diff.type === "equal") {
      for (let i = 0; i < diff.newRange.end - diff.newRange.start; i++) {
        mapping[diff.newRange.start + i] = diff.oldRange.start + i;
      }
    }
  }

  return mapping;
}
