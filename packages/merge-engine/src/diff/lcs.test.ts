import { describe, it, expect } from "vitest";
import { diffLines, computeLineMapping } from "./lcs.js";

describe("diffLines", () => {
  it("should handle identical texts", () => {
    const text = "line1\nline2\nline3";
    const result = diffLines(text, text);
    expect(result).toHaveLength(1);
    expect(result[0].type).toBe("equal");
    expect(result[0].oldLines).toEqual(["line1", "line2", "line3"]);
    expect(result[0].newLines).toEqual(["line1", "line2", "line3"]);
  });

  it("should handle empty texts", () => {
    const result = diffLines("", "");
    expect(result).toHaveLength(0);
  });

  it("should handle insert at beginning", () => {
    const oldText = "line2\nline3";
    const newText = "line1\nline2\nline3";
    const result = diffLines(oldText, newText);

    const insertOp = result.find((r) => r.type === "insert");
    expect(insertOp).toBeDefined();
    expect(insertOp!.newLines).toEqual(["line1"]);
  });

  it("should handle insert at end", () => {
    const oldText = "line1\nline2";
    const newText = "line1\nline2\nline3";
    const result = diffLines(oldText, newText);

    const insertOp = result.find((r) => r.type === "insert");
    expect(insertOp).toBeDefined();
    expect(insertOp!.newLines).toEqual(["line3"]);
  });

  it("should handle insert in middle", () => {
    const oldText = "line1\nline3";
    const newText = "line1\nline2\nline3";
    const result = diffLines(oldText, newText);

    const insertOp = result.find((r) => r.type === "insert");
    expect(insertOp).toBeDefined();
    expect(insertOp!.newLines).toEqual(["line2"]);
  });

  it("should handle delete from beginning", () => {
    const oldText = "line1\nline2\nline3";
    const newText = "line2\nline3";
    const result = diffLines(oldText, newText);

    const deleteOp = result.find((r) => r.type === "delete");
    expect(deleteOp).toBeDefined();
    expect(deleteOp!.oldLines).toEqual(["line1"]);
  });

  it("should handle delete from end", () => {
    const oldText = "line1\nline2\nline3";
    const newText = "line1\nline2";
    const result = diffLines(oldText, newText);

    const deleteOp = result.find((r) => r.type === "delete");
    expect(deleteOp).toBeDefined();
    expect(deleteOp!.oldLines).toEqual(["line3"]);
  });

  it("should handle delete from middle", () => {
    const oldText = "line1\nline2\nline3";
    const newText = "line1\nline3";
    const result = diffLines(oldText, newText);

    const deleteOp = result.find((r) => r.type === "delete");
    expect(deleteOp).toBeDefined();
    expect(deleteOp!.oldLines).toEqual(["line2"]);
  });

  it("should handle replace", () => {
    const oldText = "line1\nold line\nline3";
    const newText = "line1\nnew line\nline3";
    const result = diffLines(oldText, newText);

    const replaceOp = result.find((r) => r.type === "replace");
    expect(replaceOp).toBeDefined();
    expect(replaceOp!.oldLines).toEqual(["old line"]);
    expect(replaceOp!.newLines).toEqual(["new line"]);
  });

  it("should handle completely different texts", () => {
    const oldText = "aaa\nbbb\nccc";
    const newText = "xxx\nyyy\nzzz";
    const result = diffLines(oldText, newText);

    // Should have no equal operations for completely different texts
    const equalOps = result.filter((r) => r.type === "equal");
    expect(equalOps).toHaveLength(0);
  });

  it("should handle partial overlap", () => {
    const oldText = "aaa\nbbb\nccc\nddd";
    const newText = "aaa\nxxx\nccc\nyyy";
    const result = diffLines(oldText, newText);

    // The diff algorithm may group operations differently depending on implementation.
    // The key thing is that we get correct operations that account for the changes.
    // With semantic cleanup, the algorithm may produce different groupings.
    const hasChanges = result.some((r) => r.type !== "equal");
    expect(hasChanges).toBe(true);

    // Verify that 'aaa' is preserved (should be in an equal op)
    const equalOps = result.filter((r) => r.type === "equal");
    expect(equalOps.length).toBeGreaterThanOrEqual(1);
    const allEqualLines = equalOps.flatMap((r) => r.oldLines);
    expect(allEqualLines).toContain("aaa");
  });

  it("should return correct line ranges", () => {
    const oldText = "line1\nline2\nline3";
    const newText = "line1\nnewline\nline3";
    const result = diffLines(oldText, newText);

    // Check that ranges are consistent
    for (const diff of result) {
      expect(diff.oldRange.end).toBeGreaterThanOrEqual(diff.oldRange.start);
      expect(diff.newRange.end).toBeGreaterThanOrEqual(diff.newRange.start);

      if (diff.type === "equal") {
        expect(diff.oldRange.end - diff.oldRange.start).toBe(diff.oldLines.length);
        expect(diff.newRange.end - diff.newRange.start).toBe(diff.newLines.length);
      }
    }
  });
});

describe("computeLineMapping", () => {
  it("should map identical lines correctly", () => {
    const text = "line1\nline2\nline3";
    const mapping = computeLineMapping(text, text);
    expect(mapping).toEqual([0, 1, 2]);
  });

  it("should mark inserted lines as -1", () => {
    const oldText = "line1\nline3";
    const newText = "line1\nline2\nline3";
    const mapping = computeLineMapping(oldText, newText);
    expect(mapping[0]).toBe(0); // line1 maps to line1
    expect(mapping[1]).toBe(-1); // line2 is inserted
    expect(mapping[2]).toBe(1); // line3 maps to old line3 (index 1)
  });

  it("should handle empty texts", () => {
    const mapping = computeLineMapping("", "");
    expect(mapping).toEqual([]);
  });
});
