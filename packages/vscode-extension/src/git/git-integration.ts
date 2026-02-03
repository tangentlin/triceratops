/**
 * Git integration - utilities for working with Git merge conflicts
 */

import * as vscode from "vscode";
import * as path from "path";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

/**
 * Merge conflict inputs from Git
 */
export interface MergeConflictInputs {
  /** Path to the conflicted file */
  filePath: string;
  /** Base (common ancestor) content */
  base: string;
  /** Ours (current branch) content */
  ours: string;
  /** Theirs (incoming branch) content */
  theirs: string;
  /** File name */
  fileName: string;
}

/**
 * Check if a file has Git conflict markers
 */
export function hasConflictMarkers(content: string): boolean {
  const conflictStart = /^<{7}\s/m;
  const conflictMiddle = /^={7}$/m;
  const conflictEnd = /^>{7}\s/m;

  return conflictStart.test(content) && conflictMiddle.test(content) && conflictEnd.test(content);
}

/**
 * Get the Git repository root for a file
 */
export async function getGitRoot(filePath: string): Promise<string | null> {
  try {
    const dir = path.dirname(filePath);
    const { stdout } = await execAsync("git rev-parse --show-toplevel", { cwd: dir });
    return stdout.trim();
  } catch {
    return null;
  }
}

/**
 * Check if Git is in a merge state
 */
export async function isGitMergeState(gitRoot: string): Promise<boolean> {
  try {
    const mergeHeadPath = path.join(gitRoot, ".git", "MERGE_HEAD");
    const rebaseHeadPath = path.join(gitRoot, ".git", "REBASE_HEAD");

    const fs = await import("fs/promises");
    const [mergeExists, rebaseExists] = await Promise.all([
      fs
        .access(mergeHeadPath)
        .then(() => true)
        .catch(() => false),
      fs
        .access(rebaseHeadPath)
        .then(() => true)
        .catch(() => false),
    ]);

    return mergeExists || rebaseExists;
  } catch {
    return false;
  }
}

/**
 * Get the conflict inputs for a file using Git's index stages
 *
 * Stage 1: Base (common ancestor)
 * Stage 2: Ours (current branch, HEAD)
 * Stage 3: Theirs (incoming branch, MERGE_HEAD)
 */
export async function getConflictInputs(filePath: string): Promise<MergeConflictInputs | null> {
  const gitRoot = await getGitRoot(filePath);
  if (!gitRoot) return null;

  try {
    const relativePath = path.relative(gitRoot, filePath);

    // Get base (stage 1)
    const base = await getGitStageContent(gitRoot, relativePath, 1);

    // Get ours (stage 2)
    const ours = await getGitStageContent(gitRoot, relativePath, 2);

    // Get theirs (stage 3)
    const theirs = await getGitStageContent(gitRoot, relativePath, 3);

    if (base === null || ours === null || theirs === null) {
      return null;
    }

    return {
      filePath,
      base,
      ours,
      theirs,
      fileName: path.basename(filePath),
    };
  } catch (error) {
    console.error("Failed to get conflict inputs:", error);
    return null;
  }
}

/**
 * Get content from a specific Git index stage
 */
async function getGitStageContent(gitRoot: string, relativePath: string, stage: number): Promise<string | null> {
  try {
    const { stdout } = await execAsync(`git show :${stage}:${relativePath}`, {
      cwd: gitRoot,
      maxBuffer: 10 * 1024 * 1024, // 10MB buffer
    });
    return stdout;
  } catch {
    return null;
  }
}

/**
 * Stage a file in Git (git add)
 */
export async function stageFile(filePath: string): Promise<boolean> {
  const gitRoot = await getGitRoot(filePath);
  if (!gitRoot) return false;

  try {
    const relativePath = path.relative(gitRoot, filePath);
    await execAsync(`git add "${relativePath}"`, { cwd: gitRoot });
    return true;
  } catch (error) {
    console.error("Failed to stage file:", error);
    return false;
  }
}

/**
 * Get list of conflicted files in the repository
 */
export async function getConflictedFiles(gitRoot: string): Promise<string[]> {
  try {
    const { stdout } = await execAsync("git diff --name-only --diff-filter=U", { cwd: gitRoot });
    return stdout
      .trim()
      .split("\n")
      .filter((f) => f)
      .map((f) => path.join(gitRoot, f));
  } catch {
    return [];
  }
}
