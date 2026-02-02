/**
 * WebView entry point for VSCode extension
 *
 * This file initializes the merge UI within a VSCode WebView panel
 */

import "./webview.css";
import React, { useState, useCallback, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { MergeView } from "./components/MergeView.js";
import { Toolbar } from "./components/Toolbar.js";

interface MergeConflictInputs {
  baseContent: string;
  oursContent: string;
  theirsContent: string;
  resultContent: string;
  fileName: string;
  oursLabel?: string;
  baseLabel?: string;
  theirsLabel?: string;
}

declare global {
  interface Window {
    __TRICERATOPS_INIT__?: {
      type: "init";
      data: MergeConflictInputs;
      theme: {
        kind: "light" | "dark" | "high-contrast";
        colors: Record<string, string>;
      };
    };
  }

  function acquireVsCodeApi(): {
    postMessage(message: unknown): void;
    getState(): unknown;
    setState(state: unknown): void;
  };
}

// Get the VSCode API
const vscode = acquireVsCodeApi();

interface WebViewAppProps {
  initData: NonNullable<typeof window.__TRICERATOPS_INIT__>;
}

function WebViewApp({ initData }: WebViewAppProps) {
  const [result, setResult] = useState(initData.data.resultContent);
  const [isDirty, setIsDirty] = useState(false);

  const handleResultChange = useCallback((newResult: string) => {
    setResult(newResult);
    setIsDirty(true);
  }, []);

  const handleSave = useCallback(() => {
    vscode.postMessage({ type: "saveResult", result });
    setIsDirty(false);
  }, [result]);

  // Listen for messages from extension
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const message = event.data;
      switch (message.type) {
        case "themeChanged":
          // Update CSS variables
          const rootEl = document.documentElement;
          for (const [key, value] of Object.entries(message.theme.colors)) {
            rootEl.style.setProperty(`--vscode-${key.replace(/\./g, "-")}`, value as string);
          }
          break;
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  // Keyboard shortcut for save
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        handleSave();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleSave]);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Toolbar
        totalConflicts={0}
        resolvedConflicts={0}
        canUndo={false}
        canRedo={false}
        onPreviousConflict={() => {}}
        onNextConflict={() => {}}
        onSave={isDirty ? handleSave : undefined}
      />
      <div style={{ flex: 1, overflow: "hidden" }}>
        <MergeView
          base={initData.data.baseContent}
          ours={initData.data.oursContent}
          theirs={initData.data.theirsContent}
          result={result}
          onResultChange={handleResultChange}
        />
      </div>
    </div>
  );
}

// Get initial data from the global
const initData = window.__TRICERATOPS_INIT__;

if (!initData) {
  console.error("No initial data provided to Triceratops WebView");
} else {
  // Create root element
  const container = document.getElementById("root");
  if (container) {
    const root = createRoot(container);

    // Render the app
    root.render(
      <React.StrictMode>
        <WebViewApp initData={initData} />
      </React.StrictMode>,
    );
  }
}
