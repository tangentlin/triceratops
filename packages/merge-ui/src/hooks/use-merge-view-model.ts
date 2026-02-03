/**
 * useMergeViewModel - React hook that connects UI to the MergeEngine
 */

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  MergeEngine,
  type MergeInput,
  type Chunk,
  type ConflictState,
  type ConflictStatus,
  type AlignmentMap,
} from "@triceratops/merge-engine";

export interface MergeViewModelState {
  /** All chunks from the diff */
  chunks: Chunk[];
  /** Base document lines */
  baseLines: string[];
  /** Ours document lines */
  oursLines: string[];
  /** Theirs document lines */
  theirsLines: string[];
  /** Current result lines */
  resultLines: string[];
  /** Alignment map for synchronized scrolling */
  alignmentMap: AlignmentMap;
  /** All conflict states */
  conflicts: ConflictState[];
  /** Whether there are any conflicts */
  hasConflicts: boolean;
  /** Total number of conflicts */
  totalConflicts: number;
  /** Number of resolved conflicts */
  resolvedConflicts: number;
  /** Number of unresolved conflicts */
  unresolvedConflicts: number;
  /** Whether all conflicts are resolved */
  allResolved: boolean;
  /** Currently focused chunk ID */
  focusedChunkId: string | null;
  /** Whether the result has been modified */
  isModified: boolean;
  /** Whether undo is available */
  canUndo: boolean;
  /** Whether redo is available */
  canRedo: boolean;
}

export interface MergeViewModelActions {
  /** Resolve a conflict */
  resolveConflict: (chunkId: string, status: ConflictStatus) => void;
  /** Apply manual edit to a conflict */
  manualEditConflict: (chunkId: string, newLines: string[]) => void;
  /** Navigate to next chunk */
  navigateToNextChunk: () => void;
  /** Navigate to previous chunk */
  navigateToPreviousChunk: () => void;
  /** Navigate to next unresolved conflict */
  navigateToNextUnresolved: () => void;
  /** Navigate to previous unresolved conflict */
  navigateToPreviousUnresolved: () => void;
  /** Set focused chunk */
  setFocusedChunk: (chunkId: string | null) => void;
  /** Undo last action */
  undo: () => void;
  /** Redo last undone action */
  redo: () => void;
  /** Reset to initial state */
  reset: () => void;
  /** Get result text */
  getResultText: () => string;
}

export interface UseMergeViewModelResult {
  state: MergeViewModelState;
  actions: MergeViewModelActions;
  engine: MergeEngine;
}

/**
 * Hook to manage merge view state
 */
export function useMergeViewModel(input: MergeInput): UseMergeViewModelResult {
  // Create engine once on mount
  const engineRef = useRef<MergeEngine | null>(null);

  // Initialize engine
  if (engineRef.current === null) {
    engineRef.current = new MergeEngine(input);
  }

  const engine = engineRef.current;

  // State
  const [focusedChunkId, setFocusedChunkId] = useState<string | null>(null);
  const [updateCounter, setUpdateCounter] = useState(0);

  // Listen to engine changes
  useEffect(() => {
    const handleChange = () => {
      setUpdateCounter((c) => c + 1);
    };

    engine.addListener(handleChange);
    return () => {
      engine.removeListener(handleChange);
    };
  }, [engine]);

  // Derive state from engine
  const state: MergeViewModelState = useMemo(() => {
    return {
      chunks: engine.getChunks(),
      baseLines: engine.getBaseLines(),
      oursLines: engine.getOursLines(),
      theirsLines: engine.getTheirsLines(),
      resultLines: engine.getResultLines(),
      alignmentMap: engine.getAlignmentMap(),
      conflicts: engine.getConflictManager().getAllConflicts(),
      hasConflicts: engine.hasConflicts,
      totalConflicts: engine.totalConflicts,
      resolvedConflicts: engine.resolvedConflicts,
      unresolvedConflicts: engine.unresolvedConflicts,
      allResolved: engine.allConflictsResolved,
      focusedChunkId,
      isModified: engine.isModified(),
      canUndo: engine.canUndo(),
      canRedo: engine.canRedo(),
    };
  }, [engine, focusedChunkId, updateCounter]);

  // Actions
  const resolveConflict = useCallback(
    (chunkId: string, status: ConflictStatus) => {
      engine.resolveConflict(chunkId, status);
    },
    [engine],
  );

  const manualEditConflict = useCallback(
    (chunkId: string, newLines: string[]) => {
      engine.manualEditConflict(chunkId, newLines);
    },
    [engine],
  );

  const navigateToNextChunk = useCallback(() => {
    const chunks = engine.getChunks();
    if (chunks.length === 0) return;

    const currentIndex = focusedChunkId ? chunks.findIndex((c) => c.id === focusedChunkId) : -1;
    const nextIndex = (currentIndex + 1) % chunks.length;
    setFocusedChunkId(chunks[nextIndex].id);
  }, [engine, focusedChunkId]);

  const navigateToPreviousChunk = useCallback(() => {
    const chunks = engine.getChunks();
    if (chunks.length === 0) return;

    const currentIndex = focusedChunkId ? chunks.findIndex((c) => c.id === focusedChunkId) : 0;
    const prevIndex = currentIndex <= 0 ? chunks.length - 1 : currentIndex - 1;
    setFocusedChunkId(chunks[prevIndex].id);
  }, [engine, focusedChunkId]);

  const navigateToNextUnresolved = useCallback(() => {
    const nextId = engine.getNextUnresolvedConflict(focusedChunkId ?? undefined);
    if (nextId) {
      setFocusedChunkId(nextId);
    }
  }, [engine, focusedChunkId]);

  const navigateToPreviousUnresolved = useCallback(() => {
    const prevId = engine.getPreviousUnresolvedConflict(focusedChunkId ?? undefined);
    if (prevId) {
      setFocusedChunkId(prevId);
    }
  }, [engine, focusedChunkId]);

  const undo = useCallback(() => {
    engine.undo();
  }, [engine]);

  const redo = useCallback(() => {
    engine.redo();
  }, [engine]);

  const reset = useCallback(() => {
    engine.reset();
    setFocusedChunkId(null);
  }, [engine]);

  const getResultText = useCallback(() => {
    return engine.getResultText();
  }, [engine]);

  const actions: MergeViewModelActions = useMemo(
    () => ({
      resolveConflict,
      manualEditConflict,
      navigateToNextChunk,
      navigateToPreviousChunk,
      navigateToNextUnresolved,
      navigateToPreviousUnresolved,
      setFocusedChunk: setFocusedChunkId,
      undo,
      redo,
      reset,
      getResultText,
    }),
    [
      resolveConflict,
      manualEditConflict,
      navigateToNextChunk,
      navigateToPreviousChunk,
      navigateToNextUnresolved,
      navigateToPreviousUnresolved,
      undo,
      redo,
      reset,
      getResultText,
    ],
  );

  return { state, actions, engine };
}
