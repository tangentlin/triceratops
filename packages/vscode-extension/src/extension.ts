/**
 * Triceratops VSCode Extension
 *
 * A visual 3-way merge tool for VSCode
 */

import * as vscode from "vscode";
import { registerCommands } from "./commands";
import { registerConflictDetector, createConflictDiagnostics } from "./conflict-detector";
import { MergeEditorProvider } from "./merge-editor-provider";
import { registerUriHandler } from "./uri-handler";

/**
 * Extension activation
 */
export function activate(context: vscode.ExtensionContext): void {
  console.log("Triceratops extension is now active");

  // Register custom editor provider
  context.subscriptions.push(MergeEditorProvider.register(context));

  // Register commands
  registerCommands(context);

  // Register conflict detector
  registerConflictDetector(context);

  // Create diagnostic collection for conflict markers
  createConflictDiagnostics(context);

  // Register URI handler for git mergetool integration
  registerUriHandler(context);
}

/**
 * Extension deactivation
 */
export function deactivate(): void {
  // Cleanup
}
