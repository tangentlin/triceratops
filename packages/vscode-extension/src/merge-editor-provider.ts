/**
 * Custom editor provider for merge conflicts
 */

import * as vscode from "vscode";
import * as fs from "fs/promises";
import { getConflictInputs, stageFile, hasConflictMarkers } from "./git/git-integration";
import { getMergeEditorHtml, getThemeData, type ExtensionMessage } from "./webview/webview-provider";

/**
 * Custom editor provider for .triceratops-merge files
 */
export class MergeEditorProvider implements vscode.CustomTextEditorProvider {
  public static readonly viewType = "triceratops.mergeEditor";

  constructor(private readonly extensionUri: vscode.Uri) {}

  /**
   * Register the provider
   */
  static register(context: vscode.ExtensionContext): vscode.Disposable {
    const provider = new MergeEditorProvider(context.extensionUri);
    return vscode.window.registerCustomEditorProvider(MergeEditorProvider.viewType, provider, {
      webviewOptions: {
        retainContextWhenHidden: true,
      },
      supportsMultipleEditorsPerDocument: false,
    });
  }

  async resolveCustomTextEditor(
    document: vscode.TextDocument,
    webviewPanel: vscode.WebviewPanel,
    _token: vscode.CancellationToken,
  ): Promise<void> {
    // Set up the webview
    webviewPanel.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, "dist")],
    };

    // Get conflict inputs
    const inputs = await getConflictInputs(document.uri.fsPath);
    if (!inputs) {
      vscode.window.showErrorMessage("Could not read merge conflict data");
      return;
    }

    // Set up HTML
    webviewPanel.webview.html = getMergeEditorHtml(webviewPanel.webview, this.extensionUri, inputs);

    // Handle messages from webview
    webviewPanel.webview.onDidReceiveMessage(async (message: ExtensionMessage) => {
      switch (message.type) {
        case "saveResult":
          await this.saveResult(document, message.result);
          break;
        case "requestSave":
          // Trigger save UI
          await vscode.commands.executeCommand("workbench.action.files.save");
          break;
      }
    });

    // Listen for theme changes
    const themeListener = vscode.window.onDidChangeActiveColorTheme(() => {
      webviewPanel.webview.postMessage({
        type: "themeChanged",
        theme: getThemeData(),
      });
    });

    webviewPanel.onDidDispose(() => {
      themeListener.dispose();
    });
  }

  private async saveResult(document: vscode.TextDocument, result: string): Promise<void> {
    const edit = new vscode.WorkspaceEdit();
    edit.replace(document.uri, new vscode.Range(0, 0, document.lineCount, 0), result);
    await vscode.workspace.applyEdit(edit);
    await document.save();

    // Auto-stage if configured
    const config = vscode.workspace.getConfiguration("triceratops");
    if (config.get<boolean>("autoStageOnSave", true)) {
      const staged = await stageFile(document.uri.fsPath);
      if (staged) {
        vscode.window.showInformationMessage("Merge resolved and file staged");
      }
    } else {
      vscode.window.showInformationMessage("Merge resolved");
    }
  }
}
