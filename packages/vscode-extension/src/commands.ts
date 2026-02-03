/**
 * VSCode commands for Triceratops
 */

import * as vscode from "vscode";
import * as path from "path";
import {
  getConflictInputs,
  getGitRoot,
  getConflictedFiles,
  hasConflictMarkers,
  isGitMergeState,
} from "./git/git-integration";
import { getMergeEditorHtml, getThemeData } from "./webview/webview-provider";

/**
 * Register all commands
 */
export function registerCommands(context: vscode.ExtensionContext): void {
  // Open current file in merge editor
  context.subscriptions.push(
    vscode.commands.registerCommand("triceratops.openInMergeEditor", async (uri?: vscode.Uri) => {
      const targetUri = uri || vscode.window.activeTextEditor?.document.uri;
      if (!targetUri) {
        vscode.window.showErrorMessage("No file selected");
        return;
      }
      await openInMergeEditor(context, targetUri);
    }),
  );

  // Open all conflicted files
  context.subscriptions.push(
    vscode.commands.registerCommand("triceratops.openAllConflicts", async () => {
      const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
      if (!workspaceFolder) {
        vscode.window.showErrorMessage("No workspace folder open");
        return;
      }

      const gitRoot = await getGitRoot(workspaceFolder.uri.fsPath);
      if (!gitRoot) {
        vscode.window.showErrorMessage("Not a Git repository");
        return;
      }

      const conflicts = await getConflictedFiles(gitRoot);
      if (conflicts.length === 0) {
        vscode.window.showInformationMessage("No merge conflicts found");
        return;
      }

      // Open each conflict in a new tab
      for (const file of conflicts) {
        await openInMergeEditor(context, vscode.Uri.file(file));
      }
    }),
  );

  // Configure Git mergetool
  context.subscriptions.push(
    vscode.commands.registerCommand("triceratops.configureGitMergetool", async () => {
      const terminal = vscode.window.createTerminal("Triceratops Setup");
      terminal.show();
      terminal.sendText('git config --global mergetool.triceratops.cmd "code --wait --merge $LOCAL $BASE $REMOTE $MERGED"');
      terminal.sendText("git config --global mergetool.triceratops.trustExitCode true");
      terminal.sendText("git config --global merge.tool triceratops");
      vscode.window.showInformationMessage("Git mergetool configured to use Triceratops");
    }),
  );

  // Accept ours for current conflict
  context.subscriptions.push(
    vscode.commands.registerCommand("triceratops.acceptOurs", () => {
      // This will be handled by the webview
      vscode.commands.executeCommand("triceratops.sendToWebview", { type: "acceptOurs" });
    }),
  );

  // Accept theirs for current conflict
  context.subscriptions.push(
    vscode.commands.registerCommand("triceratops.acceptTheirs", () => {
      vscode.commands.executeCommand("triceratops.sendToWebview", { type: "acceptTheirs" });
    }),
  );

  // Accept both
  context.subscriptions.push(
    vscode.commands.registerCommand("triceratops.acceptBoth", () => {
      vscode.commands.executeCommand("triceratops.sendToWebview", { type: "acceptBoth" });
    }),
  );

  // Navigate to next conflict
  context.subscriptions.push(
    vscode.commands.registerCommand("triceratops.nextConflict", () => {
      vscode.commands.executeCommand("triceratops.sendToWebview", { type: "nextConflict" });
    }),
  );

  // Navigate to previous conflict
  context.subscriptions.push(
    vscode.commands.registerCommand("triceratops.previousConflict", () => {
      vscode.commands.executeCommand("triceratops.sendToWebview", { type: "previousConflict" });
    }),
  );
}

/**
 * Open a file in the merge editor
 */
async function openInMergeEditor(context: vscode.ExtensionContext, uri: vscode.Uri): Promise<void> {
  // Check if file has conflicts
  const inputs = await getConflictInputs(uri.fsPath);
  if (!inputs) {
    // Try reading the file to check for conflict markers
    try {
      const content = await vscode.workspace.fs.readFile(uri);
      const text = Buffer.from(content).toString("utf8");

      if (!hasConflictMarkers(text)) {
        vscode.window.showInformationMessage("No merge conflicts found in this file");
        return;
      }

      // File has conflict markers but no Git stages - need to parse manually
      vscode.window.showWarningMessage("Cannot resolve: file has conflict markers but is not in Git merge state");
      return;
    } catch {
      vscode.window.showErrorMessage("Could not read file");
      return;
    }
  }

  // Create and show webview panel
  const panel = vscode.window.createWebviewPanel(
    "triceratops.mergeEditor",
    `Merge: ${inputs.fileName}`,
    vscode.ViewColumn.Active,
    {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, "dist")],
    },
  );

  // Set up webview content
  panel.webview.html = getMergeEditorHtml(panel.webview, context.extensionUri, inputs);

  // Handle messages from webview
  panel.webview.onDidReceiveMessage(
    async (message) => {
      switch (message.type) {
        case "save":
          try {
            await vscode.workspace.fs.writeFile(uri, Buffer.from(message.result, "utf8"));
            vscode.window.showInformationMessage("Merge saved successfully");
          } catch (error) {
            vscode.window.showErrorMessage(`Failed to save: ${error}`);
          }
          break;
        case "resolved":
          panel.dispose();
          break;
      }
    },
    undefined,
    context.subscriptions,
  );

  // Listen for theme changes
  const themeListener = vscode.window.onDidChangeActiveColorTheme(() => {
    panel.webview.postMessage({
      type: "themeChanged",
      theme: getThemeData(),
    });
  });

  panel.onDidDispose(() => {
    themeListener.dispose();
  });
}
