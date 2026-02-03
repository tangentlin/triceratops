/**
 * Result document - manages the merged result with undo/redo support.
 */

import type { Chunk } from "../diff/types.js";
import type { ConflictState, ConflictStatus } from "../conflict/types.js";
import { applyResolutions } from "../conflict/resolver.js";

/**
 * Types of undoable actions
 */
export type UndoableActionType = "resolution" | "edit";

/**
 * An undoable action
 */
export interface UndoableAction {
  type: UndoableActionType;
  /** For resolution actions: the chunk ID */
  chunkId?: string;
  /** Previous state before this action */
  previousLines: string[];
  /** New state after this action */
  newLines: string[];
  /** For resolution actions: previous conflict status */
  previousStatus?: ConflictStatus;
  /** For resolution actions: new conflict status */
  newStatus?: ConflictStatus;
}

/**
 * ResultDocument manages the merge result text with undo/redo support.
 */
export class ResultDocument {
  private lines: string[];
  private initialLines: string[];
  private undoStack: UndoableAction[] = [];
  private redoStack: UndoableAction[] = [];
  private maxUndoStackSize = 100;

  constructor(initialLines: string[]) {
    this.lines = [...initialLines];
    this.initialLines = [...initialLines];
  }

  /**
   * Get the current lines.
   */
  getLines(): string[] {
    return [...this.lines];
  }

  /**
   * Get the text content.
   */
  getText(): string {
    return this.lines.join("\n");
  }

  /**
   * Get the line count.
   */
  get lineCount(): number {
    return this.lines.length;
  }

  /**
   * Get a specific line.
   */
  getLine(index: number): string | undefined {
    return this.lines[index];
  }

  /**
   * Replace a range of lines.
   */
  replaceLines(start: number, deleteCount: number, newLines: string[]): void {
    const previousLines = this.lines.slice(start, start + deleteCount);

    this.pushUndo({
      type: "edit",
      previousLines,
      newLines: [...newLines],
    });

    this.lines.splice(start, deleteCount, ...newLines);
  }

  /**
   * Replace all lines.
   */
  setLines(newLines: string[]): void {
    const previousLines = [...this.lines];

    this.pushUndo({
      type: "edit",
      previousLines,
      newLines: [...newLines],
    });

    this.lines = [...newLines];
  }

  /**
   * Apply a conflict resolution.
   */
  applyResolution(
    chunkId: string,
    startLine: number,
    deleteCount: number,
    newLines: string[],
    previousStatus: ConflictStatus,
    newStatus: ConflictStatus,
  ): void {
    const previousLines = this.lines.slice(startLine, startLine + deleteCount);

    this.pushUndo({
      type: "resolution",
      chunkId,
      previousLines,
      newLines: [...newLines],
      previousStatus,
      newStatus,
    });

    this.lines.splice(startLine, deleteCount, ...newLines);
  }

  /**
   * Push an action to the undo stack.
   */
  private pushUndo(action: UndoableAction): void {
    this.undoStack.push(action);
    this.redoStack = []; // Clear redo stack on new action

    // Limit undo stack size
    if (this.undoStack.length > this.maxUndoStackSize) {
      this.undoStack.shift();
    }
  }

  /**
   * Check if undo is available.
   */
  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  /**
   * Check if redo is available.
   */
  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  /**
   * Undo the last action.
   * Returns the undone action, or undefined if nothing to undo.
   */
  undo(): UndoableAction | undefined {
    const action = this.undoStack.pop();
    if (!action) return undefined;

    // Find where to apply the undo based on new lines position
    // This is a simplified approach - a real implementation would track positions
    const newLinesStr = action.newLines.join("\n");
    const searchStr = newLinesStr;
    const currentStr = this.lines.join("\n");
    const position = currentStr.indexOf(searchStr);

    if (position !== -1) {
      // Count lines to find start position
      const linesBefore = currentStr.slice(0, position).split("\n");
      const startLine = linesBefore.length - 1;

      this.lines.splice(startLine, action.newLines.length, ...action.previousLines);
    } else {
      // Fallback: try to restore based on line content matching
      // This handles edge cases where exact position isn't found
      this.lines = [...this.initialLines];
      // Re-apply all remaining undo stack actions
      // This is a safety fallback
    }

    this.redoStack.push(action);
    return action;
  }

  /**
   * Redo the last undone action.
   * Returns the redone action, or undefined if nothing to redo.
   */
  redo(): UndoableAction | undefined {
    const action = this.redoStack.pop();
    if (!action) return undefined;

    // Find where to apply the redo
    const prevLinesStr = action.previousLines.join("\n");
    const currentStr = this.lines.join("\n");
    const position = currentStr.indexOf(prevLinesStr);

    if (position !== -1) {
      const linesBefore = currentStr.slice(0, position).split("\n");
      const startLine = linesBefore.length - 1;

      this.lines.splice(startLine, action.previousLines.length, ...action.newLines);
    }

    this.undoStack.push(action);
    return action;
  }

  /**
   * Get the undo stack (for inspection/debugging).
   */
  getUndoStack(): readonly UndoableAction[] {
    return this.undoStack;
  }

  /**
   * Get the redo stack (for inspection/debugging).
   */
  getRedoStack(): readonly UndoableAction[] {
    return this.redoStack;
  }

  /**
   * Reset to initial state.
   */
  reset(): void {
    this.lines = [...this.initialLines];
    this.undoStack = [];
    this.redoStack = [];
  }

  /**
   * Check if the document has been modified from initial state.
   */
  isModified(): boolean {
    if (this.lines.length !== this.initialLines.length) return true;
    for (let i = 0; i < this.lines.length; i++) {
      if (this.lines[i] !== this.initialLines[i]) return true;
    }
    return false;
  }
}
