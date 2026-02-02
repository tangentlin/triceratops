/**
 * Diff module - exports for 3-way diff operations
 */

export * from "./types.js";
export { diffLines, computeLineMapping } from "./lcs.js";
export { diff3, resetChunkIdCounter } from "./diff3.js";
export { diffChars, diffWords, diffLineChars } from "./char-diff.js";
