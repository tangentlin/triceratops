/**
 * Conflict module - exports for conflict management
 */

export * from "./types.js";
export {
  createConflictState,
  applyResolution,
  applyManualEdit,
  isResolved,
  getResolution,
  ConflictManager,
} from "./conflict-state.js";
export { applyResolutions, recalculateResultRanges, getResultLinesForChunk } from "./resolver.js";
