/**
 * Conflict state machine - manages the state of individual conflicts.
 */

import type { Chunk } from "../diff/types.js";
import type { ConflictState, ConflictStatus, Resolution } from "./types.js";

/**
 * Creates initial conflict state from a chunk.
 */
export function createConflictState(
  chunk: Chunk,
  baseLines: string[],
  oursLines: string[],
  theirsLines: string[],
): ConflictState {
  // Extract the relevant lines for this chunk
  const baseChunkLines = baseLines.slice(chunk.baseRange.start, chunk.baseRange.end);
  const oursChunkLines = oursLines.slice(chunk.oursRange.start, chunk.oursRange.end);
  const theirsChunkLines = theirsLines.slice(chunk.theirsRange.start, chunk.theirsRange.end);

  return {
    chunkId: chunk.id,
    status: "unresolved",
    baseLines: baseChunkLines,
    oursLines: oursChunkLines,
    theirsLines: theirsChunkLines,
    currentResultLines: [...oursChunkLines], // Default to ours
    wasManuallyEdited: false,
  };
}

/**
 * Apply a resolution to a conflict state.
 */
export function applyResolution(state: ConflictState, status: ConflictStatus): ConflictState {
  let resultLines: string[];

  switch (status) {
    case "unresolved":
      resultLines = [...state.oursLines];
      break;
    case "resolved-ours":
      resultLines = [...state.oursLines];
      break;
    case "resolved-theirs":
      resultLines = [...state.theirsLines];
      break;
    case "resolved-both-ours-first":
      resultLines = [...state.oursLines, ...state.theirsLines];
      break;
    case "resolved-both-theirs-first":
      resultLines = [...state.theirsLines, ...state.oursLines];
      break;
    case "resolved-manual":
      // Keep current result lines for manual
      resultLines = state.currentResultLines;
      break;
    default:
      resultLines = state.currentResultLines;
  }

  return {
    ...state,
    status,
    currentResultLines: resultLines,
    wasManuallyEdited: status === "resolved-manual",
  };
}

/**
 * Apply a manual edit to a conflict state.
 */
export function applyManualEdit(state: ConflictState, newLines: string[]): ConflictState {
  return {
    ...state,
    status: "resolved-manual",
    currentResultLines: [...newLines],
    wasManuallyEdited: true,
  };
}

/**
 * Check if a conflict is resolved.
 */
export function isResolved(state: ConflictState): boolean {
  return state.status !== "unresolved";
}

/**
 * Get the resolution for a conflict state.
 */
export function getResolution(state: ConflictState): Resolution {
  return {
    chunkId: state.chunkId,
    status: state.status,
    resultLines: [...state.currentResultLines],
  };
}

/**
 * ConflictManager manages all conflicts in a merge operation.
 */
export class ConflictManager {
  private conflicts: Map<string, ConflictState> = new Map();
  private orderedChunkIds: string[] = [];

  constructor(
    chunks: Chunk[],
    baseLines: string[],
    oursLines: string[],
    theirsLines: string[],
  ) {
    for (const chunk of chunks) {
      if (chunk.kind === "conflict") {
        const state = createConflictState(chunk, baseLines, oursLines, theirsLines);
        this.conflicts.set(chunk.id, state);
        this.orderedChunkIds.push(chunk.id);
      }
    }
  }

  /**
   * Get the total number of conflicts.
   */
  get totalCount(): number {
    return this.conflicts.size;
  }

  /**
   * Get the number of resolved conflicts.
   */
  get resolvedCount(): number {
    let count = 0;
    for (const state of this.conflicts.values()) {
      if (isResolved(state)) {
        count++;
      }
    }
    return count;
  }

  /**
   * Get the number of unresolved conflicts.
   */
  get unresolvedCount(): number {
    return this.totalCount - this.resolvedCount;
  }

  /**
   * Check if all conflicts are resolved.
   */
  get allResolved(): boolean {
    return this.unresolvedCount === 0;
  }

  /**
   * Get a conflict state by chunk ID.
   */
  getConflict(chunkId: string): ConflictState | undefined {
    return this.conflicts.get(chunkId);
  }

  /**
   * Get all conflict states.
   */
  getAllConflicts(): ConflictState[] {
    return this.orderedChunkIds.map((id) => this.conflicts.get(id)!);
  }

  /**
   * Get all unresolved conflicts.
   */
  getUnresolvedConflicts(): ConflictState[] {
    return this.getAllConflicts().filter((c) => !isResolved(c));
  }

  /**
   * Apply a resolution to a conflict.
   */
  resolve(chunkId: string, status: ConflictStatus): ConflictState | undefined {
    const current = this.conflicts.get(chunkId);
    if (!current) return undefined;

    const updated = applyResolution(current, status);
    this.conflicts.set(chunkId, updated);
    return updated;
  }

  /**
   * Apply a manual edit to a conflict.
   */
  manualEdit(chunkId: string, newLines: string[]): ConflictState | undefined {
    const current = this.conflicts.get(chunkId);
    if (!current) return undefined;

    const updated = applyManualEdit(current, newLines);
    this.conflicts.set(chunkId, updated);
    return updated;
  }

  /**
   * Get the chunk ID of the next unresolved conflict after the given chunk.
   */
  getNextUnresolved(currentChunkId?: string): string | undefined {
    const currentIndex = currentChunkId ? this.orderedChunkIds.indexOf(currentChunkId) : -1;

    // Search from current position to end
    for (let i = currentIndex + 1; i < this.orderedChunkIds.length; i++) {
      const state = this.conflicts.get(this.orderedChunkIds[i])!;
      if (!isResolved(state)) {
        return this.orderedChunkIds[i];
      }
    }

    // Wrap around and search from beginning
    for (let i = 0; i <= currentIndex; i++) {
      const state = this.conflicts.get(this.orderedChunkIds[i])!;
      if (!isResolved(state)) {
        return this.orderedChunkIds[i];
      }
    }

    return undefined;
  }

  /**
   * Get the chunk ID of the previous unresolved conflict before the given chunk.
   */
  getPreviousUnresolved(currentChunkId?: string): string | undefined {
    const currentIndex = currentChunkId
      ? this.orderedChunkIds.indexOf(currentChunkId)
      : this.orderedChunkIds.length;

    // Search from current position to beginning
    for (let i = currentIndex - 1; i >= 0; i--) {
      const state = this.conflicts.get(this.orderedChunkIds[i])!;
      if (!isResolved(state)) {
        return this.orderedChunkIds[i];
      }
    }

    // Wrap around and search from end
    for (let i = this.orderedChunkIds.length - 1; i >= currentIndex; i--) {
      const state = this.conflicts.get(this.orderedChunkIds[i])!;
      if (!isResolved(state)) {
        return this.orderedChunkIds[i];
      }
    }

    return undefined;
  }
}
