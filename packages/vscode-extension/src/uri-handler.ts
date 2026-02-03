/**
 * URI handler for git mergetool integration
 *
 * Handles URIs in the format: vscode://tangent.triceratops/merge?path=/path/to/file
 */

import * as vscode from "vscode";

/**
 * Register the URI handler for Triceratops
 */
export function registerUriHandler(context: vscode.ExtensionContext): void {
  const handler: vscode.UriHandler = {
    handleUri(uri: vscode.Uri): vscode.ProviderResult<void> {
      // Expected format: vscode://tangent.triceratops/merge?path=/path/to/file
      if (uri.path === "/merge") {
        const params = new URLSearchParams(uri.query);
        const filePath = params.get("path");

        if (filePath) {
          const fileUri = vscode.Uri.file(filePath);
          vscode.commands.executeCommand("triceratops.openInMergeEditor", fileUri);
        } else {
          vscode.window.showErrorMessage("Triceratops: No file path provided in URI");
        }
      } else {
        vscode.window.showWarningMessage(`Triceratops: Unknown URI path: ${uri.path}`);
      }
    },
  };

  context.subscriptions.push(vscode.window.registerUriHandler(handler));
}

/**
 * Get the command to configure git to use Triceratops via URI handler
 *
 * This allows using Triceratops without having VSCode open the file directly,
 * instead opening it through the URI scheme which can provide better UX.
 */
export function getGitMergetoolUriConfig(): string[] {
  // Configure git to use the URI handler
  return [
    `git config --global mergetool.triceratops.cmd "code --wait --open-url 'vscode://tangent.triceratops/merge?path=$MERGED'"`,
    `git config --global mergetool.triceratops.trustExitCode true`,
    `git config --global merge.tool triceratops`,
  ];
}
