/**
 * Conflict detector - watches for files with merge conflicts
 */

import * as vscode from "vscode";
import { hasConflictMarkers, getGitRoot, isGitMergeState } from "./git/git-integration";

/**
 * Context key for whether active file has conflicts
 */
export const CONTEXT_KEY_HAS_CONFLICTS = "triceratops.activeFileHasConflicts";

/**
 * Register conflict detection listeners
 */
export function registerConflictDetector(context: vscode.ExtensionContext): void {
  // Check on document open
  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument(async (document) => {
      await checkDocumentForConflicts(document);
    }),
  );

  // Check on active editor change
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor(async (editor) => {
      if (editor) {
        await checkDocumentForConflicts(editor.document);
      } else {
        await vscode.commands.executeCommand("setContext", CONTEXT_KEY_HAS_CONFLICTS, false);
      }
    }),
  );

  // Check on document change
  context.subscriptions.push(
    vscode.workspace.onDidChangeTextDocument(async (event) => {
      if (event.document === vscode.window.activeTextEditor?.document) {
        await checkDocumentForConflicts(event.document);
      }
    }),
  );

  // Check active document on activation
  if (vscode.window.activeTextEditor) {
    checkDocumentForConflicts(vscode.window.activeTextEditor.document);
  }
}

/**
 * Check a document for conflict markers and set context
 */
async function checkDocumentForConflicts(document: vscode.TextDocument): Promise<void> {
  // Skip non-file documents
  if (document.uri.scheme !== "file") {
    await vscode.commands.executeCommand("setContext", CONTEXT_KEY_HAS_CONFLICTS, false);
    return;
  }

  const content = document.getText();
  const hasConflicts = hasConflictMarkers(content);

  await vscode.commands.executeCommand("setContext", CONTEXT_KEY_HAS_CONFLICTS, hasConflicts);

  // Show notification if configured
  if (hasConflicts) {
    const config = vscode.workspace.getConfiguration("triceratops");
    if (config.get<boolean>("showConflictNotification", true)) {
      const choice = await vscode.window.showInformationMessage(
        "This file has merge conflicts. Would you like to resolve them with Triceratops?",
        "Open Merge Editor",
        "Dismiss",
        "Don't show again",
      );

      if (choice === "Open Merge Editor") {
        await vscode.commands.executeCommand("triceratops.openInMergeEditor", document.uri);
      } else if (choice === "Don't show again") {
        await config.update("showConflictNotification", false, vscode.ConfigurationTarget.Global);
      }
    }
  }
}

/**
 * Create diagnostic collection for conflict markers
 */
export function createConflictDiagnostics(context: vscode.ExtensionContext): vscode.DiagnosticCollection {
  const diagnostics = vscode.languages.createDiagnosticCollection("triceratops-conflicts");
  context.subscriptions.push(diagnostics);

  // Update diagnostics on document change
  context.subscriptions.push(
    vscode.workspace.onDidChangeTextDocument((event) => {
      updateDiagnostics(event.document, diagnostics);
    }),
  );

  // Update diagnostics on document open
  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument((document) => {
      updateDiagnostics(document, diagnostics);
    }),
  );

  // Clear diagnostics on document close
  context.subscriptions.push(
    vscode.workspace.onDidCloseTextDocument((document) => {
      diagnostics.delete(document.uri);
    }),
  );

  return diagnostics;
}

/**
 * Update diagnostics for a document
 */
function updateDiagnostics(document: vscode.TextDocument, diagnostics: vscode.DiagnosticCollection): void {
  if (document.uri.scheme !== "file") return;

  const text = document.getText();
  const conflictDiagnostics: vscode.Diagnostic[] = [];

  // Find conflict markers
  const conflictStartRegex = /^<{7}\s/gm;
  let match;

  while ((match = conflictStartRegex.exec(text)) !== null) {
    const startPos = document.positionAt(match.index);
    const endPos = document.positionAt(match.index + match[0].length);

    const diagnostic = new vscode.Diagnostic(
      new vscode.Range(startPos, endPos),
      "Unresolved merge conflict",
      vscode.DiagnosticSeverity.Error,
    );
    diagnostic.source = "Triceratops";
    diagnostic.code = "merge-conflict";

    conflictDiagnostics.push(diagnostic);
  }

  diagnostics.set(document.uri, conflictDiagnostics);
}
