import { describe, it, expect } from "vitest";
import {
  createConflictState,
  applyResolution,
  applyManualEdit,
  isResolved,
  ConflictManager,
} from "./conflict-state.js";
import type { Chunk } from "../diff/types.js";

describe("createConflictState", () => {
  it("should create initial conflict state from chunk", () => {
    const chunk: Chunk = {
      id: "chunk-1",
      kind: "conflict",
      baseRange: { start: 1, end: 2 },
      oursRange: { start: 1, end: 2 },
      theirsRange: { start: 1, end: 2 },
      resultRange: { start: 1, end: 2 },
    };

    const baseLines = ["line0", "base1", "line2"];
    const oursLines = ["line0", "ours1", "line2"];
    const theirsLines = ["line0", "theirs1", "line2"];

    const state = createConflictState(chunk, baseLines, oursLines, theirsLines);

    expect(state.chunkId).toBe("chunk-1");
    expect(state.status).toBe("unresolved");
    expect(state.baseLines).toEqual(["base1"]);
    expect(state.oursLines).toEqual(["ours1"]);
    expect(state.theirsLines).toEqual(["theirs1"]);
    expect(state.currentResultLines).toEqual(["ours1"]); // Defaults to ours
    expect(state.wasManuallyEdited).toBe(false);
  });
});

describe("applyResolution", () => {
  const createTestState = () => ({
    chunkId: "chunk-1",
    status: "unresolved" as const,
    baseLines: ["base"],
    oursLines: ["ours"],
    theirsLines: ["theirs"],
    currentResultLines: ["ours"],
    wasManuallyEdited: false,
  });

  it("should resolve to ours", () => {
    const state = createTestState();
    const result = applyResolution(state, "resolved-ours");

    expect(result.status).toBe("resolved-ours");
    expect(result.currentResultLines).toEqual(["ours"]);
  });

  it("should resolve to theirs", () => {
    const state = createTestState();
    const result = applyResolution(state, "resolved-theirs");

    expect(result.status).toBe("resolved-theirs");
    expect(result.currentResultLines).toEqual(["theirs"]);
  });

  it("should resolve to both (ours first)", () => {
    const state = createTestState();
    const result = applyResolution(state, "resolved-both-ours-first");

    expect(result.status).toBe("resolved-both-ours-first");
    expect(result.currentResultLines).toEqual(["ours", "theirs"]);
  });

  it("should resolve to both (theirs first)", () => {
    const state = createTestState();
    const result = applyResolution(state, "resolved-both-theirs-first");

    expect(result.status).toBe("resolved-both-theirs-first");
    expect(result.currentResultLines).toEqual(["theirs", "ours"]);
  });
});

describe("applyManualEdit", () => {
  it("should apply manual edit", () => {
    const state = {
      chunkId: "chunk-1",
      status: "unresolved" as const,
      baseLines: ["base"],
      oursLines: ["ours"],
      theirsLines: ["theirs"],
      currentResultLines: ["ours"],
      wasManuallyEdited: false,
    };

    const result = applyManualEdit(state, ["custom", "edit"]);

    expect(result.status).toBe("resolved-manual");
    expect(result.currentResultLines).toEqual(["custom", "edit"]);
    expect(result.wasManuallyEdited).toBe(true);
  });
});

describe("isResolved", () => {
  it("should return false for unresolved", () => {
    const state = {
      chunkId: "chunk-1",
      status: "unresolved" as const,
      baseLines: [],
      oursLines: [],
      theirsLines: [],
      currentResultLines: [],
      wasManuallyEdited: false,
    };

    expect(isResolved(state)).toBe(false);
  });

  it("should return true for resolved states", () => {
    const statuses = [
      "resolved-ours",
      "resolved-theirs",
      "resolved-both-ours-first",
      "resolved-both-theirs-first",
      "resolved-manual",
    ] as const;

    for (const status of statuses) {
      const state = {
        chunkId: "chunk-1",
        status,
        baseLines: [],
        oursLines: [],
        theirsLines: [],
        currentResultLines: [],
        wasManuallyEdited: false,
      };

      expect(isResolved(state)).toBe(true);
    }
  });
});

describe("ConflictManager", () => {
  const createTestChunks = (): Chunk[] => [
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
      kind: "conflict",
      baseRange: { start: 1, end: 2 },
      oursRange: { start: 1, end: 2 },
      theirsRange: { start: 1, end: 2 },
      resultRange: { start: 1, end: 2 },
    },
    {
      id: "chunk-3",
      kind: "unchanged",
      baseRange: { start: 2, end: 3 },
      oursRange: { start: 2, end: 3 },
      theirsRange: { start: 2, end: 3 },
      resultRange: { start: 2, end: 3 },
    },
    {
      id: "chunk-4",
      kind: "conflict",
      baseRange: { start: 3, end: 4 },
      oursRange: { start: 3, end: 4 },
      theirsRange: { start: 3, end: 4 },
      resultRange: { start: 3, end: 4 },
    },
  ];

  it("should track conflict counts", () => {
    const chunks = createTestChunks();
    const baseLines = ["line0", "base1", "line2", "base3"];
    const oursLines = ["line0", "ours1", "line2", "ours3"];
    const theirsLines = ["line0", "theirs1", "line2", "theirs3"];

    const manager = new ConflictManager(chunks, baseLines, oursLines, theirsLines);

    expect(manager.totalCount).toBe(2);
    expect(manager.resolvedCount).toBe(0);
    expect(manager.unresolvedCount).toBe(2);
    expect(manager.allResolved).toBe(false);
  });

  it("should resolve conflicts", () => {
    const chunks = createTestChunks();
    const baseLines = ["line0", "base1", "line2", "base3"];
    const oursLines = ["line0", "ours1", "line2", "ours3"];
    const theirsLines = ["line0", "theirs1", "line2", "theirs3"];

    const manager = new ConflictManager(chunks, baseLines, oursLines, theirsLines);

    manager.resolve("chunk-2", "resolved-ours");
    expect(manager.resolvedCount).toBe(1);
    expect(manager.unresolvedCount).toBe(1);

    manager.resolve("chunk-4", "resolved-theirs");
    expect(manager.resolvedCount).toBe(2);
    expect(manager.allResolved).toBe(true);
  });

  it("should navigate to next/previous unresolved", () => {
    const chunks = createTestChunks();
    const baseLines = ["line0", "base1", "line2", "base3"];
    const oursLines = ["line0", "ours1", "line2", "ours3"];
    const theirsLines = ["line0", "theirs1", "line2", "theirs3"];

    const manager = new ConflictManager(chunks, baseLines, oursLines, theirsLines);

    // Initial state - both unresolved
    expect(manager.getNextUnresolved()).toBe("chunk-2");
    expect(manager.getNextUnresolved("chunk-2")).toBe("chunk-4");
    expect(manager.getNextUnresolved("chunk-4")).toBe("chunk-2"); // Wraps around

    expect(manager.getPreviousUnresolved("chunk-4")).toBe("chunk-2");
    expect(manager.getPreviousUnresolved("chunk-2")).toBe("chunk-4"); // Wraps around

    // Resolve first conflict
    manager.resolve("chunk-2", "resolved-ours");
    expect(manager.getNextUnresolved()).toBe("chunk-4");
    expect(manager.getNextUnresolved("chunk-2")).toBe("chunk-4");
    expect(manager.getNextUnresolved("chunk-4")).toBe("chunk-4"); // Only one left

    // Resolve all
    manager.resolve("chunk-4", "resolved-theirs");
    expect(manager.getNextUnresolved()).toBeUndefined();
  });

  it("should apply manual edits", () => {
    const chunks = createTestChunks();
    const baseLines = ["line0", "base1", "line2", "base3"];
    const oursLines = ["line0", "ours1", "line2", "ours3"];
    const theirsLines = ["line0", "theirs1", "line2", "theirs3"];

    const manager = new ConflictManager(chunks, baseLines, oursLines, theirsLines);

    const updated = manager.manualEdit("chunk-2", ["custom", "lines"]);
    expect(updated?.status).toBe("resolved-manual");
    expect(updated?.currentResultLines).toEqual(["custom", "lines"]);
    expect(manager.resolvedCount).toBe(1);
  });
});
