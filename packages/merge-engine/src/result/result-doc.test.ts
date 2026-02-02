import { describe, it, expect } from "vitest";
import { ResultDocument } from "./result-doc.js";

describe("ResultDocument", () => {
  describe("basic operations", () => {
    it("should initialize with lines", () => {
      const doc = new ResultDocument(["line1", "line2", "line3"]);
      expect(doc.getLines()).toEqual(["line1", "line2", "line3"]);
      expect(doc.getText()).toBe("line1\nline2\nline3");
      expect(doc.lineCount).toBe(3);
    });

    it("should get specific lines", () => {
      const doc = new ResultDocument(["line1", "line2", "line3"]);
      expect(doc.getLine(0)).toBe("line1");
      expect(doc.getLine(1)).toBe("line2");
      expect(doc.getLine(2)).toBe("line3");
      expect(doc.getLine(3)).toBeUndefined();
    });

    it("should replace lines", () => {
      const doc = new ResultDocument(["line1", "line2", "line3"]);
      doc.replaceLines(1, 1, ["new line"]);
      expect(doc.getLines()).toEqual(["line1", "new line", "line3"]);
    });

    it("should insert lines", () => {
      const doc = new ResultDocument(["line1", "line3"]);
      doc.replaceLines(1, 0, ["line2"]);
      expect(doc.getLines()).toEqual(["line1", "line2", "line3"]);
    });

    it("should delete lines", () => {
      const doc = new ResultDocument(["line1", "line2", "line3"]);
      doc.replaceLines(1, 1, []);
      expect(doc.getLines()).toEqual(["line1", "line3"]);
    });

    it("should set all lines", () => {
      const doc = new ResultDocument(["line1", "line2"]);
      doc.setLines(["a", "b", "c"]);
      expect(doc.getLines()).toEqual(["a", "b", "c"]);
    });
  });

  describe("undo/redo", () => {
    it("should track undo availability", () => {
      const doc = new ResultDocument(["line1"]);
      expect(doc.canUndo()).toBe(false);

      doc.replaceLines(0, 1, ["modified"]);
      expect(doc.canUndo()).toBe(true);
    });

    it("should undo replacement", () => {
      const doc = new ResultDocument(["line1", "line2", "line3"]);
      doc.replaceLines(1, 1, ["new line"]);
      expect(doc.getLines()).toEqual(["line1", "new line", "line3"]);

      const action = doc.undo();
      expect(action).toBeDefined();
      expect(doc.getLines()).toEqual(["line1", "line2", "line3"]);
    });

    it("should redo after undo", () => {
      const doc = new ResultDocument(["line1", "line2", "line3"]);
      doc.replaceLines(1, 1, ["new line"]);
      doc.undo();
      expect(doc.canRedo()).toBe(true);

      const action = doc.redo();
      expect(action).toBeDefined();
      expect(doc.getLines()).toEqual(["line1", "new line", "line3"]);
    });

    it("should clear redo stack on new action", () => {
      const doc = new ResultDocument(["line1"]);
      doc.replaceLines(0, 1, ["modified"]);
      doc.undo();
      expect(doc.canRedo()).toBe(true);

      doc.replaceLines(0, 1, ["another"]);
      expect(doc.canRedo()).toBe(false);
    });

    it("should handle multiple undos", () => {
      const doc = new ResultDocument(["original"]);
      doc.replaceLines(0, 1, ["first"]);
      doc.replaceLines(0, 1, ["second"]);
      doc.replaceLines(0, 1, ["third"]);

      expect(doc.getLines()).toEqual(["third"]);

      doc.undo();
      expect(doc.getLines()).toEqual(["second"]);

      doc.undo();
      expect(doc.getLines()).toEqual(["first"]);

      doc.undo();
      expect(doc.getLines()).toEqual(["original"]);
    });
  });

  describe("resolution tracking", () => {
    it("should apply resolution and track it", () => {
      const doc = new ResultDocument(["line1", "conflict", "line3"]);
      doc.applyResolution("chunk-1", 1, 1, ["resolved"], "unresolved", "resolved-ours");

      expect(doc.getLines()).toEqual(["line1", "resolved", "line3"]);

      const undoAction = doc.getUndoStack()[0];
      expect(undoAction.type).toBe("resolution");
      expect(undoAction.chunkId).toBe("chunk-1");
      expect(undoAction.previousStatus).toBe("unresolved");
      expect(undoAction.newStatus).toBe("resolved-ours");
    });
  });

  describe("modification tracking", () => {
    it("should track modification state", () => {
      const doc = new ResultDocument(["line1", "line2"]);
      expect(doc.isModified()).toBe(false);

      doc.replaceLines(0, 1, ["modified"]);
      expect(doc.isModified()).toBe(true);
    });

    it("should reset to initial state", () => {
      const doc = new ResultDocument(["line1", "line2"]);
      doc.replaceLines(0, 1, ["modified"]);
      doc.reset();

      expect(doc.getLines()).toEqual(["line1", "line2"]);
      expect(doc.isModified()).toBe(false);
      expect(doc.canUndo()).toBe(false);
      expect(doc.canRedo()).toBe(false);
    });
  });
});
