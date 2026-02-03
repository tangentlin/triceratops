import { describe, it, expect, beforeEach, vi } from "vitest";
import { MergeEngine } from "./engine.js";

describe("MergeEngine", () => {
  describe("initialization", () => {
    it("should initialize with identical texts", () => {
      const engine = new MergeEngine({
        base: "line1\nline2\nline3",
        ours: "line1\nline2\nline3",
        theirs: "line1\nline2\nline3",
      });

      expect(engine.hasConflicts).toBe(false);
      expect(engine.totalConflicts).toBe(0);
      expect(engine.getResultLines()).toEqual(["line1", "line2", "line3"]);
    });

    it("should initialize with conflicts", () => {
      const engine = new MergeEngine({
        base: "line1\noriginal\nline3",
        ours: "line1\nours version\nline3",
        theirs: "line1\ntheirs version\nline3",
      });

      expect(engine.hasConflicts).toBe(true);
      expect(engine.totalConflicts).toBeGreaterThan(0);
      expect(engine.unresolvedConflicts).toBe(engine.totalConflicts);
    });

    it("should auto-merge non-conflicting changes", () => {
      const engine = new MergeEngine({
        base: "line1\nline2\nline3",
        ours: "MODIFIED\nline2\nline3", // Ours modifies first line
        theirs: "line1\nline2\nLAST", // Theirs modifies last line
      });

      expect(engine.hasConflicts).toBe(false);
      const result = engine.getResultLines();
      expect(result[0]).toBe("MODIFIED");
      expect(result[result.length - 1]).toBe("LAST");
    });
  });

  describe("conflict resolution", () => {
    let engine: MergeEngine;

    beforeEach(() => {
      engine = new MergeEngine({
        base: "line1\noriginal\nline3",
        ours: "line1\nours version\nline3",
        theirs: "line1\ntheirs version\nline3",
      });
    });

    it("should resolve conflict with ours", () => {
      const conflicts = engine.getConflictManager().getAllConflicts();
      expect(conflicts.length).toBeGreaterThan(0);

      const chunkId = conflicts[0].chunkId;
      engine.resolveConflict(chunkId, "resolved-ours");

      expect(engine.resolvedConflicts).toBe(1);
      const conflict = engine.getConflictManager().getConflict(chunkId);
      expect(conflict?.status).toBe("resolved-ours");
    });

    it("should resolve conflict with theirs", () => {
      const conflicts = engine.getConflictManager().getAllConflicts();
      const chunkId = conflicts[0].chunkId;

      engine.resolveConflict(chunkId, "resolved-theirs");

      expect(engine.resolvedConflicts).toBe(1);
      const conflict = engine.getConflictManager().getConflict(chunkId);
      expect(conflict?.status).toBe("resolved-theirs");
    });

    it("should resolve conflict with both (ours first)", () => {
      const conflicts = engine.getConflictManager().getAllConflicts();
      const chunkId = conflicts[0].chunkId;

      engine.resolveConflict(chunkId, "resolved-both-ours-first");

      const conflict = engine.getConflictManager().getConflict(chunkId);
      expect(conflict?.currentResultLines).toEqual(["ours version", "theirs version"]);
    });

    it("should apply manual edit", () => {
      const conflicts = engine.getConflictManager().getAllConflicts();
      const chunkId = conflicts[0].chunkId;

      engine.manualEditConflict(chunkId, ["custom", "edit"]);

      expect(engine.resolvedConflicts).toBe(1);
      const conflict = engine.getConflictManager().getConflict(chunkId);
      expect(conflict?.status).toBe("resolved-manual");
      expect(conflict?.currentResultLines).toEqual(["custom", "edit"]);
    });
  });

  describe("navigation", () => {
    it("should navigate between unresolved conflicts", () => {
      const engine = new MergeEngine({
        base: "a\nbase1\nb\nbase2\nc",
        ours: "a\nours1\nb\nours2\nc",
        theirs: "a\ntheirs1\nb\ntheirs2\nc",
      });

      // Get first unresolved conflict
      const first = engine.getNextUnresolvedConflict();
      expect(first).toBeDefined();

      // If there are multiple conflicts, navigating should move to next
      if (engine.totalConflicts > 1) {
        const second = engine.getNextUnresolvedConflict(first);
        expect(second).toBeDefined();
        expect(second).not.toBe(first);
      }
    });

    it("should wrap around when navigating", () => {
      const engine = new MergeEngine({
        base: "line1\noriginal\nline3",
        ours: "line1\nours version\nline3",
        theirs: "line1\ntheirs version\nline3",
      });

      if (engine.totalConflicts >= 1) {
        const first = engine.getNextUnresolvedConflict();
        expect(first).toBeDefined();

        // Navigating from first should wrap back to first if only one conflict
        const next = engine.getNextUnresolvedConflict(first);
        expect(next).toBe(first);
      }
    });
  });

  describe("undo/redo", () => {
    it("should undo resolution", () => {
      const engine = new MergeEngine({
        base: "line1\noriginal\nline3",
        ours: "line1\nours version\nline3",
        theirs: "line1\ntheirs version\nline3",
      });

      const conflicts = engine.getConflictManager().getAllConflicts();
      const chunkId = conflicts[0].chunkId;

      engine.resolveConflict(chunkId, "resolved-ours");
      expect(engine.resolvedConflicts).toBe(1);

      expect(engine.canUndo()).toBe(true);
      engine.undo();

      // After undo, conflict should be unresolved again
      const conflict = engine.getConflictManager().getConflict(chunkId);
      expect(conflict?.status).toBe("unresolved");
    });

    it("should redo after undo", () => {
      const engine = new MergeEngine({
        base: "line1\noriginal\nline3",
        ours: "line1\nours version\nline3",
        theirs: "line1\ntheirs version\nline3",
      });

      const conflicts = engine.getConflictManager().getAllConflicts();
      const chunkId = conflicts[0].chunkId;

      engine.resolveConflict(chunkId, "resolved-ours");
      engine.undo();

      expect(engine.canRedo()).toBe(true);
      engine.redo();

      const conflict = engine.getConflictManager().getConflict(chunkId);
      expect(conflict?.status).toBe("resolved-ours");
    });
  });

  describe("listeners", () => {
    it("should notify listeners on state change", () => {
      const engine = new MergeEngine({
        base: "line1\noriginal\nline3",
        ours: "line1\nours version\nline3",
        theirs: "line1\ntheirs version\nline3",
      });

      const listener = vi.fn();
      engine.addListener(listener);

      const conflicts = engine.getConflictManager().getAllConflicts();
      engine.resolveConflict(conflicts[0].chunkId, "resolved-ours");

      expect(listener).toHaveBeenCalled();
    });

    it("should remove listener", () => {
      const engine = new MergeEngine({
        base: "line1\noriginal\nline3",
        ours: "line1\nours version\nline3",
        theirs: "line1\ntheirs version\nline3",
      });

      const listener = vi.fn();
      engine.addListener(listener);
      engine.removeListener(listener);

      const conflicts = engine.getConflictManager().getAllConflicts();
      engine.resolveConflict(conflicts[0].chunkId, "resolved-ours");

      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe("reset", () => {
    it("should reset to initial state", () => {
      const engine = new MergeEngine({
        base: "line1\noriginal\nline3",
        ours: "line1\nours version\nline3",
        theirs: "line1\ntheirs version\nline3",
      });

      const conflicts = engine.getConflictManager().getAllConflicts();
      engine.resolveConflict(conflicts[0].chunkId, "resolved-ours");

      expect(engine.resolvedConflicts).toBe(1);

      engine.reset();

      expect(engine.resolvedConflicts).toBe(0);
      expect(engine.isModified()).toBe(false);
    });
  });

  describe("alignment map", () => {
    it("should provide alignment map", () => {
      const engine = new MergeEngine({
        base: "line1\nline2\nline3",
        ours: "line1\nextra\nline2\nline3",
        theirs: "line1\nline2\nline3",
      });

      const alignmentMap = engine.getAlignmentMap();
      expect(alignmentMap).toBeDefined();
      expect(alignmentMap.totalVisualRows).toBeGreaterThan(0);
    });
  });
});
