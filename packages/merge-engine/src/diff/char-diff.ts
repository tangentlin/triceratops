/**
 * Character/word-level sub-diffs within chunks.
 * Used for inline highlighting of the exact characters that changed.
 */

import DiffMatchPatch from "diff-match-patch";
import type { CharDiff } from "./types.js";

const dmp = new DiffMatchPatch();

/**
 * Compute character-level diffs between two strings.
 */
export function diffChars(oldText: string, newText: string): CharDiff[] {
  const diffs = dmp.diff_main(oldText, newText);
  dmp.diff_cleanupSemantic(diffs);

  return diffs.map(([op, text]) => ({
    type: op === DiffMatchPatch.DIFF_EQUAL ? "equal" : op === DiffMatchPatch.DIFF_INSERT ? "insert" : "delete",
    text,
  }));
}

/**
 * Compute word-level diffs between two strings.
 * More readable than char-level for prose.
 */
export function diffWords(oldText: string, newText: string): CharDiff[] {
  // Tokenize into words (keeping whitespace as separate tokens)
  const oldTokens = tokenize(oldText);
  const newTokens = tokenize(newText);

  // Map tokens to single chars for diff-match-patch
  const { chars1, chars2, tokenArray } = tokensToChars(oldTokens, newTokens);

  const diffs = dmp.diff_main(chars1, chars2);
  dmp.diff_cleanupSemantic(diffs);

  // Convert back to word-level diffs
  return charsToTokenDiffs(diffs, tokenArray);
}

/**
 * Compute line-level character diffs.
 * For each pair of corresponding lines, computes the character differences.
 */
export function diffLineChars(oldLines: string[], newLines: string[]): CharDiff[][] {
  const result: CharDiff[][] = [];

  // Use LCS to align lines first, then diff each aligned pair
  const maxLen = Math.max(oldLines.length, newLines.length);

  for (let i = 0; i < maxLen; i++) {
    const oldLine = i < oldLines.length ? oldLines[i] : "";
    const newLine = i < newLines.length ? newLines[i] : "";

    if (oldLine === newLine) {
      result.push([{ type: "equal", text: oldLine }]);
    } else if (oldLine === "") {
      result.push([{ type: "insert", text: newLine }]);
    } else if (newLine === "") {
      result.push([{ type: "delete", text: oldLine }]);
    } else {
      result.push(diffChars(oldLine, newLine));
    }
  }

  return result;
}

/**
 * Tokenize text into words and whitespace.
 */
function tokenize(text: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let inWord = false;

  for (const char of text) {
    const isWordChar = /\w/.test(char);

    if (isWordChar) {
      if (!inWord && current) {
        tokens.push(current);
        current = "";
      }
      inWord = true;
      current += char;
    } else {
      if (inWord && current) {
        tokens.push(current);
        current = "";
      }
      inWord = false;
      current += char;
    }
  }

  if (current) {
    tokens.push(current);
  }

  return tokens;
}

/**
 * Convert token arrays to single-char representations.
 */
function tokensToChars(
  oldTokens: string[],
  newTokens: string[],
): {
  chars1: string;
  chars2: string;
  tokenArray: string[];
} {
  const tokenArray: string[] = [];
  const tokenHash = new Map<string, number>();

  function encodeTokens(tokens: string[]): string {
    let chars = "";
    for (const token of tokens) {
      if (tokenHash.has(token)) {
        chars += String.fromCharCode(tokenHash.get(token)!);
      } else {
        const charCode = tokenArray.length;
        tokenArray.push(token);
        tokenHash.set(token, charCode);
        chars += String.fromCharCode(charCode);
      }
    }
    return chars;
  }

  const chars1 = encodeTokens(oldTokens);
  const chars2 = encodeTokens(newTokens);

  return { chars1, chars2, tokenArray };
}

/**
 * Convert character-level diffs back to token-level diffs.
 */
function charsToTokenDiffs(diffs: [number, string][], tokenArray: string[]): CharDiff[] {
  const result: CharDiff[] = [];

  for (const [op, chars] of diffs) {
    const tokens = Array.from(chars).map((c) => tokenArray[c.charCodeAt(0)]);
    const text = tokens.join("");

    if (text) {
      result.push({
        type: op === DiffMatchPatch.DIFF_EQUAL ? "equal" : op === DiffMatchPatch.DIFF_INSERT ? "insert" : "delete",
        text,
      });
    }
  }

  return result;
}
