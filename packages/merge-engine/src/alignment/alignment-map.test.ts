import { describe, it, expect, beforeEach } from "vitest";
import { AlignmentMap } from "./alignment-map.js";
import type { Chunk } from "../diff/types.js";

describe("AlignmentMap", () => {
  describe("with unchanged content", () => {
    it("should map identical documents directly", () => {
      const chunks: Chunk[] = [
        {
          id: "chunk-1",
          kind: "unchanged",
          baseRange: { start: 0, end: 3 },
          oursRange: { start: 0, end: 3 },
          theirsRange: { start: 0, end: 3 },
          resultRange: { start: 0, end: 3 },
        },
      ];

      const map = new AlignmentMap(3, 3, 3, 3, chunks);

      expect(map.totalVisualRows).toBe(3);

      // Each visual row should map directly to the same logical line
      for (let i = 0; i < 3; i++) {
        expect(map.logicalLineAtVisualRow("base", i)).toBe(i);
        expect(map.logicalLineAtVisualRow("ours", i)).toBe(i);
        expect(map.logicalLineAtVisualRow("theirs", i)).toBe(i);
        expect(map.logicalLineAtVisualRow("result", i)).toBe(i);
      }
    });
  });

  describe("with insertions", () => {
    it("should add spacers for ours-only insertion", () => {
      // Ours inserted a line between line 0 and 1
      const chunks: Chunk[] = [
        {
          id: "chunk-1",
          kind: "unchanged",
          baseRange: { start: 0, end: 1 },
          oursRange: { start: 0, end: 1 },
          theirsRange: { start: 0, end: 1 },
          resultRange: { start: 0, end: 1 },
        },
        {
          id: "chunk-2",
          kind: "ours-only",
          baseRange: { start: 1, end: 1 }, // No base lines (insertion)
          oursRange: { start: 1, end: 2 }, // One inserted line
          theirsRange: { start: 1, end: 1 },
          resultRange: { start: 1, end: 2 },
        },
        {
          id: "chunk-3",
          kind: "unchanged",
          baseRange: { start: 1, end: 2 },
          oursRange: { start: 2, end: 3 },
          theirsRange: { start: 1, end: 2 },
          resultRange: { start: 2, end: 3 },
        },
      ];

      const map = new AlignmentMap(2, 3, 2, 3, chunks);

      // Visual row 0: line 0 in all
      expect(map.logicalLineAtVisualRow("base", 0)).toBe(0);
      expect(map.logicalLineAtVisualRow("ours", 0)).toBe(0);
      expect(map.logicalLineAtVisualRow("theirs", 0)).toBe(0);
      expect(map.logicalLineAtVisualRow("result", 0)).toBe(0);

      // Visual row 1: ours has line 1, others have spacer
      expect(map.logicalLineAtVisualRow("base", 1)).toBe(-1);
      expect(map.logicalLineAtVisualRow("ours", 1)).toBe(1);
      expect(map.logicalLineAtVisualRow("theirs", 1)).toBe(-1);
      expect(map.logicalLineAtVisualRow("result", 1)).toBe(1);

      // Visual row 2: line 1 in base/theirs, line 2 in ours/result
      expect(map.logicalLineAtVisualRow("base", 2)).toBe(1);
      expect(map.logicalLineAtVisualRow("ours", 2)).toBe(2);
      expect(map.logicalLineAtVisualRow("theirs", 2)).toBe(1);
      expect(map.logicalLineAtVisualRow("result", 2)).toBe(2);
    });
  });

  describe("with deletions", () => {
    it("should add spacers for deleted lines", () => {
      // Ours deleted line 1
      const chunks: Chunk[] = [
        {
          id: "chunk-1",
          kind: "unchanged",
          baseRange: { start: 0, end: 1 },
          oursRange: { start: 0, end: 1 },
          theirsRange: { start: 0, end: 1 },
          resultRange: { start: 0, end: 1 },
        },
        {
          id: "chunk-2",
          kind: "ours-only",
          baseRange: { start: 1, end: 2 }, // One base line
          oursRange: { start: 1, end: 1 }, // Deleted (0 lines)
          theirsRange: { start: 1, end: 2 },
          resultRange: { start: 1, end: 1 },
        },
        {
          id: "chunk-3",
          kind: "unchanged",
          baseRange: { start: 2, end: 3 },
          oursRange: { start: 1, end: 2 },
          theirsRange: { start: 2, end: 3 },
          resultRange: { start: 1, end: 2 },
        },
      ];

      const map = new AlignmentMap(3, 2, 3, 2, chunks);

      // Visual row 1: base and theirs have line 1, ours and result have spacer
      expect(map.logicalLineAtVisualRow("base", 1)).toBe(1);
      expect(map.logicalLineAtVisualRow("ours", 1)).toBe(-1);
      expect(map.logicalLineAtVisualRow("theirs", 1)).toBe(1);
      expect(map.logicalLineAtVisualRow("result", 1)).toBe(-1);
    });
  });

  describe("visualRowAtLogicalLine", () => {
    it("should find the visual row for a logical line", () => {
      const chunks: Chunk[] = [
        {
          id: "chunk-1",
          kind: "unchanged",
          baseRange: { start: 0, end: 3 },
          oursRange: { start: 0, end: 3 },
          theirsRange: { start: 0, end: 3 },
          resultRange: { start: 0, end: 3 },
        },
      ];

      const map = new AlignmentMap(3, 3, 3, 3, chunks);

      expect(map.visualRowAtLogicalLine("base", 0)).toBe(0);
      expect(map.visualRowAtLogicalLine("base", 1)).toBe(1);
      expect(map.visualRowAtLogicalLine("base", 2)).toBe(2);
    });
  });

  describe("getSpacersForDocument", () => {
    it("should return spacers for a document", () => {
      const chunks: Chunk[] = [
        {
          id: "chunk-1",
          kind: "ours-only",
          baseRange: { start: 0, end: 0 },
          oursRange: { start: 0, end: 2 },
          theirsRange: { start: 0, end: 0 },
          resultRange: { start: 0, end: 2 },
        },
        {
          id: "chunk-2",
          kind: "unchanged",
          baseRange: { start: 0, end: 1 },
          oursRange: { start: 2, end: 3 },
          theirsRange: { start: 0, end: 1 },
          resultRange: { start: 2, end: 3 },
        },
      ];

      const map = new AlignmentMap(1, 3, 1, 3, chunks);

      const baseSpacers = map.getSpacersForDocument("base");
      expect(baseSpacers.length).toBeGreaterThan(0);

      // Base should have spacers at visual rows 0 and 1
      expect(baseSpacers[0].visualRow).toBe(0);
      expect(baseSpacers[0].count).toBe(2);
    });

    it("should return empty array for document with no spacers", () => {
      const chunks: Chunk[] = [
        {
          id: "chunk-1",
          kind: "unchanged",
          baseRange: { start: 0, end: 2 },
          oursRange: { start: 0, end: 2 },
          theirsRange: { start: 0, end: 2 },
          resultRange: { start: 0, end: 2 },
        },
      ];

      const map = new AlignmentMap(2, 2, 2, 2, chunks);

      expect(map.getSpacersForDocument("base")).toEqual([]);
      expect(map.getSpacersForDocument("ours")).toEqual([]);
      expect(map.getSpacersForDocument("theirs")).toEqual([]);
      expect(map.getSpacersForDocument("result")).toEqual([]);
    });
  });

  describe("edge cases", () => {
    it("should handle empty documents", () => {
      const map = new AlignmentMap(0, 0, 0, 0, []);
      expect(map.totalVisualRows).toBe(0);
    });

    it("should handle out of bounds visual row", () => {
      const chunks: Chunk[] = [
        {
          id: "chunk-1",
          kind: "unchanged",
          baseRange: { start: 0, end: 1 },
          oursRange: { start: 0, end: 1 },
          theirsRange: { start: 0, end: 1 },
          resultRange: { start: 0, end: 1 },
        },
      ];

      const map = new AlignmentMap(1, 1, 1, 1, chunks);

      expect(map.logicalLineAtVisualRow("base", -1)).toBe(-1);
      expect(map.logicalLineAtVisualRow("base", 100)).toBe(-1);
    });
  });
});
