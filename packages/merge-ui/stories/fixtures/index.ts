/**
 * Test fixtures for Storybook stories
 */

export interface MergeFixture {
  name: string;
  description: string;
  base: string;
  ours: string;
  theirs: string;
  language?: string;
}

/**
 * Trivial conflict - single line changed by both sides
 */
export const trivialConflict: MergeFixture = {
  name: "Trivial Conflict",
  description: "A simple single-line conflict",
  base: `function greet(name) {
  return "Hello, " + name;
}

module.exports = { greet };`,
  ours: `function greet(name) {
  return "Hi, " + name + "!";
}

module.exports = { greet };`,
  theirs: `function greet(name) {
  return "Hello there, " + name + "!";
}

module.exports = { greet };`,
  language: "javascript",
};

/**
 * Multi-conflict - multiple conflicts in one file
 */
export const multiConflict: MergeFixture = {
  name: "Multiple Conflicts",
  description: "A file with multiple conflicts",
  base: `// Configuration file
const config = {
  name: "app",
  version: "1.0.0",
  author: "Original Author",
  dependencies: {
    lodash: "4.0.0",
  },
};

function validateConfig(cfg) {
  return cfg.name && cfg.version;
}

module.exports = { config, validateConfig };`,
  ours: `// Configuration file
const config = {
  name: "my-app",
  version: "2.0.0",
  author: "Original Author",
  dependencies: {
    lodash: "4.17.21",
    react: "18.0.0",
  },
};

function validateConfig(cfg) {
  if (!cfg.name) throw new Error("Name required");
  if (!cfg.version) throw new Error("Version required");
  return true;
}

module.exports = { config, validateConfig };`,
  theirs: `// Configuration file
const config = {
  name: "super-app",
  version: "1.5.0",
  author: "New Author",
  dependencies: {
    lodash: "4.17.20",
    vue: "3.0.0",
  },
};

function validateConfig(cfg) {
  return Boolean(cfg.name && cfg.version && cfg.author);
}

module.exports = { config, validateConfig };`,
  language: "javascript",
};

/**
 * No conflicts - clean merge
 */
export const noConflicts: MergeFixture = {
  name: "No Conflicts",
  description: "A clean merge with no conflicts",
  base: `function add(a, b) {
  return a + b;
}

function subtract(a, b) {
  return a - b;
}

module.exports = { add, subtract };`,
  ours: `function add(a, b) {
  return a + b;
}

function subtract(a, b) {
  return a - b;
}

function multiply(a, b) {
  return a * b;
}

module.exports = { add, subtract, multiply };`,
  theirs: `function add(a, b) {
  return a + b;
}

function divide(a, b) {
  return a / b;
}

function subtract(a, b) {
  return a - b;
}

module.exports = { add, divide, subtract };`,
  language: "javascript",
};

/**
 * Large file - for performance testing
 */
export function generateLargeFile(lineCount: number): MergeFixture {
  const baseLines: string[] = [];
  const oursLines: string[] = [];
  const theirsLines: string[] = [];

  for (let i = 0; i < lineCount; i++) {
    const baseLine = `// Line ${i + 1}: This is the base version`;
    baseLines.push(baseLine);

    if (i % 100 === 50) {
      // Every 100 lines, create a conflict
      oursLines.push(`// Line ${i + 1}: Modified by OURS branch`);
      theirsLines.push(`// Line ${i + 1}: Modified by THEIRS branch`);
    } else if (i % 100 === 75) {
      // Ours-only change
      oursLines.push(`// Line ${i + 1}: Only ours changed this`);
      theirsLines.push(baseLine);
    } else if (i % 100 === 25) {
      // Theirs-only change
      oursLines.push(baseLine);
      theirsLines.push(`// Line ${i + 1}: Only theirs changed this`);
    } else {
      oursLines.push(baseLine);
      theirsLines.push(baseLine);
    }
  }

  return {
    name: `Large File (${lineCount} lines)`,
    description: `A ${lineCount}-line file for performance testing`,
    base: baseLines.join("\n"),
    ours: oursLines.join("\n"),
    theirs: theirsLines.join("\n"),
    language: "javascript",
  };
}

/**
 * All fixtures as an array
 */
export const allFixtures: MergeFixture[] = [
  trivialConflict,
  multiConflict,
  noConflicts,
];
