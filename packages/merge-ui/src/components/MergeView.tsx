/**
 * MergeView - The main 3-way merge layout component
 *
 * Default layout: Ours | Result | Theirs (3 panels)
 * With base shown: Ours | Base | Result | Theirs (4 panels)
 */

import React, { useRef, useCallback } from "react";
import { EditorPanel, EditorPanelRef } from "./EditorPanel.js";

export interface MergeViewProps {
  /** Base (common ancestor) document */
  base: string;
  /** Ours (local) document */
  ours: string;
  /** Theirs (remote) document */
  theirs: string;
  /** Result (merged) document */
  result: string;
  /** Callback when result changes */
  onResultChange?: (result: string) => void;
  /** Whether to show the base panel (default: false for 3-panel layout) */
  showBase?: boolean;
  /** Whether to show the ours panel */
  showOurs?: boolean;
  /** Whether to show the theirs panel */
  showTheirs?: boolean;
  /** CSS class name */
  className?: string;
}

export interface MergeViewRef {
  /** Get references to all editor panels */
  getPanels(): {
    ours: EditorPanelRef | null;
    base: EditorPanelRef | null;
    theirs: EditorPanelRef | null;
    result: EditorPanelRef | null;
  };
  /** Scroll all panels to a line */
  scrollToLine(line: number): void;
}

/**
 * MergeView displays a 3-way merge layout
 * Default: Ours | Result | Theirs (3 panels)
 * With base: Ours | Base | Result | Theirs (4 panels)
 */
export const MergeView = React.forwardRef<MergeViewRef, MergeViewProps>(function MergeView(
  {
    base,
    ours,
    theirs,
    result,
    onResultChange,
    showBase = false,
    showOurs = true,
    showTheirs = true,
    className = "",
  },
  ref,
) {
  const oursRef = useRef<EditorPanelRef>(null);
  const baseRef = useRef<EditorPanelRef>(null);
  const theirsRef = useRef<EditorPanelRef>(null);
  const resultRef = useRef<EditorPanelRef>(null);

  // Track if we're currently syncing scroll to prevent feedback loops
  const isSyncing = useRef(false);

  // Expose ref methods
  React.useImperativeHandle(ref, () => ({
    getPanels() {
      return {
        ours: oursRef.current,
        base: baseRef.current,
        theirs: theirsRef.current,
        result: resultRef.current,
      };
    },
    scrollToLine(line: number) {
      oursRef.current?.scrollToLine(line);
      baseRef.current?.scrollToLine(line);
      theirsRef.current?.scrollToLine(line);
      resultRef.current?.scrollToLine(line);
    },
  }));

  // Sync scroll across all panels
  const handleScroll = useCallback((scrollTop: number, source: "ours" | "base" | "theirs" | "result") => {
    if (isSyncing.current) return;
    isSyncing.current = true;

    // Sync all other panels to the same scroll position
    if (source !== "ours" && oursRef.current) {
      oursRef.current.setScrollTop(scrollTop);
    }
    if (source !== "base" && baseRef.current) {
      baseRef.current.setScrollTop(scrollTop);
    }
    if (source !== "theirs" && theirsRef.current) {
      theirsRef.current.setScrollTop(scrollTop);
    }
    if (source !== "result" && resultRef.current) {
      resultRef.current.setScrollTop(scrollTop);
    }

    // Reset sync flag after a short delay
    requestAnimationFrame(() => {
      isSyncing.current = false;
    });
  }, []);

  const visiblePanelCount = [showOurs, showBase, showTheirs, true].filter(Boolean).length;
  const panelWidth = `${100 / visiblePanelCount}%`;

  return (
    <div className={`merge-view ${className}`} style={containerStyle}>
      {/* Left panel: Ours (Local) */}
      {showOurs && (
        <div style={{ ...panelWrapperStyle, width: panelWidth }}>
          <EditorPanel
            ref={oursRef}
            doc={ours}
            readonly
            title="Ours (Local)"
            onScroll={(scrollTop) => handleScroll(scrollTop, "ours")}
          />
        </div>
      )}
      {/* Optional: Base (Ancestor) - hidden by default */}
      {showBase && (
        <div style={{ ...panelWrapperStyle, width: panelWidth }}>
          <EditorPanel
            ref={baseRef}
            doc={base}
            readonly
            title="Base (Ancestor)"
            onScroll={(scrollTop) => handleScroll(scrollTop, "base")}
          />
        </div>
      )}
      {/* Center panel: Result (Merged) - editable */}
      <div style={{ ...panelWrapperStyle, width: panelWidth }}>
        <EditorPanel
          ref={resultRef}
          doc={result}
          title="Result (Merged)"
          onDocChange={onResultChange}
          onScroll={(scrollTop) => handleScroll(scrollTop, "result")}
        />
      </div>
      {/* Right panel: Theirs (Remote) */}
      {showTheirs && (
        <div style={{ ...panelWrapperStyle, width: panelWidth }}>
          <EditorPanel
            ref={theirsRef}
            doc={theirs}
            readonly
            title="Theirs (Remote)"
            onScroll={(scrollTop) => handleScroll(scrollTop, "theirs")}
          />
        </div>
      )}
    </div>
  );
});

const containerStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "row",
  height: "100%",
  width: "100%",
  gap: "4px",
  backgroundColor: "#e0e0e0",
  padding: "4px",
  boxSizing: "border-box",
};

const panelWrapperStyle: React.CSSProperties = {
  height: "100%",
  minWidth: "150px",
  overflow: "hidden",
};
