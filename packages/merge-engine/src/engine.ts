/**
 * MergeEngine - The main facade for 3-way merge operations.
 *
 * This class provides a unified interface for:
 * - Computing 3-way diffs
 * - Managing conflict states
 * - Tracking alignment for synchronized scrolling
 * - Managing the result document with undo/redo
 */

import { diff3, resetChunkIdCounter } from "./diff/index.js";
import type { Chunk, Diff3Result } from "./diff/types.js";
import { AlignmentMap } from "./alignment/index.js";
import { ConflictManager, applyResolutions } from "./conflict/index.js";
import type { ConflictState, ConflictStatus } from "./conflict/types.js";
import { ResultDocument, type UndoableAction } from "./result/index.js";

/**
 * Input documents for a 3-way merge
 */
export interface MergeInput {
  /** The common ancestor (base) */
  base: string;
  /** The current branch version (ours/local) */
  ours: string;
  /** The incoming branch version (theirs/remote) */
  theirs: string;
}

/**
 * Callback for when the engine state changes
 */
export type MergeEngineListener = (engine: MergeEngine) => void;

/**
 * MergeEngine provides the main API for 3-way merge operations.
 */
export class MergeEngine {
  private baseText: string;
  private oursText: string;
  private theirsText: string;
  private baseLines: string[];
  private oursLines: string[];
  private theirsLines: string[];

  private diff3Result: Diff3Result;
  private alignmentMap: AlignmentMap;
  private conflictManager: ConflictManager;
  private resultDoc: ResultDocument;

  private listeners: Set<MergeEngineListener> = new Set();

  constructor(input: MergeInput) {
    this.baseText = input.base;
    this.oursText = input.ours;
    this.theirsText = input.theirs;

    this.baseLines = this.splitLines(input.base);
    this.oursLines = this.splitLines(input.ours);
    this.theirsLines = this.splitLines(input.theirs);

    // Reset chunk ID counter for fresh IDs
    resetChunkIdCounter();

    // Compute 3-way diff
    this.diff3Result = diff3(input.base, input.ours, input.theirs);

    // Build alignment map
    this.alignmentMap = new AlignmentMap(
      this.baseLines.length,
      this.oursLines.length,
      this.theirsLines.length,
      this.diff3Result.mergedLines.length,
      this.diff3Result.chunks,
    );

    // Initialize conflict manager
    this.conflictManager = new ConflictManager(
      this.diff3Result.chunks,
      this.baseLines,
      this.oursLines,
      this.theirsLines,
    );

    // Initialize result document
    this.resultDoc = new ResultDocument(this.diff3Result.mergedLines);
  }

  private splitLines(text: string): string[] {
    if (text === "") return [];
    return text.split("\n");
  }

  // ============ Getters ============

  /**
   * Get the base document lines.
   */
  getBaseLines(): string[] {
    return [...this.baseLines];
  }

  /**
   * Get the ours document lines.
   */
  getOursLines(): string[] {
    return [...this.oursLines];
  }

  /**
   * Get the theirs document lines.
   */
  getTheirsLines(): string[] {
    return [...this.theirsLines];
  }

  /**
   * Get the current result lines.
   */
  getResultLines(): string[] {
    return this.resultDoc.getLines();
  }

  /**
   * Get the result as text.
   */
  getResultText(): string {
    return this.resultDoc.getText();
  }

  /**
   * Get all chunks.
   */
  getChunks(): Chunk[] {
    return [...this.diff3Result.chunks];
  }

  /**
   * Get the alignment map.
   */
  getAlignmentMap(): AlignmentMap {
    return this.alignmentMap;
  }

  /**
   * Get the conflict manager.
   */
  getConflictManager(): ConflictManager {
    return this.conflictManager;
  }

  /**
   * Get the result document.
   */
  getResultDocument(): ResultDocument {
    return this.resultDoc;
  }

  // ============ Conflict Resolution ============

  /**
   * Get the total number of conflicts.
   */
  get totalConflicts(): number {
    return this.conflictManager.totalCount;
  }

  /**
   * Get the number of resolved conflicts.
   */
  get resolvedConflicts(): number {
    return this.conflictManager.resolvedCount;
  }

  /**
   * Get the number of unresolved conflicts.
   */
  get unresolvedConflicts(): number {
    return this.conflictManager.unresolvedCount;
  }

  /**
   * Check if all conflicts are resolved.
   */
  get allConflictsResolved(): boolean {
    return this.conflictManager.allResolved;
  }

  /**
   * Check if there are any conflicts.
   */
  get hasConflicts(): boolean {
    return this.diff3Result.hasConflicts;
  }

  /**
   * Resolve a conflict.
   */
  resolveConflict(chunkId: string, status: ConflictStatus): void {
    const conflict = this.conflictManager.getConflict(chunkId);
    if (!conflict) return;

    const chunk = this.diff3Result.chunks.find((c) => c.id === chunkId);
    if (!chunk) return;

    const previousStatus = conflict.status;
    const updated = this.conflictManager.resolve(chunkId, status);
    if (!updated) return;

    // Update result document
    this.updateResultFromConflicts();

    // Track the resolution in undo stack
    this.resultDoc.applyResolution(
      chunkId,
      chunk.resultRange.start,
      chunk.resultRange.end - chunk.resultRange.start,
      updated.currentResultLines,
      previousStatus,
      status,
    );

    this.notifyListeners();
  }

  /**
   * Apply a manual edit to a conflict.
   */
  manualEditConflict(chunkId: string, newLines: string[]): void {
    const conflict = this.conflictManager.getConflict(chunkId);
    if (!conflict) return;

    const chunk = this.diff3Result.chunks.find((c) => c.id === chunkId);
    if (!chunk) return;

    const previousStatus = conflict.status;
    this.conflictManager.manualEdit(chunkId, newLines);

    // Update result document
    this.updateResultFromConflicts();

    // Track the edit in undo stack
    this.resultDoc.applyResolution(
      chunkId,
      chunk.resultRange.start,
      chunk.resultRange.end - chunk.resultRange.start,
      newLines,
      previousStatus,
      "resolved-manual",
    );

    this.notifyListeners();
  }

  /**
   * Update the result document from current conflict states.
   */
  private updateResultFromConflicts(): void {
    const conflictStates = new Map<string, ConflictState>();
    for (const conflict of this.conflictManager.getAllConflicts()) {
      conflictStates.set(conflict.chunkId, conflict);
    }

    const newLines = applyResolutions(
      this.diff3Result.mergedLines,
      this.diff3Result.chunks,
      conflictStates,
    );

    this.resultDoc.setLines(newLines);
  }

  // ============ Navigation ============

  /**
   * Get the next unresolved conflict.
   */
  getNextUnresolvedConflict(currentChunkId?: string): string | undefined {
    return this.conflictManager.getNextUnresolved(currentChunkId);
  }

  /**
   * Get the previous unresolved conflict.
   */
  getPreviousUnresolvedConflict(currentChunkId?: string): string | undefined {
    return this.conflictManager.getPreviousUnresolved(currentChunkId);
  }

  /**
   * Get the visual row for a chunk.
   */
  getVisualRowForChunk(chunkId: string): number {
    const chunk = this.diff3Result.chunks.find((c) => c.id === chunkId);
    if (!chunk) return 0;

    return this.alignmentMap.visualRowAtLogicalLine("base", chunk.baseRange.start);
  }

  // ============ Undo/Redo ============

  /**
   * Check if undo is available.
   */
  canUndo(): boolean {
    return this.resultDoc.canUndo();
  }

  /**
   * Check if redo is available.
   */
  canRedo(): boolean {
    return this.resultDoc.canRedo();
  }

  /**
   * Undo the last action.
   */
  undo(): UndoableAction | undefined {
    const action = this.resultDoc.undo();
    if (action && action.type === "resolution" && action.chunkId && action.previousStatus) {
      // Restore conflict state
      this.conflictManager.resolve(action.chunkId, action.previousStatus);
    }
    this.notifyListeners();
    return action;
  }

  /**
   * Redo the last undone action.
   */
  redo(): UndoableAction | undefined {
    const action = this.resultDoc.redo();
    if (action && action.type === "resolution" && action.chunkId && action.newStatus) {
      // Re-apply resolution
      this.conflictManager.resolve(action.chunkId, action.newStatus);
    }
    this.notifyListeners();
    return action;
  }

  // ============ Result State ============

  /**
   * Check if the result has been modified.
   */
  isModified(): boolean {
    return this.resultDoc.isModified();
  }

  /**
   * Reset to initial state.
   */
  reset(): void {
    this.resultDoc.reset();
    // Re-initialize conflict manager
    this.conflictManager = new ConflictManager(
      this.diff3Result.chunks,
      this.baseLines,
      this.oursLines,
      this.theirsLines,
    );
    this.notifyListeners();
  }

  // ============ Event Listeners ============

  /**
   * Add a listener for state changes.
   */
  addListener(listener: MergeEngineListener): void {
    this.listeners.add(listener);
  }

  /**
   * Remove a listener.
   */
  removeListener(listener: MergeEngineListener): void {
    this.listeners.delete(listener);
  }

  /**
   * Notify all listeners of a state change.
   */
  private notifyListeners(): void {
    for (const listener of this.listeners) {
      listener(this);
    }
  }
}
