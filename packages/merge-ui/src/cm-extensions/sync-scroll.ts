/**
 * Scroll synchronization extension for CodeMirror 6
 */

import { EditorView, ViewPlugin, ViewUpdate } from "@codemirror/view";

export interface ScrollSyncOptions {
  /** Callback when scroll position changes */
  onScroll?: (scrollInfo: ScrollInfo) => void;
  /** Other views to sync with */
  syncTargets?: () => EditorView[];
}

export interface ScrollInfo {
  /** Scroll position from top in pixels */
  scrollTop: number;
  /** Scroll position from left in pixels */
  scrollLeft: number;
  /** Total scrollable height */
  scrollHeight: number;
  /** Visible viewport height */
  clientHeight: number;
  /** Scroll percentage (0-1) */
  scrollPercentage: number;
}

/**
 * Internal plugin class for scroll sync
 */
class ScrollSyncPlugin {
  view: EditorView;
  isSyncing: boolean;
  options: ScrollSyncOptions;

  constructor(view: EditorView, options: ScrollSyncOptions) {
    this.view = view;
    this.isSyncing = false;
    this.options = options;
    this.handleScroll = this.handleScroll.bind(this);
    view.scrollDOM.addEventListener("scroll", this.handleScroll, { passive: true });
  }

  handleScroll() {
    if (this.isSyncing) return;

    const scrollDOM = this.view.scrollDOM;
    const scrollInfo: ScrollInfo = {
      scrollTop: scrollDOM.scrollTop,
      scrollLeft: scrollDOM.scrollLeft,
      scrollHeight: scrollDOM.scrollHeight,
      clientHeight: scrollDOM.clientHeight,
      scrollPercentage:
        scrollDOM.scrollHeight > scrollDOM.clientHeight
          ? scrollDOM.scrollTop / (scrollDOM.scrollHeight - scrollDOM.clientHeight)
          : 0,
    };

    // Notify callback
    if (this.options.onScroll) {
      this.options.onScroll(scrollInfo);
    }

    // Sync other views
    if (this.options.syncTargets) {
      this.syncViews(scrollInfo);
    }
  }

  syncViews(scrollInfo: ScrollInfo) {
    const targets = this.options.syncTargets?.() ?? [];
    this.isSyncing = true;

    for (const target of targets) {
      if (target !== this.view) {
        target.scrollDOM.scrollTop = scrollInfo.scrollTop;
        target.scrollDOM.scrollLeft = scrollInfo.scrollLeft;
      }
    }

    // Reset sync flag after animation frame
    requestAnimationFrame(() => {
      this.isSyncing = false;
    });
  }

  update(_update: ViewUpdate) {
    // Could respond to document changes if needed
  }

  destroy() {
    this.view.scrollDOM.removeEventListener("scroll", this.handleScroll);
  }
}

/**
 * Create a scroll sync plugin for CodeMirror
 */
export function scrollSync(options: ScrollSyncOptions = {}) {
  return ViewPlugin.define((view) => new ScrollSyncPlugin(view, options));
}

/**
 * Utility to scroll a view to a specific line
 */
export function scrollToLine(view: EditorView, line: number): void {
  const docLines = view.state.doc.lines;
  const targetLine = Math.max(1, Math.min(line + 1, docLines));
  const lineInfo = view.state.doc.line(targetLine);
  const lineBlock = view.lineBlockAt(lineInfo.from);

  view.scrollDOM.scrollTop = lineBlock.top;
}

/**
 * Utility to get the first visible line number
 */
export function getFirstVisibleLine(view: EditorView): number {
  const scrollTop = view.scrollDOM.scrollTop;
  const block = view.lineBlockAtHeight(scrollTop);
  const line = view.state.doc.lineAt(block.from);
  return line.number - 1; // Convert to 0-indexed
}

/**
 * Utility to get the last visible line number
 */
export function getLastVisibleLine(view: EditorView): number {
  const scrollBottom = view.scrollDOM.scrollTop + view.scrollDOM.clientHeight;
  const block = view.lineBlockAtHeight(scrollBottom);
  const line = view.state.doc.lineAt(block.from);
  return line.number - 1; // Convert to 0-indexed
}

/**
 * Utility to get visible line range
 */
export function getVisibleLineRange(view: EditorView): { first: number; last: number } {
  return {
    first: getFirstVisibleLine(view),
    last: getLastVisibleLine(view),
  };
}
