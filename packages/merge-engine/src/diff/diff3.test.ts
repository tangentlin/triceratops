import { describe, it, expect, beforeEach } from "vitest";
import { diff3, resetChunkIdCounter } from "./diff3.js";

beforeEach(() => {
  resetChunkIdCounter();
});

describe("diff3", () => {
  describe("no changes", () => {
    it("should handle identical texts", () => {
      const text = "line1\nline2\nline3";
      const result = diff3(text, text, text);

      expect(result.hasConflicts).toBe(false);
      expect(result.conflictCount).toBe(0);
      expect(result.mergedLines).toEqual(["line1", "line2", "line3"]);
      expect(result.chunks.every((c) => c.kind === "unchanged")).toBe(true);
    });

    it("should handle empty texts", () => {
      const result = diff3("", "", "");

      expect(result.hasConflicts).toBe(false);
      expect(result.conflictCount).toBe(0);
      expect(result.mergedLines).toEqual([]);
      expect(result.chunks).toEqual([]);
    });
  });

  describe("ours-only changes", () => {
    it("should handle ours adding lines", () => {
      const base = "line1\nline3";
      const ours = "line1\nline2\nline3";
      const theirs = "line1\nline3";
      const result = diff3(base, ours, theirs);

      expect(result.hasConflicts).toBe(false);
      // Merged result should include ours' addition
      expect(result.mergedLines.join("\n")).toContain("line2");
    });

    it("should handle ours deleting lines", () => {
      const base = "line1\nline2\nline3";
      const ours = "line1\nline3";
      const theirs = "line1\nline2\nline3";
      const result = diff3(base, ours, theirs);

      expect(result.hasConflicts).toBe(false);
      // Merged result should not include deleted line
      expect(result.mergedLines.join("\n")).not.toContain("line2");
    });

    it("should handle ours modifying lines", () => {
      const base = "line1\noriginal\nline3";
      const ours = "line1\nmodified\nline3";
      const theirs = "line1\noriginal\nline3";
      const result = diff3(base, ours, theirs);

      expect(result.hasConflicts).toBe(false);
      expect(result.mergedLines).toContain("modified");
      expect(result.mergedLines).not.toContain("original");
    });
  });

  describe("theirs-only changes", () => {
    it("should handle theirs adding lines", () => {
      const base = "line1\nline3";
      const ours = "line1\nline3";
      const theirs = "line1\nline2\nline3";
      const result = diff3(base, ours, theirs);

      expect(result.hasConflicts).toBe(false);
      // Merged result should include theirs' addition
      expect(result.mergedLines.join("\n")).toContain("line2");
    });

    it("should handle theirs deleting lines", () => {
      const base = "line1\nline2\nline3";
      const ours = "line1\nline2\nline3";
      const theirs = "line1\nline3";
      const result = diff3(base, ours, theirs);

      expect(result.hasConflicts).toBe(false);
      // Merged result should not include deleted line
      expect(result.mergedLines.join("\n")).not.toContain("line2");
    });

    it("should handle theirs modifying lines", () => {
      const base = "line1\noriginal\nline3";
      const ours = "line1\noriginal\nline3";
      const theirs = "line1\nmodified\nline3";
      const result = diff3(base, ours, theirs);

      expect(result.hasConflicts).toBe(false);
      expect(result.mergedLines).toContain("modified");
      expect(result.mergedLines).not.toContain("original");
    });
  });

  describe("both-same changes", () => {
    it("should handle both making identical changes", () => {
      const base = "line1\noriginal\nline3";
      const ours = "line1\nmodified\nline3";
      const theirs = "line1\nmodified\nline3";
      const result = diff3(base, ours, theirs);

      expect(result.hasConflicts).toBe(false);
      expect(result.mergedLines).toContain("modified");

      // Should have a both-same chunk
      const bothSameChunk = result.chunks.find((c) => c.kind === "both-same");
      expect(bothSameChunk).toBeDefined();
    });

    it("should handle both deleting same lines", () => {
      const base = "line1\nline2\nline3";
      const ours = "line1\nline3";
      const theirs = "line1\nline3";
      const result = diff3(base, ours, theirs);

      expect(result.hasConflicts).toBe(false);
      expect(result.mergedLines).not.toContain("line2");
    });
  });

  describe("conflicts", () => {
    it("should detect conflict when both modify same lines differently", () => {
      const base = "line1\noriginal\nline3";
      const ours = "line1\nours version\nline3";
      const theirs = "line1\ntheirs version\nline3";
      const result = diff3(base, ours, theirs);

      expect(result.hasConflicts).toBe(true);
      expect(result.conflictCount).toBeGreaterThanOrEqual(1);

      const conflictChunk = result.chunks.find((c) => c.kind === "conflict");
      expect(conflictChunk).toBeDefined();
    });

    it("should detect conflict when ours deletes and theirs modifies", () => {
      const base = "line1\noriginal\nline3";
      const ours = "line1\nline3";
      const theirs = "line1\nmodified\nline3";
      const result = diff3(base, ours, theirs);

      expect(result.hasConflicts).toBe(true);
    });

    it("should detect conflict when ours modifies and theirs deletes", () => {
      const base = "line1\noriginal\nline3";
      const ours = "line1\nmodified\nline3";
      const theirs = "line1\nline3";
      const result = diff3(base, ours, theirs);

      expect(result.hasConflicts).toBe(true);
    });
  });

  describe("chunk ranges", () => {
    it("should have valid chunk ranges", () => {
      const base = "a\nb\nc\nd";
      const ours = "a\nB\nc\nd";
      const theirs = "a\nb\nC\nd";
      const result = diff3(base, ours, theirs);

      for (const chunk of result.chunks) {
        // All ranges should be valid
        expect(chunk.baseRange.start).toBeLessThanOrEqual(chunk.baseRange.end);
        expect(chunk.oursRange.start).toBeLessThanOrEqual(chunk.oursRange.end);
        expect(chunk.theirsRange.start).toBeLessThanOrEqual(chunk.theirsRange.end);
        expect(chunk.resultRange.start).toBeLessThanOrEqual(chunk.resultRange.end);

        // All starts should be non-negative
        expect(chunk.baseRange.start).toBeGreaterThanOrEqual(0);
        expect(chunk.oursRange.start).toBeGreaterThanOrEqual(0);
        expect(chunk.theirsRange.start).toBeGreaterThanOrEqual(0);
        expect(chunk.resultRange.start).toBeGreaterThanOrEqual(0);
      }
    });

    it("should have unique chunk IDs", () => {
      const base = "a\nb\nc";
      const ours = "a\nB\nc";
      const theirs = "a\nb\nC";
      const result = diff3(base, ours, theirs);

      const ids = result.chunks.map((c) => c.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(ids.length);
    });
  });

  describe("complex scenarios", () => {
    it("should handle changes at beginning of file", () => {
      const base = "header\nbody\nfooter";
      const ours = "new header\nbody\nfooter";
      const theirs = "header\nbody\nfooter";
      const result = diff3(base, ours, theirs);

      expect(result.hasConflicts).toBe(false);
      expect(result.mergedLines[0]).toBe("new header");
    });

    it("should handle changes at end of file", () => {
      const base = "header\nbody\nfooter";
      const ours = "header\nbody\nfooter";
      const theirs = "header\nbody\nnew footer";
      const result = diff3(base, ours, theirs);

      expect(result.hasConflicts).toBe(false);
      expect(result.mergedLines[result.mergedLines.length - 1]).toBe("new footer");
    });

    it("should handle multiple non-overlapping changes", () => {
      const base = "a\nb\nc\nd\ne";
      const ours = "A\nb\nc\nd\ne"; // Changed first line
      const theirs = "a\nb\nc\nd\nE"; // Changed last line
      const result = diff3(base, ours, theirs);

      expect(result.hasConflicts).toBe(false);
      expect(result.mergedLines[0]).toBe("A");
      expect(result.mergedLines[result.mergedLines.length - 1]).toBe("E");
    });
  });
});
