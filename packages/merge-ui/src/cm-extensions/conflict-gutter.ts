/**
 * Conflict gutter extension for CodeMirror 6
 * Adds gutter markers for conflict regions in the result panel
 */

import { EditorView, gutter, GutterMarker } from "@codemirror/view";
import { StateField, StateEffect, RangeSet, RangeSetBuilder } from "@codemirror/state";
import type { ConflictStatus, LineRange } from "@triceratops/merge-engine";

/**
 * Configuration for a conflict marker
 */
export interface ConflictMarker {
  /** Line range of the conflict */
  range: LineRange;
  /** Current resolution status */
  status: ConflictStatus;
}

/**
 * Effect to set conflict markers
 */
export const setConflictMarkers = StateEffect.define<ConflictMarker[]>();

/**
 * Gutter marker for unresolved conflicts
 */
class UnresolvedConflictMarker extends GutterMarker {
  toDOM() {
    const marker = document.createElement("div");
    marker.className = "cm-conflict-marker unresolved";
    marker.style.cssText = `
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background-color: #f59e0b;
      margin: auto;
    `;
    marker.title = "Unresolved conflict";
    return marker;
  }
}

/**
 * Gutter marker for resolved conflicts
 */
class ResolvedConflictMarker extends GutterMarker {
  toDOM() {
    const marker = document.createElement("div");
    marker.className = "cm-conflict-marker resolved";
    marker.style.cssText = `
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background-color: #22c55e;
      margin: auto;
    `;
    marker.title = "Resolved conflict";
    return marker;
  }
}

const unresolvedMarker = new UnresolvedConflictMarker();
const resolvedMarker = new ResolvedConflictMarker();

/**
 * State field for conflict marker positions
 */
const conflictMarkersField = StateField.define<RangeSet<GutterMarker>>({
  create() {
    return RangeSet.empty;
  },
  update(markers, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setConflictMarkers)) {
        const conflicts = effect.value;
        const builder = new RangeSetBuilder<GutterMarker>();
        const doc = transaction.state.doc;

        // Sort conflicts by start line
        const sorted = [...conflicts].sort((a, b) => a.range.start - b.range.start);

        for (const conflict of sorted) {
          const marker = conflict.status === "unresolved" ? unresolvedMarker : resolvedMarker;

          // Add marker at the start of each conflict line
          for (let line = conflict.range.start; line < conflict.range.end; line++) {
            if (line >= doc.lines) break;
            const lineInfo = doc.line(line + 1);
            builder.add(lineInfo.from, lineInfo.from, marker);
          }
        }

        return builder.finish();
      }
    }

    return markers.map(transaction.changes);
  },
});

/**
 * Conflict gutter extension
 */
export function conflictGutter() {
  return [
    conflictMarkersField,
    gutter({
      class: "cm-conflict-gutter",
      markers: (view) => view.state.field(conflictMarkersField),
      initialSpacer: () => unresolvedMarker,
    }),
    EditorView.baseTheme({
      ".cm-conflict-gutter": {
        width: "16px",
        backgroundColor: "#f9fafb",
      },
    }),
  ];
}

/**
 * Helper to update conflict markers
 */
export function updateConflictMarkers(view: EditorView, conflicts: ConflictMarker[]) {
  view.dispatch({
    effects: setConflictMarkers.of(conflicts),
  });
}
