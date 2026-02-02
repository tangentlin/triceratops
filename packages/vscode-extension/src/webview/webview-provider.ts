/**
 * WebView provider for the merge editor
 */

import * as vscode from "vscode";
import type { MergeConflictInputs } from "../git/git-integration";

/**
 * Message types for WebView communication
 */
export type WebViewMessage =
  | { type: "init"; data: MergeConflictInputs; theme: ThemeData }
  | { type: "themeChanged"; theme: ThemeData }
  | { type: "save"; result: string }
  | { type: "resolved"; filePath: string }
  | { type: "dirty"; isDirty: boolean };

export type ExtensionMessage =
  | { type: "saveResult"; result: string }
  | { type: "requestSave" }
  | { type: "cancel" };

/**
 * Theme data to pass to WebView
 */
export interface ThemeData {
  kind: "light" | "dark" | "high-contrast";
  colors: Record<string, string>;
}

/**
 * Get current theme data from VSCode
 */
export function getThemeData(): ThemeData {
  const colorTheme = vscode.window.activeColorTheme;
  const kind =
    colorTheme.kind === vscode.ColorThemeKind.Dark
      ? "dark"
      : colorTheme.kind === vscode.ColorThemeKind.HighContrast ||
          colorTheme.kind === vscode.ColorThemeKind.HighContrastLight
        ? "high-contrast"
        : "light";

  // Extract relevant colors
  const colors: Record<string, string> = {};

  // These are common VSCode CSS variables that we'll pass to the WebView
  // The actual values come from the theme
  const colorNames = [
    "editor.background",
    "editor.foreground",
    "editorLineNumber.foreground",
    "editor.selectionBackground",
    "merge.currentHeaderBackground",
    "merge.currentContentBackground",
    "merge.incomingHeaderBackground",
    "merge.incomingContentBackground",
    "merge.commonHeaderBackground",
    "merge.commonContentBackground",
  ];

  // Note: In a real implementation, we'd extract these from the workbench color API
  // For now, we provide sensible defaults based on theme kind

  if (kind === "dark") {
    colors["editor.background"] = "#1e1e1e";
    colors["editor.foreground"] = "#d4d4d4";
    colors["editorLineNumber.foreground"] = "#858585";
    colors["merge.currentHeaderBackground"] = "rgba(64, 200, 174, 0.5)";
    colors["merge.currentContentBackground"] = "rgba(64, 200, 174, 0.2)";
    colors["merge.incomingHeaderBackground"] = "rgba(64, 166, 255, 0.5)";
    colors["merge.incomingContentBackground"] = "rgba(64, 166, 255, 0.2)";
    colors["merge.commonHeaderBackground"] = "rgba(96, 96, 96, 0.4)";
    colors["merge.commonContentBackground"] = "rgba(96, 96, 96, 0.2)";
  } else {
    colors["editor.background"] = "#ffffff";
    colors["editor.foreground"] = "#000000";
    colors["editorLineNumber.foreground"] = "#237893";
    colors["merge.currentHeaderBackground"] = "rgba(64, 200, 174, 0.5)";
    colors["merge.currentContentBackground"] = "rgba(64, 200, 174, 0.2)";
    colors["merge.incomingHeaderBackground"] = "rgba(64, 166, 255, 0.5)";
    colors["merge.incomingContentBackground"] = "rgba(64, 166, 255, 0.2)";
    colors["merge.commonHeaderBackground"] = "rgba(96, 96, 96, 0.4)";
    colors["merge.commonContentBackground"] = "rgba(96, 96, 96, 0.2)";
  }

  return { kind, colors };
}

/**
 * Create the HTML content for the merge editor WebView
 */
export function getMergeEditorHtml(
  webview: vscode.Webview,
  extensionUri: vscode.Uri,
  inputs: MergeConflictInputs,
): string {
  const theme = getThemeData();

  // Get the local path to main script
  const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "dist", "webview", "index.js"));
  const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "dist", "webview", "index.css"));

  // Use a nonce to only allow specific scripts to be run
  const nonce = getNonce();

  // Serialize the initial data
  const initData = JSON.stringify({
    type: "init",
    data: inputs,
    theme,
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';">
  <link href="${styleUri}" rel="stylesheet">
  <title>Triceratops Merge Editor</title>
  <style>
    :root {
      --vscode-editor-background: ${theme.colors["editor.background"]};
      --vscode-editor-foreground: ${theme.colors["editor.foreground"]};
    }
    html, body, #root {
      height: 100%;
      margin: 0;
      padding: 0;
      overflow: hidden;
      background: var(--vscode-editor-background);
      color: var(--vscode-editor-foreground);
    }
  </style>
</head>
<body>
  <div id="root"></div>
  <script nonce="${nonce}">
    window.__TRICERATOPS_INIT__ = ${initData};
  </script>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}

/**
 * Generate a nonce string
 */
function getNonce(): string {
  let text = "";
  const possible = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  for (let i = 0; i < 32; i++) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
}
