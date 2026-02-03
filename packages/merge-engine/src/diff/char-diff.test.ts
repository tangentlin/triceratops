import { describe, it, expect } from "vitest";
import { diffChars, diffWords, diffLineChars } from "./char-diff.js";

describe("diffChars", () => {
  it("should handle identical strings", () => {
    const result = diffChars("hello", "hello");
    expect(result).toEqual([{ type: "equal", text: "hello" }]);
  });

  it("should handle empty strings", () => {
    const result = diffChars("", "");
    expect(result).toEqual([]);
  });

  it("should handle insertion", () => {
    const result = diffChars("hllo", "hello");
    // Should have an insertion of 'e'
    const insertOp = result.find((r) => r.type === "insert");
    expect(insertOp).toBeDefined();
    expect(insertOp!.text).toContain("e");
  });

  it("should handle deletion", () => {
    const result = diffChars("hello", "hllo");
    const deleteOp = result.find((r) => r.type === "delete");
    expect(deleteOp).toBeDefined();
    expect(deleteOp!.text).toContain("e");
  });

  it("should handle replacement", () => {
    const result = diffChars("cat", "car");
    // Should have delete of 't' and insert of 'r' (or similar)
    expect(result.some((r) => r.type !== "equal")).toBe(true);
  });

  it("should handle complete change", () => {
    const result = diffChars("abc", "xyz");
    const deleteOp = result.find((r) => r.type === "delete");
    const insertOp = result.find((r) => r.type === "insert");
    expect(deleteOp).toBeDefined();
    expect(insertOp).toBeDefined();
  });
});

describe("diffWords", () => {
  it("should handle identical strings", () => {
    const result = diffWords("hello world", "hello world");
    expect(result.every((r) => r.type === "equal")).toBe(true);
  });

  it("should detect word changes", () => {
    const result = diffWords("hello world", "hello universe");
    // Should have delete of 'world' and insert of 'universe'
    expect(result.some((r) => r.type === "delete" && r.text.includes("world"))).toBe(true);
    expect(result.some((r) => r.type === "insert" && r.text.includes("universe"))).toBe(true);
  });

  it("should handle word insertion", () => {
    const result = diffWords("hello world", "hello beautiful world");
    const insertOp = result.find((r) => r.type === "insert");
    expect(insertOp).toBeDefined();
  });

  it("should handle word deletion", () => {
    const result = diffWords("hello beautiful world", "hello world");
    const deleteOp = result.find((r) => r.type === "delete");
    expect(deleteOp).toBeDefined();
  });

  it("should preserve whitespace in output", () => {
    const result = diffWords("a b c", "a b c");
    const fullText = result.map((r) => r.text).join("");
    expect(fullText).toBe("a b c");
  });
});

describe("diffLineChars", () => {
  it("should handle identical lines", () => {
    const result = diffLineChars(["line1", "line2"], ["line1", "line2"]);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual([{ type: "equal", text: "line1" }]);
    expect(result[1]).toEqual([{ type: "equal", text: "line2" }]);
  });

  it("should handle line modifications", () => {
    const result = diffLineChars(["hello world"], ["hello universe"]);
    expect(result).toHaveLength(1);
    // Should have some changes
    expect(result[0].some((r) => r.type !== "equal")).toBe(true);
  });

  it("should handle line additions", () => {
    const result = diffLineChars(["line1"], ["line1", "line2"]);
    expect(result).toHaveLength(2);
    // Second line should be an insertion
    expect(result[1]).toEqual([{ type: "insert", text: "line2" }]);
  });

  it("should handle line deletions", () => {
    const result = diffLineChars(["line1", "line2"], ["line1"]);
    expect(result).toHaveLength(2);
    // Second line should be a deletion
    expect(result[1]).toEqual([{ type: "delete", text: "line2" }]);
  });

  it("should handle empty old lines", () => {
    const result = diffLineChars([], ["new line"]);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual([{ type: "insert", text: "new line" }]);
  });

  it("should handle empty new lines", () => {
    const result = diffLineChars(["old line"], []);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual([{ type: "delete", text: "old line" }]);
  });
});
