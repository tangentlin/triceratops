/**
 * EditorPanel - A React wrapper around CodeMirror 6
 */

import React, { useEffect, useRef, useImperativeHandle, forwardRef } from "react";
import { EditorState, Extension } from "@codemirror/state";
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";

export interface EditorPanelProps {
  /** The document content */
  doc: string;
  /** Whether the editor is read-only */
  readonly?: boolean;
  /** Additional extensions to apply */
  extensions?: Extension[];
  /** Callback when document changes */
  onDocChange?: (doc: string) => void;
  /** Callback when scroll position changes */
  onScroll?: (scrollTop: number) => void;
  /** CSS class name */
  className?: string;
  /** Panel title shown in header */
  title?: string;
}

export interface EditorPanelRef {
  /** Get the EditorView instance */
  getView(): EditorView | null;
  /** Scroll to a specific line (0-indexed) */
  scrollToLine(line: number): void;
  /** Get the current scroll position */
  getScrollTop(): number;
  /** Set the scroll position */
  setScrollTop(scrollTop: number): void;
  /** Get the visible line range */
  getVisibleRange(): { from: number; to: number };
  /** Get the pixel position of a line */
  getLineTop(line: number): number;
  /** Focus the editor */
  focus(): void;
}

/**
 * EditorPanel wraps a CodeMirror 6 instance with React lifecycle management.
 */
export const EditorPanel = forwardRef<EditorPanelRef, EditorPanelProps>(function EditorPanel(
  { doc, readonly = false, extensions = [], onDocChange, onScroll, className = "", title },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);

  // Expose methods via ref
  useImperativeHandle(ref, () => ({
    getView() {
      return viewRef.current;
    },
    scrollToLine(line: number) {
      const view = viewRef.current;
      if (!view) return;

      const lineInfo = view.state.doc.line(Math.min(line + 1, view.state.doc.lines));
      const coords = view.coordsAtPos(lineInfo.from);
      if (coords) {
        view.scrollDOM.scrollTop = coords.top - view.scrollDOM.getBoundingClientRect().top;
      }
    },
    getScrollTop() {
      return viewRef.current?.scrollDOM.scrollTop ?? 0;
    },
    setScrollTop(scrollTop: number) {
      if (viewRef.current) {
        viewRef.current.scrollDOM.scrollTop = scrollTop;
      }
    },
    getVisibleRange() {
      const view = viewRef.current;
      if (!view) return { from: 0, to: 0 };

      const { from, to } = view.viewport;
      const fromLine = view.state.doc.lineAt(from).number - 1;
      const toLine = view.state.doc.lineAt(to).number - 1;
      return { from: fromLine, to: toLine };
    },
    getLineTop(line: number) {
      const view = viewRef.current;
      if (!view) return 0;

      const lineInfo = view.state.doc.line(Math.min(line + 1, view.state.doc.lines));
      return view.lineBlockAt(lineInfo.from).top;
    },
    focus() {
      viewRef.current?.focus();
    },
  }));

  // Create and destroy EditorView
  useEffect(() => {
    if (!containerRef.current) return;

    const baseExtensions: Extension[] = [
      lineNumbers(),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      history(),
      keymap.of([...defaultKeymap, ...historyKeymap]),
      EditorView.lineWrapping,
    ];

    if (readonly) {
      baseExtensions.push(EditorState.readOnly.of(true));
    }

    // Update listener for document changes
    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged && onDocChange) {
        onDocChange(update.state.doc.toString());
      }
    });

    // Scroll listener
    const scrollListener = EditorView.domEventHandlers({
      scroll: (event, view) => {
        if (onScroll) {
          onScroll(view.scrollDOM.scrollTop);
        }
        return false;
      },
    });

    const state = EditorState.create({
      doc,
      extensions: [...baseExtensions, ...extensions, updateListener, scrollListener],
    });

    const view = new EditorView({
      state,
      parent: containerRef.current,
    });

    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, []); // Only run on mount/unmount

  // Update document when prop changes
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    const currentDoc = view.state.doc.toString();
    if (currentDoc !== doc) {
      view.dispatch({
        changes: {
          from: 0,
          to: currentDoc.length,
          insert: doc,
        },
      });
    }
  }, [doc]);

  return (
    <div className={`editor-panel ${className}`} style={panelStyle}>
      {title && <div style={headerStyle}>{title}</div>}
      <div ref={containerRef} style={editorContainerStyle} />
    </div>
  );
});

const panelStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  height: "100%",
  minWidth: "200px",
  overflow: "hidden",
  border: "1px solid #ddd",
  backgroundColor: "#fff",
};

const headerStyle: React.CSSProperties = {
  padding: "8px 12px",
  backgroundColor: "#f5f5f5",
  borderBottom: "1px solid #ddd",
  fontSize: "12px",
  fontWeight: 600,
  color: "#333",
  textTransform: "uppercase",
  letterSpacing: "0.5px",
};

const editorContainerStyle: React.CSSProperties = {
  flex: 1,
  overflow: "hidden",
};
