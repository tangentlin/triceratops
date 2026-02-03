/**
 * Spacer widgets extension for CodeMirror 6
 * Inserts virtual spacer lines for visual alignment across panels
 */

import { EditorView, Decoration, DecorationSet, WidgetType } from "@codemirror/view";
import { StateField, StateEffect, RangeSetBuilder } from "@codemirror/state";

/**
 * Configuration for a spacer
 */
export interface SpacerConfig {
  /** Line number to insert spacer before (0-indexed) */
  beforeLine: number;
  /** Number of spacer lines */
  count: number;
  /** Height per spacer line in pixels */
  lineHeight?: number;
}

/**
 * Effect to set spacers
 */
export const setSpacers = StateEffect.define<SpacerConfig[]>();

/**
 * Widget class for spacer lines
 */
class SpacerWidget extends WidgetType {
  constructor(
    readonly count: number,
    readonly lineHeight: number,
  ) {
    super();
  }

  eq(other: SpacerWidget): boolean {
    return this.count === other.count && this.lineHeight === other.lineHeight;
  }

  toDOM(): HTMLElement {
    const wrapper = document.createElement("div");
    wrapper.className = "cm-spacer-widget";
    wrapper.style.cssText = `
      height: ${this.count * this.lineHeight}px;
      background: repeating-linear-gradient(
        0deg,
        rgba(128, 128, 128, 0.08),
        rgba(128, 128, 128, 0.08) ${this.lineHeight - 1}px,
        rgba(128, 128, 128, 0.15) ${this.lineHeight - 1}px,
        rgba(128, 128, 128, 0.15) ${this.lineHeight}px
      );
      position: relative;
    `;

    // Add line indicators
    for (let i = 0; i < this.count; i++) {
      const line = document.createElement("div");
      line.style.cssText = `
        position: absolute;
        left: 0;
        right: 0;
        top: ${i * this.lineHeight}px;
        height: ${this.lineHeight}px;
        border-bottom: 1px dashed rgba(128, 128, 128, 0.2);
        box-sizing: border-box;
      `;
      wrapper.appendChild(line);
    }

    return wrapper;
  }

  get estimatedHeight(): number {
    return this.count * this.lineHeight;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

/**
 * State field for spacer decorations
 */
export const spacersField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decorations, transaction) {
    // Check for set effect
    for (const effect of transaction.effects) {
      if (effect.is(setSpacers)) {
        const spacers = effect.value;
        const builder = new RangeSetBuilder<Decoration>();
        const doc = transaction.state.doc;

        // Sort spacers by position
        const sortedSpacers = [...spacers].sort((a, b) => a.beforeLine - b.beforeLine);

        for (const spacer of sortedSpacers) {
          const lineHeight = spacer.lineHeight ?? 19; // Default CM6 line height
          const widget = new SpacerWidget(spacer.count, lineHeight);

          // Insert at the beginning of the target line
          let pos: number;
          if (spacer.beforeLine >= doc.lines) {
            // Insert at end of document
            pos = doc.length;
          } else {
            pos = doc.line(spacer.beforeLine + 1).from;
          }

          builder.add(
            pos,
            pos,
            Decoration.widget({
              widget,
              block: true,
              side: -1, // Before the line
            }),
          );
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
 * Extension to enable spacer widgets
 */
export function spacerWidgets() {
  return [spacersField];
}

/**
 * Helper to dispatch spacer updates
 */
export function updateSpacers(view: EditorView, spacers: SpacerConfig[]) {
  view.dispatch({
    effects: setSpacers.of(spacers),
  });
}
