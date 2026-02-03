# Triceratops Implementation Plan

**Version:** 1.0.0
**Date:** 2026-02-02
**Status:** Implementation Complete

---

## Executive Summary

Triceratops is a Kaleidoscope-quality 3-way merge tool for VSCode built with React + CodeMirror 6. The implementation was completed across 5 phases over ~109 discrete tasks.

**Deliverables:**
- `packages/merge-engine/` - Pure TypeScript diff3 algorithm + state management
- `packages/merge-ui/` - React components with Storybook
- `packages/vscode-extension/` - VSCode integration

---

## Architecture

### Package Structure

```
packages/
├── merge-engine/      # Pure TypeScript, zero runtime deps
│   ├── src/
│   │   ├── diff/           # Diff algorithms (LCS, diff3, char-diff)
│   │   ├── alignment/      # Visual↔logical line mapping
│   │   ├── conflict/       # Conflict state machine
│   │   ├── result/         # Result document with undo/redo
│   │   └── engine.ts       # MergeEngine facade
│   └── package.json
│
├── merge-ui/          # React + CodeMirror 6
│   ├── src/
│   │   ├── components/     # EditorPanel, MergeView, Toolbar, etc.
│   │   ├── cm-extensions/  # CodeMirror 6 plugins
│   │   └── hooks/          # React hooks (useMergeViewModel)
│   ├── stories/            # Storybook stories
│   └── package.json
│
└── vscode-extension/  # VSCode integration shell
    ├── src/
    │   ├── extension.ts         # Activation entry point
    │   ├── commands.ts          # Command registrations
    │   ├── conflict-detector.ts # Watches for conflict markers
    │   ├── merge-editor-provider.ts # Custom editor
    │   ├── uri-handler.ts       # Git mergetool integration
    │   ├── git/                 # Git utilities
    │   └── webview/             # WebView HTML generation
    └── package.json
```

### Key Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| **Panel Layout** | 3-panel default (Ours \| Result \| Theirs) | More focused on editing; base shown on demand |
| **Diff Library** | diff-match-patch | Battle-tested LCS core |
| **State Management** | React Context + useReducer | Matches view-model pattern |
| **Syntax Highlighting** | Lezer (CodeMirror 6) | Native CM6 integration |
| **Spacer Widgets** | CM6 BlockWidget | Native CM6, no virtual scrolling needed |

---

## Implemented Features

### Phase 0: Project Setup ✅

- pnpm workspaces monorepo
- TypeScript project references
- Vitest for testing
- CI/CD workflow

### Phase 1: Merge Engine ✅

**Diff Module:**
- Line-level diffing (LCS via diff-match-patch)
- 3-way merge algorithm (diff3)
- Character-level sub-diffs for inline highlighting
- Chunk classification: unchanged, ours-only, theirs-only, both-same, conflict

**Alignment Module:**
- Visual↔logical line mapping
- Spacer line calculation
- Support for documents with different line counts

**Conflict Module:**
- State machine per conflict
- Resolution states: unresolved, resolved-ours, resolved-theirs, resolved-both-*, resolved-manual
- Conflict resolver for applying resolutions

**Result Document:**
- Manages merged result text
- Unified undo/redo stack
- Tracks dirty state

### Phase 2: Basic UI ✅

**Components:**
- `EditorPanel` - CodeMirror 6 wrapper with scroll sync
- `MergeView` - 3-panel layout (Ours | Result | Theirs)
- `Toolbar` - Conflict count, navigation, undo/redo
- `ConflictControls` - Accept ours/theirs/both buttons

**Features:**
- Panel show/hide toggles
- Result panel is editable
- Synchronized scrolling

### Phase 3: Integration ✅

**View Model:**
- `useMergeViewModel` hook connecting UI to engine
- Exposes chunks, conflicts, resolution actions
- Handles navigation between conflicts

**CodeMirror Extensions:**
- `chunk-decorations.ts` - Background colors for diff regions
- `spacer-widgets.ts` - Alignment gap widgets
- `sync-scroll.ts` - Cross-panel scroll synchronization

### Phase 4: Polish ✅

**Visual Enhancements:**
- `ConnectorOverlay` - SVG Bézier curves between panels
- `MiniMap` - Canvas-based document overview
- `conflict-gutter.ts` - Gutter markers for conflicts

**Colors:**
- Green (#22c55e) - Ours only
- Blue (#3b82f6) - Theirs only
- Teal (#14b8a6) - Both same
- Amber (#f59e0b) - Conflict

### Phase 5: VSCode Extension ✅

**Integration Strategies (all 4 implemented):**

1. **SCM Context Menu**
   - "Resolve in Triceratops" in Source Control view
   - Opens conflicted files from git status

2. **Conflict Marker Detection**
   - Watches for `<<<<<<<` markers in opened files
   - Shows notification with option to open editor
   - Sets context key for menu visibility

3. **Custom Editor Provider**
   - Registers for `.triceratops-merge` files
   - Full CustomTextEditorProvider implementation

4. **Git Mergetool CLI**
   - URI handler for `vscode://tangent.triceratops/merge`
   - Command to configure git mergetool

**Git Integration:**
- Reads conflict inputs from git index stages (:1:, :2:, :3:)
- Auto-stages resolved files (configurable)
- Detects merge state (MERGE_HEAD, REBASE_HEAD, etc.)

**Configuration Options:**
- `triceratops.showConflictNotification` - Show popup on conflict files
- `triceratops.autoStageOnSave` - Stage after save
- `triceratops.contextLines` - Lines around conflicts
- `triceratops.showMinimap` - Toggle minimap
- `triceratops.showConnectors` - Toggle connector lines

**Keybindings:**
- Alt+Down/Up - Navigate conflicts
- Alt+1 - Accept ours
- Alt+2 - Accept theirs
- Alt+3 - Accept both

---

## Dependencies

### merge-engine
- diff-match-patch (LCS algorithm)

### merge-ui
- React 19
- CodeMirror 6 (@codemirror/state, @codemirror/view, etc.)
- Storybook 10.2.1
- Vite 7.3.0

### vscode-extension
- @types/vscode
- esbuild (bundling)

---

## Testing

### Unit Tests (99 passing)
- Diff algorithms (LCS, diff3, char-diff)
- Alignment map calculations
- Conflict state machine
- Result document undo/redo
- Engine integration tests

### Storybook Stories
- EditorPanel variations
- MergeView with fixtures (trivial, multi-conflict, no-conflicts, large file)
- Toolbar states
- ConflictControls
- Full Merge Editor (with connectors + minimap)

---

## Build & Run

```bash
# Install dependencies
pnpm install

# Build all packages
pnpm run build

# Run tests
pnpm test

# Run Storybook
pnpm --filter @triceratops/merge-ui storybook

# Package VSCode extension
pnpm --filter triceratops run package
```

---

## Future Enhancements

- Folder-level merge support
- Image diff support
- Improved keyboard navigation
- Theme extraction from VSCode (full color matching)
- Performance optimization for 100K+ line files
- Collapse unchanged regions
