/**
 * Chunk decorations extension for CodeMirror 6
 * Applies background colors and styling to diff chunks
 */

import { EditorView, Decoration, DecorationSet, ViewPlugin, ViewUpdate } from "@codemirror/view";
import { StateField, StateEffect, RangeSetBuilder } from "@codemirror/state";
import type { ChunkKind, LineRange } from "@triceratops/merge-engine";

/**
 * Configuration for a chunk decoration
 */
export interface ChunkDecoration {
  /** Line range to decorate (0-indexed, exclusive end) */
  range: LineRange;
  /** Kind of chunk */
  kind: ChunkKind;
  /** Whether this chunk is focused */
  focused?: boolean;
}

/**
 * Effect to set chunk decorations
 */
export const setChunkDecorations = StateEffect.define<ChunkDecoration[]>();

/**
 * Colors for each chunk kind
 */
const chunkColors = {
  unchanged: "transparent",
  "ours-only": "rgba(0, 200, 0, 0.15)",
  "theirs-only": "rgba(0, 100, 255, 0.15)",
  "both-same": "rgba(0, 150, 100, 0.15)",
  conflict: "rgba(255, 200, 0, 0.25)",
};

const focusedChunkColors = {
  unchanged: "transparent",
  "ours-only": "rgba(0, 200, 0, 0.3)",
  "theirs-only": "rgba(0, 100, 255, 0.3)",
  "both-same": "rgba(0, 150, 100, 0.3)",
  conflict: "rgba(255, 200, 0, 0.4)",
};

/**
 * Create decoration marks for a chunk
 */
function createChunkDecoration(kind: ChunkKind, focused: boolean): Decoration {
  const colors = focused ? focusedChunkColors : chunkColors;
  return Decoration.line({
    attributes: {
      style: `background-color: ${colors[kind]};`,
      class: `chunk-${kind}${focused ? " chunk-focused" : ""}`,
    },
  });
}

/**
 * State field for chunk decorations
 */
export const chunkDecorationsField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decorations, transaction) {
    // Check for set effect
    for (const effect of transaction.effects) {
      if (effect.is(setChunkDecorations)) {
        const chunks = effect.value;
        const builder = new RangeSetBuilder<Decoration>();
        const doc = transaction.state.doc;

        // Sort chunks by start line
        const sortedChunks = [...chunks].sort((a, b) => a.range.start - b.range.start);

        for (const chunk of sortedChunks) {
          if (chunk.kind === "unchanged" && !chunk.focused) continue;

          const decoration = createChunkDecoration(chunk.kind, chunk.focused ?? false);

          for (let line = chunk.range.start; line < chunk.range.end; line++) {
            if (line >= doc.lines) break;
            const lineInfo = doc.line(line + 1); // 1-indexed
            builder.add(lineInfo.from, lineInfo.from, decoration);
          }
        }

        return builder.finish();
      }
    }

    // Map existing decorations through document changes
    return decorations.map(transaction.changes);
  },
  provide: (field) => EditorView.decorations.from(field),
});

/**
 * Extension to enable chunk decorations
 */
export function chunkDecorations() {
  return [chunkDecorationsField];
}

/**
 * Helper to dispatch chunk decoration updates
 */
export function updateChunkDecorations(view: EditorView, chunks: ChunkDecoration[]) {
  view.dispatch({
    effects: setChunkDecorations.of(chunks),
  });
}
