/**
 * CodeMirror extension exports
 */

export {
  scrollSync,
  scrollToLine,
  getFirstVisibleLine,
  getLastVisibleLine,
  getVisibleLineRange,
  type ScrollSyncOptions,
  type ScrollInfo,
} from "./sync-scroll.js";

export {
  chunkDecorations,
  chunkDecorationsField,
  setChunkDecorations,
  updateChunkDecorations,
  type ChunkDecoration,
} from "./chunk-decorations.js";

export {
  spacerWidgets,
  spacersField,
  setSpacers,
  updateSpacers,
  type SpacerConfig,
} from "./spacer-widgets.js";

export {
  conflictGutter,
  setConflictMarkers,
  updateConflictMarkers,
  type ConflictMarker,
} from "./conflict-gutter.js";
