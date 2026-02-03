/**
 * Triceratops Merge Engine
 *
 * A pure TypeScript implementation of 3-way merge with:
 * - diff3 algorithm for detecting changes and conflicts
 * - Alignment mapping for synchronized scrolling
 * - Conflict state management with resolution tracking
 * - Result document with undo/redo support
 */

// Main engine facade
export { MergeEngine, type MergeInput, type MergeEngineListener } from "./engine.js";

// Diff module
export * from "./diff/index.js";

// Alignment module
export * from "./alignment/index.js";

// Conflict module
export * from "./conflict/index.js";

// Result module
export * from "./result/index.js";

export const VERSION = "0.1.0";
