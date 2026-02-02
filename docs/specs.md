# Triceratops — 3-Way Merge Tool Technical Specification

**Version:** 1.0.0
**Date:** 2026-02-02
**Status:** Implemented

> **Implementation Notes:** See [implementation-plan.md](./implementation-plan.md) for details on the completed implementation.

---

## Table of Contents

1. [Problem Statement](#1-problem-statement)
2. [Definitions](#2-definitions)
3. [Requirements](#3-requirements)
4. [Trade-Off Analysis](#4-trade-off-analysis)
5. [Architectural Approach](#5-architectural-approach)
6. [Module Specifications](#6-module-specifications)
7. [Data Flow](#7-data-flow)
8. [Performance Budget](#8-performance-budget)
9. [Development & Testing Strategy](#9-development--testing-strategy)
10. [Open Questions & Risks](#10-open-questions--risks)

---

## 1. Problem Statement

### 1.1 Context

When a version control system (e.g., Git) encounters conflicting changes to the same file from two branches, it produces a *merge conflict* that the developer must resolve manually. A 3-way merge tool assists this process by displaying three versions of the file — the common ancestor (base), the current branch's version (ours/local), and the incoming branch's version (theirs/remote) — alongside a fourth editable pane: the merge result.

### 1.2 Current Landscape

**VSCode's built-in merge editor** (shipped v1.69, June 2022) provides a 3-way layout but has received persistent criticism. The result pane is isolated from the input panes, making it difficult to see how accept/reject decisions compose into the final output. The UI lacks connecting visuals between corresponding regions across panels, and scroll synchronization does not account for line-count differences between versions.

**Kaleidoscope** (macOS-only, native app) is widely regarded as the gold standard for merge UX. Key qualities: smooth synchronized scrolling with line-alignment awareness, Bézier curve connectors between panels showing how regions correspond, inline character-level diff highlighting within changed lines, and fluid conflict resolution controls. Its limitation is that it is a standalone native application that cannot be embedded into an editor.

**No web-based tool exists** that combines Kaleidoscope-level visual polish with embeddability inside VSCode.

### 1.3 Goal

Build a **React-based 3-way merge UI** that:

1. Achieves Kaleidoscope-class visual quality and interaction design.
2. Can be developed and tested in isolation via **Storybook**.
3. Can be deployed as a **VSCode extension** (via WebView) and inherit the host editor's theme and syntax highlighting fidelity.
4. Performs well on files up to **100,000 lines** with full UI polish (connectors, minimap, animations).

### 1.4 Non-Goals (Explicit Exclusions)

- Folder-level or image-level merge (Kaleidoscope supports these; we do not).
- Implementing our own text editor from scratch. We delegate to an existing editor component.
- Supporting browsers other than VSCode's Electron-based WebView and modern Chromium (for Storybook dev). No Safari/Firefox compat required.
- Replacing Git's merge conflict resolution entirely. The tool operates on three input texts and produces one output text; integration with Git plumbing is the responsibility of the VSCode extension shell.

---

## 2. Definitions

| Term | Definition |
|---|---|
| **Base** | The common ancestor version of the file (the merge base). Read-only. |
| **Ours** (Local) | The version from the current branch. Read-only within the merge tool. |
| **Theirs** (Remote) | The version from the incoming branch. Read-only within the merge tool. |
| **Result** | The merged output. This is the only editable document. It is initialized from the base with non-conflicting changes from both sides pre-applied. |
| **Chunk** | A contiguous region of lines that differs between at least two of the three input documents (base, ours, theirs). |
| **Conflict** | A chunk where both ours and theirs have changed relative to the base, and the changes are not identical. Requires explicit resolution. |
| **Non-conflicting change** | A chunk where only one side (ours or theirs) has changed relative to the base, or both sides have made identical changes. These are auto-applied to the result. |
| **Alignment Map** | A data structure that maps logical line positions across all four documents so that corresponding lines are displayed at the same vertical offset, inserting virtual spacer lines where one document has more lines than another. |
| **Connector** | A visual element (SVG Bézier curve) drawn between panels to show how a chunk in one panel corresponds to a chunk in an adjacent panel. |

---

## 3. Requirements

### 3.1 Functional Requirements

#### FR-1: Three-Panel Layout (Default)

The tool displays three panels in a horizontal row by default: **Ours | Result | Theirs**.

> **Implementation Note:** The default was changed from 4-panel (Ours | Base | Theirs | Result) to 3-panel (Ours | Result | Theirs) to provide a more focused editing experience. The Base panel can be shown via toolbar toggle when needed for reference.

- **Ours** (left) and **Theirs** (right) panels are **read-only**.
- **Result** (center) panel is **editable**.
- The **Base** panel is hidden by default but can be shown via toolbar toggle, resulting in: Ours | Base | Result | Theirs.
- Panels can be individually collapsed or hidden via toolbar controls.
- The layout adapts to the available width. When space is constrained, panels should be proportionally resized. A minimum width per panel must be enforced (see Performance Budget).

#### FR-2: 3-Way Diff Computation

Given three input texts (base, ours, theirs), the engine must compute:

- A list of **chunks** — contiguous line ranges that differ between at least two documents.
- For each chunk, a **classification**: non-conflicting change from ours, non-conflicting change from theirs, identical change from both, or **conflict**.
- For each chunk, **character-level sub-diffs** within the changed lines (for inline highlighting of the exact characters that changed).

The diff algorithm must be **diff3-based**: it computes pairwise diffs (base↔ours and base↔theirs) and then merges the results, identifying regions that changed on only one side vs. both sides.

#### FR-3: Conflict Resolution

For each conflict, the user must be able to:

- **Accept ours**: Replace the conflict region in the result with the ours version.
- **Accept theirs**: Replace the conflict region in the result with the theirs version.
- **Accept both (ours then theirs)**: Concatenate both versions in the result.
- **Accept both (theirs then ours)**: Concatenate both versions in reverse order.
- **Manual edit**: Directly edit the result panel's text within the conflict region.

Each conflict has a resolution state: `unresolved`, `resolved-ours`, `resolved-theirs`, `resolved-both`, or `resolved-manual`. The user can change the resolution at any time.

The toolbar must display: total conflict count, resolved count, and navigation (next/previous unresolved conflict).

#### FR-4: Synchronized Scrolling

All visible panels must scroll in sync. "In sync" means: when the user scrolls any panel, the other panels scroll so that **corresponding lines** (as determined by the alignment map) remain at the same vertical position.

This is non-trivial because corresponding lines may not be at the same byte offset in different documents. For example, if ours inserted 10 lines at line 50, then line 60 in ours corresponds to line 50 in base and theirs. The alignment map must account for this.

**Scroll sync must remain smooth at 60fps.** Scroll events must not cause layout thrashing or re-render cycles that drop frames.

#### FR-5: Connector Visualization

Between each adjacent pair of panels (ours↔base, base↔theirs, theirs↔result), an SVG overlay draws **Bézier curve connectors** linking corresponding chunk boundaries.

Connector properties:
- Color encodes chunk type: green for additions, red for deletions, yellow/orange for conflicts, blue for modifications.
- Opacity: 0.15 for non-focused chunks, 0.6 for the actively focused chunk.
- Only connectors for **visible** chunks are rendered (viewport-clipped).
- Connectors update on scroll via `requestAnimationFrame` — no direct DOM mutation on scroll events.

#### FR-6: Syntax Highlighting

Text in all panels must be syntax-highlighted. The highlighter must:

> **Implementation Note:** The implementation uses **Lezer** (CodeMirror 6's native grammar system) rather than TextMate grammars. This provides excellent performance and tight integration with CM6. Full TextMate grammar support could be added via Shiki for exact VSCode parity.

- Support at minimum: JavaScript, TypeScript, Python, Rust, Go, Java, C/C++, JSON, YAML, HTML, CSS, Markdown, and SQL.
- Allow the language to be specified programmatically (the VSCode extension determines language from the file extension).
- Apply a theme that is either: a bundled dark/light default, or a theme passed in from the VSCode host (to match the user's editor theme).

#### FR-7: Minimap

A vertical minimap strip is rendered alongside the result panel showing a compressed overview of the entire file. The minimap:

- Shows colored bands for each chunk (same color scheme as connectors).
- Shows a viewport indicator (highlighted rectangle) representing the currently visible region.
- Is clickable: clicking a position on the minimap scrolls all panels to that location.
- Highlights unresolved conflicts distinctly (e.g., pulsing or brighter color).

#### FR-8: Keyboard Navigation

| Key | Action |
|---|---|
| `Alt+Down` / `Alt+Up` | Navigate to next / previous chunk |
| `Alt+Shift+Down` / `Alt+Shift+Up` | Navigate to next / previous **unresolved** conflict |
| `Alt+1` | Accept ours for current conflict |
| `Alt+2` | Accept theirs for current conflict |
| `Alt+3` | Accept both (ours first) |
| `Ctrl+Z` / `Cmd+Z` | Undo (applies to result panel edits and resolution changes) |
| `Escape` | Deselect current conflict / collapse conflict controls |

Key bindings must be configurable and must not conflict with VSCode's host keybindings when running as an extension.

#### FR-9: Collapse Unchanged Regions

Long stretches of unchanged lines (identical across all four documents) should be collapsed by default, showing only N context lines above and below each chunk (default N=3, configurable). Collapsed regions display a clickable expander showing "... N lines hidden ...".

#### FR-10: Result Initialization

On load, the result document is **not** a copy of any single input. It is initialized by the merge engine:

- Non-conflicting changes from ours are pre-applied.
- Non-conflicting changes from theirs are pre-applied.
- Conflict regions are initialized with conflict markers (or with the base version, configurable).

This means the result document starts in a partially-merged state where the user only needs to resolve actual conflicts.

### 3.2 Non-Functional Requirements

#### NFR-1: Performance

| Metric | Target |
|---|---|
| Initial render (10K lines, 3 panels + result) | < 500ms |
| Initial render (100K lines) | < 2s |
| Scroll frame time (all panels + connectors) | < 16ms (60fps) |
| Diff computation (10K lines) | < 200ms |
| Diff computation (100K lines) | < 2s (can run in Web Worker) |
| Character-level sub-diff (per chunk, ≤200 lines) | < 10ms |
| Memory (100K line file, 3-4 panels) | < 300MB |

#### NFR-2: Theme Consistency

When running inside VSCode, the tool's colors, fonts, and spacing must be visually consistent with the host editor. This means: reading VSCode CSS variables (e.g., `--vscode-editor-background`, `--vscode-editor-foreground`) and applying them to the merge UI.

#### NFR-3: Accessibility

- All interactive elements must be keyboard-reachable.
- Conflict resolution buttons must have ARIA labels.
- Color is never the **sole** indicator of chunk type — text labels or icons must accompany color coding.
- Screen reader support: chunks and conflicts must be navigable and announce their type and content.

#### NFR-4: Undo/Redo

All mutations to the result document — whether from direct editing or from conflict resolution actions — must be undoable/redoable. Undo history must treat a resolution action (e.g., "accept ours") as a single undoable unit, not as individual character insertions.

---

## 4. Trade-Off Analysis

### 4.1 Editor Component: CodeMirror 6 vs. Monaco vs. Custom

| Criterion | CodeMirror 6 | Monaco | Custom (MisMerge-style) |
|---|---|---|---|
| Bundle size | ~300KB core | ~5-10MB | Minimal |
| Viewport virtualization | Built-in, proven to millions of lines | Built-in, optimized for 100K+ | Must build from scratch |
| Extension API for decorations | Excellent — facets, state fields, view plugins | Good but opinionated; fights customization | N/A |
| 3-way merge support | `@codemirror/merge` is 2-way only; 3-way orchestration is DIY | Built-in diff (2-way), 3-way is DIY | MisMerge has 3-way but no virtualization |
| Synchronized scroll control | Full control via `scrollDOM` and viewport math | Possible but harder to intercept | Full control (you build it) |
| Mobile / accessibility | Best-in-class | Limited mobile | Must build from scratch |
| VSCode theme compat | Apply via CM6 theme extension | Native (same engine as VSCode) | Must build from scratch |

**Decision: CodeMirror 6.**

Rationale: CM6's modular architecture, small bundle, proven viewport virtualization, and deep extensibility for decorations and scroll control make it the best fit. Monaco's large size and opinionated diff view would fight our custom UI goals. A fully custom renderer (like MisMerge's approach) would require reimplementing viewport virtualization, selection handling, copy/paste, undo/redo, IME support, and accessibility — years of work already done by CM6.

The key trade-off is that CM6 has no built-in 3-way merge. We accept this and build the 3-way orchestration layer ourselves, using CM6 instances as the rendering primitives for each panel.

### 4.2 Syntax Highlighting: Shiki vs. CM6 Built-in vs. VSCode Tokenizer

| Criterion | Shiki | CM6 Lezer Grammars | VSCode Tokenizer (via extension host) |
|---|---|---|---|
| Grammar format | TextMate (same as VSCode) | Lezer (CM6-native) | TextMate |
| Visual parity with VSCode | Exact (same grammars + themes) | Close but not identical | Exact |
| Runtime | In-browser (WASM for Oniguruma) | In-browser (JS parser) | Extension host process, tokens sent via postMessage |
| Latency for large files | Must tokenize visible range; lazy-loadable | Incremental, viewport-aware | Requires round-trip IPC per tokenization request |
| Storybook compat | Works standalone | Works standalone | Requires VSCode runtime — not available |
| Theme support | VSCode themes directly | CM6 theme format (different) | VSCode themes natively |

**Decision: Dual strategy — CM6 Lezer for editing, Shiki for read-only panels.**

Rationale: The result panel must be a fully functional CM6 editor with real-time re-highlighting as the user types. CM6's Lezer parsers are incremental and viewport-aware, making them ideal for this. The three read-only panels (ours, base, theirs) never change content after initial load, so Shiki can pre-tokenize them into styled spans that CM6 renders as decorations. This gives us exact VSCode visual parity on the read-only panels (where users are comparing and where fidelity matters most) while keeping the editable panel responsive.

In Storybook, both Shiki and Lezer work without any VSCode dependency. In VSCode, we additionally read the user's active theme and pass it to Shiki for the read-only panels.

**Fallback simplification**: If the dual strategy proves too complex, fall back to **CM6 Lezer everywhere**. The visual difference is minor for most languages, and it eliminates the Shiki dependency entirely. This is a safe fallback that can be decided during implementation.

### 4.3 Connector Rendering: SVG vs. Canvas

| Criterion | SVG | Canvas |
|---|---|---|
| React integration | Native — SVG elements are DOM elements, React reconciliation works | Requires imperative drawing; must manage lifecycle manually |
| Hit testing (hover/click on connectors) | Free — browser handles it | Manual — must implement coordinate math |
| Performance (20-50 visible connectors) | Excellent — well within SVG's comfort zone | Excellent — trivially fast |
| Animation (opacity, color transitions) | CSS transitions work natively | Must implement manually |
| Accessibility | Can add ARIA labels to SVG elements | No accessibility |

**Decision: SVG.**

Rationale: For the number of connectors we'll render (only those in the visible viewport — typically 5-30 paths), SVG performance is a non-issue. The DX advantages of SVG as DOM elements (React reconciliation, CSS transitions, hit testing, accessibility) are significant. Canvas would only be justified if we needed to render thousands of paths simultaneously, which we do not.

### 4.4 Diff Algorithm: Library vs. Custom

The diff3 algorithm is well-documented in academic literature and has multiple open-source implementations. However, most JavaScript implementations are basic (e.g., `node-diff3`) and do not produce the structured chunk output we need.

**Decision: Custom diff3 implementation wrapping a proven LCS/diff core.**

We will use `diff-match-patch` (Google's library, battle-tested, compact) or `jsdiff` for the low-level line-diff computation, and build a diff3 orchestration layer on top that:

1. Computes `diff(base, ours)` and `diff(base, theirs)`.
2. Merges the two diffs into a unified chunk list with conflict detection.
3. Computes character-level sub-diffs within each chunk using word-level or character-level diffing.

This gives us full control over the output format and conflict classification without reimplementing the core LCS algorithm.

### 4.5 State Management: View Model Pattern

Given the project's requirements for undo/redo, conflict state machines, and synchronized panels, a rigorous separation of concerns is essential.

**Decision: View model pattern with a framework-agnostic engine.**

- **MergeEngine** (pure TypeScript, no React dependency): owns the diff3 computation, chunk list, conflict states, result document, undo/redo stack, and alignment map.
- **MergeViewModel** (thin React-aware adapter): subscribes to engine state and exposes it as React-friendly values. Translates UI events (scroll, click, keyboard) into engine commands.
- **React Components** (pure presentation): receive props from the view model, render CM6 editors, SVG connectors, minimap, and controls. Contain zero business logic.

This allows the engine to be unit-tested without any DOM or React, and the view model to be tested with lightweight React test utilities.

---

## 5. Architectural Approach

### 5.0 Overview

```mermaid
graph TB
    subgraph UI ["React Components (merge-ui)"]
        direction LR
        TB[Toolbar]
        subgraph Panels ["Four-Panel Layout"]
            direction LR
            P1["EditorPanel<br/><b>Ours</b><br/><i>read-only</i>"]
            C1["ConnectorOverlay<br/><i>SVG Bézier</i>"]
            P2["EditorPanel<br/><b>Base</b><br/><i>read-only</i>"]
            C2["ConnectorOverlay<br/><i>SVG Bézier</i>"]
            P3["EditorPanel<br/><b>Theirs</b><br/><i>read-only</i>"]
            C3["ConnectorOverlay<br/><i>SVG Bézier</i>"]
            P4["EditorPanel<br/><b>Result</b><br/><i>editable</i>"]
            P1 --- C1 --- P2 --- C2 --- P3 --- C3 --- P4
        end
        MM[MiniMap]
        CC[ConflictControls]
    end

    subgraph VM ["MergeViewModel"]
        Hook["useMergeViewModel()"]
        ScrollSync["Scroll Synchronization"]
        DecBuilder["Decoration Builder"]
    end

    subgraph Engine ["MergeEngine (pure TS, zero deps)"]
        D3["Diff3 Algorithm"]
        AM["Alignment Map"]
        CS["Conflict State Machine"]
        RD["Result Document"]
        US["Undo Stack"]
    end

    subgraph Editor ["CodeMirror 6"]
        CM["EditorView × 4"]
        Ext["Extensions:<br/>decorations, spacers,<br/>gutter, sync-scroll"]
    end

    subgraph Highlight ["Syntax Highlighting"]
        Shiki["Shiki<br/><i>read-only panels</i>"]
        Lezer["CM6 Lezer<br/><i>result panel</i>"]
    end

    UI --> VM
    VM --> Engine
    UI --> Editor
    Editor --> Highlight

    style UI fill:#e3f2fd,stroke:#1565c0
    style VM fill:#fff3e0,stroke:#e65100
    style Engine fill:#e8f5e9,stroke:#2e7d32
    style Editor fill:#f3e5f5,stroke:#6a1b9a
    style Highlight fill:#fce4ec,stroke:#880e4f
```

### 5.1 Package Structure

```
packages/
├── merge-engine/              # Zero dependencies on UI frameworks
│   ├── src/
│   │   ├── diff/
│   │   │   ├── lcs.ts             # Line-level longest common subsequence
│   │   │   ├── diff3.ts           # 3-way diff: (base, ours, theirs) → Chunk[]
│   │   │   ├── char-diff.ts       # Character-level diff within a chunk
│   │   │   └── types.ts           # Chunk, Change, ConflictKind, etc.
│   │   ├── alignment/
│   │   │   ├── alignment-map.ts   # Builds logical → visual line mapping
│   │   │   └── types.ts           # AlignmentEntry, SpacerLine, etc.
│   │   ├── conflict/
│   │   │   ├── conflict-state.ts  # State machine per conflict
│   │   │   ├── resolver.ts        # Applies resolutions to result doc
│   │   │   └── types.ts           # Resolution, ConflictStatus, etc.
│   │   ├── result/
│   │   │   ├── result-doc.ts      # Manages the result document text
│   │   │   └── undo-stack.ts      # Undo/redo for resolutions + edits
│   │   ├── engine.ts              # Façade: MergeEngine class
│   │   └── index.ts               # Public API
│   └── __tests__/                 # Pure unit tests, no DOM
│
├── merge-ui/                  # React components + Storybook
│   ├── src/
│   │   ├── view-model/
│   │   │   └── use-merge-view-model.ts  # React hook wrapping MergeEngine
│   │   ├── components/
│   │   │   ├── MergeView.tsx            # Root component, layout orchestrator
│   │   │   ├── EditorPanel.tsx          # Wraps a single CM6 instance
│   │   │   ├── ConnectorOverlay.tsx     # SVG connectors between panels
│   │   │   ├── ConflictGutter.tsx       # Gutter indicators per conflict
│   │   │   ├── ConflictControls.tsx     # Accept/reject buttons per chunk
│   │   │   ├── MiniMap.tsx              # Vertical overview strip
│   │   │   ├── Toolbar.tsx              # Top bar: conflict count, nav, settings
│   │   │   └── CollapseExpander.tsx     # "N lines hidden" widget
│   │   ├── cm-extensions/
│   │   │   ├── sync-scroll.ts           # CM6 ViewPlugin for scroll sync
│   │   │   ├── chunk-decorations.ts     # CM6 decorations for diff highlighting
│   │   │   ├── spacer-widgets.ts        # CM6 widgets for alignment spacers
│   │   │   └── conflict-gutter.ts       # CM6 gutter extension
│   │   ├── highlight/
│   │   │   ├── shiki-adapter.ts         # Shiki tokenization → CM6 decorations
│   │   │   └── theme-bridge.ts          # VSCode theme → Shiki/CM6 theme
│   │   └── index.ts
│   ├── stories/                   # Storybook stories
│   │   ├── MergeView.stories.tsx
│   │   ├── ConnectorOverlay.stories.tsx
│   │   ├── ConflictControls.stories.tsx
│   │   └── fixtures/              # Test data: base/ours/theirs file triples
│   └── .storybook/
│
└── vscode-extension/          # VSCode extension shell
    ├── src/
    │   ├── extension.ts               # Activation, command registration
    │   ├── merge-editor-provider.ts   # CustomTextEditorProvider (Strategy 3)
    │   ├── conflict-detector.ts       # Detects conflict markers on file open (Strategy 2)
    │   ├── scm-integration.ts         # SCM context menu commands (Strategy 1)
    │   ├── uri-handler.ts             # vscode:// URI handler for git mergetool (Strategy 4)
    │   ├── git-integration.ts         # Reads BASE/LOCAL/REMOTE from Git index stages
    │   └── theme-extractor.ts         # Reads active VSCode theme → JSON
    └── webview/                       # Build target: bundles merge-ui
```

### 5.2 Dependency Graph

```mermaid
graph TD
    subgraph "Deployment Targets"
        EXT["vscode-extension"]
        SB["Storybook"]
    end

    subgraph "UI Layer"
        MUI["merge-ui<br/><i>React components</i>"]
    end

    subgraph "Dependencies"
        ME["merge-engine<br/><i>zero runtime deps</i>"]
        CM["codemirror<br/><i>editor component</i>"]
        SH["shiki<br/><i>highlighting, optional</i>"]
    end

    EXT -- "bundles into WebView" --> MUI
    SB -- "imports directly" --> MUI
    MUI --> ME
    MUI --> CM
    MUI -.-> SH

    style ME fill:#e8f5e9,stroke:#2e7d32
    style MUI fill:#e3f2fd,stroke:#1565c0
    style EXT fill:#fff3e0,stroke:#e65100
    style SB fill:#fff3e0,stroke:#e65100
    style SH stroke-dasharray: 5 5
```

The `merge-engine` package has **zero runtime dependencies** — it uses only built-in JavaScript. This makes it trivially testable and safe to run in a Web Worker.

### 5.3 Communication Model (VSCode Extension ↔ WebView)

```mermaid
sequenceDiagram
    box rgb(255,243,224) Extension Host
        participant EH as Extension Host
    end
    box rgb(227,242,253) WebView
        participant WV as WebView (merge-ui)
    end

    EH->>WV: { type: 'init', base, ours, theirs, language, theme }

    Note over WV: Renders MergeView<br/>Handles user input<br/>Runs merge engine

    WV->>EH: { type: 'save', result: string }
    WV->>EH: { type: 'resolved', allResolved: boolean }
    WV->>EH: { type: 'dirty', isDirty: boolean }
```

Messages are JSON-serializable. The merge engine runs entirely inside the WebView — no round-trips for diff computation or conflict resolution.

### 5.4 VSCode Integration — How Git Conflicts Reach Our Extension

There is **no public VSCode API** for replacing the built-in 3-way merge editor. The merge editor is hardcoded in VSCode core and invoked internally by the built-in Git extension. Extensions cannot register a "merge editor provider" the way they can register a `CustomTextEditorProvider` for file types.

This means we must intercept merge conflicts through other mechanisms. We support four complementary integration strategies — combined, they cover every merge workflow a developer uses.

```mermaid
flowchart LR
    subgraph Triggers ["How conflicts reach our extension"]
        A["SCM View<br/><i>click conflicted file</i>"]
        B["File Open<br/><i>detect conflict markers</i>"]
        C["Command Palette<br/><i>Reopen Editor With…</i>"]
        D["Terminal<br/><i>git mergetool</i>"]
    end

    subgraph Extension ["Our Extension"]
        E["Resolve Git Stages<br/><i>git show :1: :2: :3:</i>"]
        F["Open WebView<br/><i>MergeEditorProvider</i>"]
    end

    A --> E
    B --> E
    C --> E
    D --> F

    E --> F

    style A fill:#e3f2fd,stroke:#1565c0
    style B fill:#fff3e0,stroke:#e65100
    style C fill:#f3e5f5,stroke:#6a1b9a
    style D fill:#e8f5e9,stroke:#2e7d32
```

#### Strategy 1: SCM Context Menu (Primary — Recommended Default)

When Git is in a merge/rebase/cherry-pick state, conflicted files appear in the Source Control view under "Merge Changes." Our extension adds a context menu item and an editor title button to open any conflicted file in our merge tool.

**package.json contributions:**

```jsonc
{
  "contributes": {
    "commands": [
      {
        "command": "triceratops.openInMergeEditor",
        "title": "Resolve in Triceratops",
        "icon": "$(git-merge)"
      },
      {
        "command": "triceratops.openAllConflicts",
        "title": "Resolve All Conflicts in Triceratops"
      }
    ],
    "menus": {
      // Context menu on conflicted files in SCM view
      "scm/resourceState/context": [
        {
          "command": "triceratops.openInMergeEditor",
          "group": "inline",
          "when": "scmProvider == git && scmResourceGroup == merge"
        },
        {
          "command": "triceratops.openInMergeEditor",
          "group": "1_merge",
          "when": "scmProvider == git && scmResourceGroup == merge"
        }
      ],
      // Button in editor title bar when viewing a conflicted file
      "editor/title": [
        {
          "command": "triceratops.openInMergeEditor",
          "group": "navigation",
          "when": "triceratops.activeFileHasConflicts"
        }
      ],
      // Command palette — always available
      "commandPalette": [
        {
          "command": "triceratops.openInMergeEditor",
          "when": "gitHasRepository"
        },
        {
          "command": "triceratops.openAllConflicts",
          "when": "gitHasRepository"
        }
      ]
    }
  }
}
```

**Activation flow:**

```mermaid
sequenceDiagram
    participant User
    participant SCM as SCM View (Git)
    participant Ext as Our Extension
    participant Git as Git CLI
    participant WV as WebView (merge-ui)

    User->>SCM: Right-clicks conflicted file → "Resolve in Triceratops"
    SCM->>Ext: Execute triceratops.openInMergeEditor(resourceUri)

    Ext->>Git: git show :1:{path}
    Git-->>Ext: base content (or empty if new file)

    Ext->>Git: git show :2:{path}
    Git-->>Ext: ours (local/current) content

    Ext->>Git: git show :3:{path}
    Git-->>Ext: theirs (remote/incoming) content

    Ext->>Git: git diff --name-only --diff-filter=U
    Note over Ext: Detect language from file extension

    Ext->>WV: createWebviewPanel() with merge-ui bundle
    Ext->>WV: postMessage({ type: 'init', base, ours, theirs, language, theme })

    Note over WV: User resolves conflicts...

    WV->>Ext: postMessage({ type: 'save', result })
    Ext->>Ext: Write result to disk (overwrite MERGED file)
    Ext->>Git: git add {path}
    Ext->>SCM: File moves from "Merge Changes" to "Staged Changes"
```

**Reading Git index stages — implementation detail:**

```typescript
// git-integration.ts
async function getConflictInputs(
  gitPath: string,
  repoRoot: string,
  filePath: string
): Promise<{ base: string; ours: string; theirs: string }> {
  // Stage 1 = common ancestor (base)
  // Stage 2 = ours (HEAD / current branch)
  // Stage 3 = theirs (MERGE_HEAD / incoming branch)
  //
  // Any stage may be missing (e.g., file added on one side only).
  // git show exits non-zero if stage doesn't exist.

  const rel = path.relative(repoRoot, filePath);

  const [base, ours, theirs] = await Promise.all([
    execGit(gitPath, repoRoot, ['show', `:1:${rel}`]).catch(() => ''),
    execGit(gitPath, repoRoot, ['show', `:2:${rel}`]).catch(() => ''),
    execGit(gitPath, repoRoot, ['show', `:3:${rel}`]).catch(() => ''),
  ]);

  return { base, ours, theirs };
}
```

#### Strategy 2: Conflict Marker Detection (Auto-Offer on File Open)

When a user opens a file containing Git conflict markers (`<<<<<<<`), the extension detects this and offers to open it in our merge tool. This catches files opened from the Explorer, from `code path/to/file.ts`, or from other extensions.

**Implementation:**

```typescript
// conflict-detector.ts
const CONFLICT_MARKER = /^<{7}\s/m;

vscode.workspace.onDidOpenTextDocument((doc) => {
  if (CONFLICT_MARKER.test(doc.getText())) {
    // Set context key so editor title button appears
    vscode.commands.executeCommand(
      'setContext', 'triceratops.activeFileHasConflicts', true
    );

    // Optionally show notification (configurable, off by default)
    if (config.get('showConflictNotification')) {
      const action = await vscode.window.showInformationMessage(
        'This file has merge conflicts. Resolve with Triceratops?',
        'Open Triceratops', 'Dismiss'
      );
      if (action === 'Open Triceratops') {
        vscode.commands.executeCommand('triceratops.openInMergeEditor', doc.uri);
      }
    }
  }
});
```

**Edge case:** The file may have conflict markers but Git may not be in a merge state (e.g., the user manually inserted `<<<<<<<`). The extension must verify Git state before attempting to read index stages:

```typescript
async function isGitMergeState(repoRoot: string): Promise<boolean> {
  // Check for MERGE_HEAD, REBASE_HEAD, or CHERRY_PICK_HEAD
  const checks = ['MERGE_HEAD', 'REBASE_HEAD', 'CHERRY_PICK_HEAD'];
  for (const file of checks) {
    if (await fileExists(path.join(repoRoot, '.git', file))) return true;
  }
  return false;
}
```

If Git is not in a merge state but the file has conflict markers, we fall back to parsing the conflict markers directly from the file content — extracting the "ours" and "theirs" blocks and using the file itself as the base. This is a degraded experience but still useful.

#### Strategy 3: Custom Editor Registration (Reopen With…)

Registers a `CustomTextEditorProvider` that appears in VSCode's "Reopen Editor With…" dropdown. This is the most discoverable path for users who already know about the palette command.

**package.json contributions:**

```jsonc
{
  "contributes": {
    "customEditors": [
      {
        "viewType": "triceratops.mergeEditor",
        "displayName": "Triceratops 3-Way Merge",
        "selector": [
          { "filenamePattern": "*" }
        ],
        "priority": "option"
      }
    ]
  }
}
```

Using `"priority": "option"` means this editor never opens automatically — it only appears in "Reopen Editor With…". The user must explicitly choose it. This avoids hijacking normal file editing.

The `CustomTextEditorProvider` implementation delegates to the same WebView setup as Strategy 1. The key difference is the lifecycle: VSCode manages the WebView panel (it lives in an editor tab rather than a standalone panel) and the document model is a `TextDocument` that VSCode tracks for dirty state and save.

**Trade-off**: `CustomTextEditorProvider` ties us to the `TextDocument` model for the result, which means we write changes back through `WorkspaceEdit` rather than direct file I/O. This is actually better for integration — it makes Ctrl+S, dirty indicators, and hot-exit work automatically.

#### Strategy 4: Git Mergetool CLI Integration (Terminal Workflow)

For developers who run `git mergetool` from the terminal, we provide a CLI hook that signals the running VSCode instance to open our merge tool.

**Git configuration:**

```ini
[merge]
    tool = triceratops
[mergetool "triceratops"]
    cmd = code --open-url "vscode://triceratops.mergeExtension/merge?base=$BASE&local=$LOCAL&remote=$REMOTE&merged=$MERGED"
    trustExitCode = false
```

**Extension-side URI handler:**

```typescript
// uri-handler.ts
vscode.window.registerUriHandler({
  handleUri(uri: vscode.Uri) {
    if (uri.path === '/merge') {
      const params = new URLSearchParams(uri.query);
      const base = params.get('base')!;
      const local = params.get('local')!;
      const remote = params.get('remote')!;
      const merged = params.get('merged')!;

      // Read files from disk (git mergetool provides temp file paths)
      openMergeEditor({
        base: await fs.readFile(base, 'utf8'),
        ours: await fs.readFile(local, 'utf8'),
        theirs: await fs.readFile(remote, 'utf8'),
        mergedPath: merged,  // Where to write the result
        language: detectLanguage(merged),
      });
    }
  }
});
```

**Limitation:** `trustExitCode` cannot be set to `true` reliably because the `code --open-url` command returns immediately — it doesn't wait for the user to finish resolving. The user must manually run the next `git mergetool` invocation or use `git add` after saving. This is the same limitation Kaleidoscope faces with its VSCode extension.

**Extension-provided setup command:**

```typescript
// Registers a command: "Triceratops: Configure as Git Mergetool"
vscode.commands.registerCommand('triceratops.configureGitMergetool', async () => {
  const terminal = vscode.window.createTerminal('Triceratops Setup');
  terminal.sendText('git config merge.tool triceratops');
  terminal.sendText(
    'git config mergetool.triceratops.cmd \'code --open-url ' +
    '"vscode://triceratops.mergeExtension/merge?base=$BASE&local=$LOCAL&remote=$REMOTE&merged=$MERGED"\''
  );
  terminal.sendText('git config mergetool.triceratops.trustExitCode false');
  vscode.window.showInformationMessage('Git mergetool configured to use Triceratops.');
});
```

#### Strategy Comparison

| Strategy | Trigger | Requires Git merge state? | User effort | Discoverability |
|---|---|---|---|---|
| 1. SCM Context Menu | Right-click in Source Control | Yes | One click | High — visible in SCM |
| 2. Conflict Detection | Open any file with markers | No (fallback mode) | Zero (notification) or one click (title button) | High — automatic |
| 3. Reopen With… | Command palette | No | Two steps (palette → select editor) | Medium — must know the command |
| 4. Git Mergetool CLI | `git mergetool` in terminal | Yes | CLI setup once | Low — terminal users only |

#### Recommended Default Configuration

The extension contributes a setting to control default behavior:

```jsonc
{
  "contributes": {
    "configuration": {
      "title": "Triceratops 3-Way Merge",
      "properties": {
        "triceratops.autoOpen": {
          "type": "string",
          "default": "notification",
          "enum": ["always", "notification", "never"],
          "description": "When a conflicted file is opened: 'always' opens the merge tool automatically, 'notification' shows a prompt, 'never' requires manual invocation."
        },
        "triceratops.autoStageOnSave": {
          "type": "boolean",
          "default": true,
          "description": "Automatically `git add` the file when all conflicts are resolved and the result is saved."
        },
        "triceratops.defaultResolutionForNonConflicts": {
          "type": "string",
          "default": "auto",
          "enum": ["auto", "manual"],
          "description": "Whether to auto-apply non-conflicting changes to the result. 'auto' pre-applies them; 'manual' requires explicit acceptance."
        }
      }
    }
  }
}
```

#### Complete Activation Events

```jsonc
{
  "activationEvents": [
    "onCommand:triceratops.openInMergeEditor",
    "onCommand:triceratops.openAllConflicts",
    "onCommand:triceratops.configureGitMergetool",
    "onCustomEditor:triceratops.mergeEditor",
    "onUri"
  ]
}
```

The extension activates lazily — it does nothing until one of these triggers fires. For Strategy 2 (conflict marker detection), the extension also registers a lightweight `onDidOpenTextDocument` listener that checks for conflict markers with a regex test before doing any Git operations.

---

## 6. Module Specifications

### 6.1 Merge Engine — Diff3

#### Input

```typescript
interface Diff3Input {
  base: string;
  ours: string;
  theirs: string;
}
```

#### Output

```typescript
interface Diff3Result {
  chunks: Chunk[];
  resultText: string;  // Pre-merged result with non-conflicts applied
}

interface Chunk {
  id: string;                          // Stable unique ID
  kind: 'unchanged' | 'ours-only' | 'theirs-only' | 'both-same' | 'conflict';
  baseRange: LineRange;                // Lines in base document
  oursRange: LineRange;                // Lines in ours document
  theirsRange: LineRange;              // Lines in theirs document
  resultRange: LineRange;              // Lines in result document (initial)
  charDiffs?: CharDiff[];             // Character-level diffs within chunk
}

interface LineRange {
  startLine: number;  // 0-indexed, inclusive
  endLine: number;    // 0-indexed, exclusive
}

interface CharDiff {
  side: 'ours' | 'theirs';
  lineOffset: number;                  // Relative to chunk start
  ranges: Array<{
    from: number;                      // Character offset within line
    to: number;
    type: 'insert' | 'delete' | 'replace';
  }>;
}
```

#### Algorithm (Pseudocode)

```
function diff3(base, ours, theirs):
  diffA = lineDiff(base, ours)      // Array of {type, baseLines, otherLines}
  diffB = lineDiff(base, theirs)    // Array of {type, baseLines, otherLines}

  // Walk both diffs in parallel, aligned by base line position
  chunks = []
  while either diff has remaining entries:
    if both diffs agree on an unchanged region:
      emit unchanged chunk
    else if only diffA has a change at this base position:
      emit ours-only chunk (auto-apply to result)
    else if only diffB has a change at this base position:
      emit theirs-only chunk (auto-apply to result)
    else if both have changes:
      if changes are textually identical:
        emit both-same chunk (auto-apply either)
      else:
        emit conflict chunk (leave for user resolution)

  return { chunks, resultText }
```

#### Algorithm (Visual)

```mermaid
flowchart TD
    Start([Start: base, ours, theirs]) --> Diff
    Diff["Compute pairwise diffs<br/>diffA = lineDiff(base, ours)<br/>diffB = lineDiff(base, theirs)"]
    Diff --> Walk["Walk both diffs in parallel<br/>aligned by base line position"]
    Walk --> HasMore{More entries<br/>in either diff?}
    HasMore -- No --> Done([Return chunks + resultText])
    HasMore -- Yes --> CheckBoth{Both diffs<br/>unchanged here?}

    CheckBoth -- Yes --> Unchanged["Emit <b>unchanged</b> chunk"]
    Unchanged --> Walk

    CheckBoth -- No --> OnlyA{Only diffA<br/>has a change?}
    OnlyA -- Yes --> OursOnly["Emit <b>ours-only</b> chunk<br/>(auto-apply to result)"]
    OursOnly --> Walk

    OnlyA -- No --> OnlyB{Only diffB<br/>has a change?}
    OnlyB -- Yes --> TheirsOnly["Emit <b>theirs-only</b> chunk<br/>(auto-apply to result)"]
    TheirsOnly --> Walk

    OnlyB -- No --> BothChange["Both sides changed<br/>at this base position"]
    BothChange --> Identical{Changes are<br/>textually identical?}
    Identical -- Yes --> BothSame["Emit <b>both-same</b> chunk<br/>(auto-apply either)"]
    BothSame --> Walk
    Identical -- No --> Conflict["Emit <b>conflict</b> chunk<br/>(leave for user resolution)"]
    Conflict --> Walk

    style Unchanged fill:#e8f5e9,stroke:#2e7d32
    style OursOnly fill:#e3f2fd,stroke:#1565c0
    style TheirsOnly fill:#e3f2fd,stroke:#1565c0
    style BothSame fill:#e8f5e9,stroke:#2e7d32
    style Conflict fill:#ffebee,stroke:#c62828
```

**Character-level sub-diffing** is computed lazily — only when a chunk becomes visible in the viewport. This avoids upfront cost for files with many chunks.

### 6.2 Merge Engine — Alignment Map

The alignment map is the critical data structure for synchronized scrolling and connector rendering. It maps each **visual row** (the row number as displayed, accounting for spacers) to the corresponding logical line in each of the four documents.

#### Data Structure

```typescript
interface AlignmentEntry {
  visualRow: number;
  base: number | null;      // null = spacer (no corresponding line)
  ours: number | null;
  theirs: number | null;
  result: number | null;
  chunkId: string | null;   // Which chunk this row belongs to, if any
}
```

The alignment map is an array of `AlignmentEntry` sorted by `visualRow`. It is rebuilt whenever the chunk list changes (e.g., after a conflict resolution that changes the result's line count).

#### Construction

For each chunk, determine the maximum line count across all four documents. Pad shorter documents with `null` entries (spacers). For unchanged regions, all four documents advance in lockstep.

Example: if a chunk has 3 lines in base, 5 lines in ours, 3 lines in theirs, and 5 lines in result, then the visual display allocates 5 rows for that chunk — base and theirs get 2 spacer rows each.

### 6.3 Merge Engine — Conflict State Machine

```mermaid
stateDiagram-v2
    [*] --> unresolved

    unresolved --> resolved_ours: Accept Ours
    unresolved --> resolved_theirs: Accept Theirs
    unresolved --> resolved_both: Accept Both
    unresolved --> resolved_manual: Direct edit in result

    resolved_ours --> resolved_theirs: Re-resolve
    resolved_ours --> resolved_both: Re-resolve
    resolved_ours --> resolved_manual: Direct edit
    resolved_ours --> unresolved: Undo

    resolved_theirs --> resolved_ours: Re-resolve
    resolved_theirs --> resolved_both: Re-resolve
    resolved_theirs --> resolved_manual: Direct edit
    resolved_theirs --> unresolved: Undo

    resolved_both --> resolved_ours: Re-resolve
    resolved_both --> resolved_theirs: Re-resolve
    resolved_both --> resolved_manual: Direct edit
    resolved_both --> unresolved: Undo

    resolved_manual --> resolved_ours: Re-resolve
    resolved_manual --> resolved_theirs: Re-resolve
    resolved_manual --> resolved_both: Re-resolve
    resolved_manual --> unresolved: Undo

    note right of unresolved: Initial state for all conflicts
    note right of resolved_manual: Entered when user directly<br/>edits the result within<br/>this chunk's line range
```

Each transition is pushed onto the undo stack as a single undoable operation. Any state can transition to any other state (the user can re-resolve at any time).

### 6.4 Merge UI — EditorPanel

Each `EditorPanel` wraps a single CodeMirror 6 `EditorView`. The component:

- Creates the CM6 view on mount, destroys on unmount.
- Accepts `doc` (string), `readonly` (boolean), `language` (string), `theme` (Extension), `decorations` (chunk highlights, char-level diffs), and `spacerWidgets` (alignment spacers).
- Exposes a ref with: `scrollToLine(line)`, `getVisibleRange()`, and `getLineTop(line)` for scroll sync and connector positioning.

#### CM6 Extensions Per Panel

| Extension | Read-Only Panels | Result Panel |
|---|---|---|
| `basicSetup` (line numbers, fold, bracket matching) | ✓ | ✓ |
| `EditorView.editable.of(false)` | ✓ | ✗ |
| `EditorState.readOnly.of(true)` | ✓ | ✗ |
| Language support (Lezer or Shiki decorations) | ✓ | ✓ (Lezer only) |
| `chunk-decorations` (background colors for chunks) | ✓ | ✓ |
| `spacer-widgets` (alignment spacer lines) | ✓ | ✓ |
| `conflict-gutter` (gutter markers for conflicts) | ✗ | ✓ |
| `sync-scroll` (ViewPlugin) | ✓ | ✓ |

### 6.5 Merge UI — ConnectorOverlay

An absolutely-positioned SVG element spanning the gap between each pair of adjacent panels.

**Connector path computation:**

```typescript
function computeConnectorPath(
  leftChunkTop: number,      // px, relative to overlay
  leftChunkBottom: number,
  rightChunkTop: number,
  rightChunkBottom: number,
  gutterWidth: number        // px width of the gap between panels
): string {
  const cpOffset = gutterWidth * 0.4;  // Control point horizontal offset
  return [
    `M 0 ${leftChunkTop}`,
    `C ${cpOffset} ${leftChunkTop}, ${gutterWidth - cpOffset} ${rightChunkTop}, ${gutterWidth} ${rightChunkTop}`,
    `L ${gutterWidth} ${rightChunkBottom}`,
    `C ${gutterWidth - cpOffset} ${rightChunkBottom}, ${cpOffset} ${leftChunkBottom}, 0 ${leftChunkBottom}`,
    'Z'
  ].join(' ');
}
```

The overlay re-renders when:
- Any panel scrolls (via `requestAnimationFrame` debounce).
- A conflict resolution changes the alignment map.
- The window resizes.

### 6.6 Merge UI — Scroll Synchronization

This is the most performance-critical piece of UI logic. The implementation is a CM6 `ViewPlugin` that:

1. Listens to scroll events on its own panel's `scrollDOM`.
2. On scroll, determines which **visual row** is at the top of the viewport.
3. Computes the corresponding scroll positions for all other panels using the alignment map.
4. Sets `scrollTop` on the other panels' `scrollDOM` elements — **without triggering their scroll handlers** (use a `scrolling` lock flag).

```typescript
// Pseudocode for scroll sync
function onScroll(sourcePanel: PanelId, scrollTop: number): void {
  if (this.isScrollLocked) return;
  this.isScrollLocked = true;

  const visualRow = sourcePanel.visualRowAtPixelOffset(scrollTop);
  
  for (const panel of otherPanels) {
    const targetScrollTop = panel.pixelOffsetForVisualRow(visualRow);
    panel.scrollDOM.scrollTop = targetScrollTop;
  }

  requestAnimationFrame(() => {
    this.isScrollLocked = false;
  });
}
```

The `pixelOffsetForVisualRow` computation must account for spacer widgets having a different height than text lines (spacers are typically shorter — just a thin colored bar or empty space).

### 6.7 Merge UI — MiniMap

The minimap is a `<canvas>` element (not SVG — the minimap renders hundreds of tiny rectangles representing all lines, which is more efficient with Canvas than SVG).

Rendering strategy:
- Pre-render the full minimap to an offscreen canvas when chunks change.
- On scroll, just update the viewport indicator position (cheap composite operation).
- On resize, re-render.

Each line is represented as a 1-2px tall rectangle. Color: gray for unchanged, green for ours-only, blue for theirs-only, red/orange for unresolved conflicts, muted for resolved conflicts.

---

## 7. Data Flow

### 7.1 Initialization

```mermaid
sequenceDiagram
    participant Git as Git State
    participant EH as Extension Host
    participant WV as WebView
    participant ME as MergeEngine
    participant VM as MergeViewModel
    participant UI as React Components

    EH->>Git: Read BASE, LOCAL, REMOTE, MERGED paths
    Git-->>EH: File contents + language detection

    EH->>WV: postMessage({ type: 'init', base, ours, theirs, language, theme })

    WV->>ME: new MergeEngine(base, ours, theirs)
    Note over ME: Sync if <10K lines<br/>Web Worker if larger

    activate ME
    ME->>ME: Diff3 → chunks[]
    ME->>ME: Build alignment map
    ME->>ME: Compute initial result text<br/>(non-conflicts pre-applied)
    ME->>ME: Initialize conflict states<br/>(all 'unresolved')
    deactivate ME

    ME-->>VM: Engine state snapshot

    activate VM
    VM->>VM: Create CM6 EditorStates (×4 panels)
    VM->>VM: Build decorations from chunks
    VM->>VM: Build spacer widgets from alignment map
    VM->>VM: Compute connector paths from chunk positions
    deactivate VM

    VM-->>UI: Props (editors, decorations, connectors, toolbar state)
    UI->>UI: Render MergeView<br/>(panels, connectors, minimap, toolbar)
```

### 7.2 Conflict Resolution

```mermaid
sequenceDiagram
    participant User
    participant UI as React (ConflictControls)
    participant VM as MergeViewModel
    participant ME as MergeEngine
    participant CM as CM6 Result Panel

    User->>UI: Clicks "Accept Ours" on conflict #3

    UI->>VM: resolveConflict('chunk-3', 'ours')
    VM->>ME: engine.resolveConflict('chunk-3', 'ours')

    activate ME
    ME->>ME: Update conflict state:<br/>unresolved → resolved-ours
    ME->>ME: Replace conflict region in result<br/>with ours text
    ME->>ME: Push onto undo stack:<br/>{type: 'resolve', chunkId, prev, next}
    ME->>ME: Rebuild alignment map<br/>(result line count may have changed)
    deactivate ME

    ME-->>VM: State change event

    activate VM
    VM->>CM: Dispatch document transaction<br/>(replace text in conflict range)
    VM->>VM: Recompute decorations + spacer widgets
    VM->>VM: Recompute connector paths
    VM->>VM: Update minimap data
    VM->>VM: Update toolbar counts
    deactivate VM

    VM-->>UI: Updated props
    UI->>UI: Re-render affected components
```

### 7.3 Scroll

```mermaid
sequenceDiagram
    participant User
    participant Ours as CM6 Ours Panel
    participant SS as sync-scroll Plugin
    participant AM as Alignment Map
    participant Base as CM6 Base Panel
    participant Theirs as CM6 Theirs Panel
    participant Result as CM6 Result Panel
    participant SVG as ConnectorOverlay

    User->>Ours: Scrolls (scrollTop changes)
    Ours->>SS: scroll event fires

    SS->>SS: Check isScrollLocked → false
    SS->>SS: Set isScrollLocked = true

    SS->>AM: visualRowAtPixelOffset(scrollTop)
    AM-->>SS: visual row 142

    SS->>AM: pixelOffsetForVisualRow(142, base)
    AM-->>SS: baseScrollTop
    SS->>Base: scrollDOM.scrollTop = baseScrollTop

    SS->>AM: pixelOffsetForVisualRow(142, theirs)
    AM-->>SS: theirsScrollTop
    SS->>Theirs: scrollDOM.scrollTop = theirsScrollTop

    SS->>AM: pixelOffsetForVisualRow(142, result)
    AM-->>SS: resultScrollTop
    SS->>Result: scrollDOM.scrollTop = resultScrollTop

    Note over SS: requestAnimationFrame

    SS->>SS: isScrollLocked = false
    SS->>SVG: Notify: viewport changed
    SVG->>SVG: Read visible chunk positions
    SVG->>SVG: Recompute Bézier paths<br/>(only for visible chunks)
    SVG->>SVG: React reconciles SVG DOM<br/>(fast — small tree)
```

---

## 8. Performance Budget

### 8.1 Rendering

CodeMirror 6 **already virtualizes** — it only renders DOM nodes for lines within the viewport (plus a small overscan buffer). This means a 100K-line file renders the same number of DOM nodes as a 100-line file. The performance-critical path is not the number of lines, but the number of **visible decorations** and **spacer widgets**.

Budget per panel:
- Visible lines: ~50 (at typical line height in a 900px panel)
- Visible chunk decorations: ~10-20 (typically)
- Visible spacer widgets: ~5-10
- Total DOM nodes per panel: ~200-400

For 4 panels: ~800-1600 DOM nodes. This is very comfortable for browser rendering.

### 8.2 Connector SVG

Visible connectors at any time: typically 5-30 SVG `<path>` elements per gutter. With 3 gutters: 15-90 paths total. SVG reconciliation for this scale takes <1ms.

### 8.3 Diff Computation

For 100K+ line files, diff computation should run in a **Web Worker** to avoid blocking the main thread. The engine API supports this:

```typescript
// Main thread
const worker = new Worker('merge-engine-worker.js');
worker.postMessage({ base, ours, theirs });
worker.onmessage = (e) => {
  const { chunks, resultText, alignmentMap } = e.data;
  // Initialize UI with computed results
};
```

For files under 10K lines, the computation is fast enough to run synchronously on the main thread (~50-200ms).

### 8.4 Spacer Widget Cost

Spacer widgets are the primary source of overhead beyond a plain CM6 editor. Each spacer is a CM6 `WidgetType` that inserts a block-level DOM element. The cost is:

- Construction: O(1) per widget — trivial.
- Layout: browser must account for variable line heights — CM6 handles this via its height map.
- Concern: if a file has thousands of chunks (e.g., a heavily modified file), the total spacer count could be large. Mitigation: collapse unchanged regions aggressively, which eliminates spacers for those regions.

---

## 9. Development & Testing Strategy

```mermaid
gantt
    title Development Phases
    dateFormat YYYY-MM-DD
    axisFormat %b %d

    section Phase 1: Engine
        diff3 algorithm + tests           :p1a, 2026-02-03, 5d
        Alignment map + tests             :p1b, after p1a, 3d
        Conflict resolver + undo stack    :p1c, after p1b, 2d

    section Phase 2: Basic UI
        EditorPanel + Storybook           :p2a, after p1c, 4d
        MergeView 4-panel layout          :p2b, after p2a, 3d
        Basic scroll sync (lockstep)      :p2c, after p2b, 3d

    section Phase 3: Integration
        Alignment-aware scroll sync       :p3a, after p2c, 4d
        Chunk decorations + char diffs    :p3b, after p3a, 3d
        Conflict controls + collapse      :p3c, after p3b, 3d

    section Phase 4: Polish
        SVG connectors (Bézier)           :p4a, after p3c, 3d
        Minimap                           :p4b, after p4a, 2d
        Keyboard nav + Shiki + a11y      :p4c, after p4b, 5d

    section Phase 5: VSCode Extension
        Extension shell + Git integration :p5a, after p4c, 5d
        Theme bridge + E2E testing        :p5b, after p5a, 5d
```

### 9.1 Phase 1: Engine (Week 1-2)

Build and thoroughly test `merge-engine` with zero UI dependencies.

Deliverables:
- `diff3()` function with comprehensive test suite (use known test vectors from Git's test suite).
- `AlignmentMap` builder with tests for edge cases (empty files, single-line files, entirely different files, entirely identical files).
- `ConflictResolver` with state machine tests.
- `UndoStack` with tests for resolution undo/redo.

Test approach: Pure unit tests with Jest/Vitest. No DOM, no React.

### 9.2 Phase 2: Basic UI (Week 3-4)

Stand up the React component library with Storybook.

Deliverables:
- `EditorPanel` component wrapping CM6, with Storybook stories showing: empty editor, read-only with content, editable, with decorations.
- `MergeView` with 4 panels side by side, using mock data (hardcoded chunks).
- Basic synchronized scrolling (without alignment — all panels scroll in lockstep).
- Storybook stories with fixture files (base/ours/theirs triples for: simple conflict, multi-conflict, large file, no conflicts, entirely new file).

### 9.3 Phase 3: Integration (Week 5-6)

Wire the engine to the UI.

Deliverables:
- Alignment-aware scroll sync (spacer widgets, alignment map driving scroll).
- Chunk decorations (background highlighting for changed regions).
- Character-level inline diff highlighting.
- Collapse/expand for unchanged regions.
- Conflict resolution controls (accept ours/theirs/both + undo).

### 9.4 Phase 4: Polish (Week 7-8)

Deliverables:
- SVG connector overlay with Bézier curves.
- Minimap.
- Keyboard navigation.
- Shiki-based syntax highlighting for read-only panels (or Lezer-only fallback).
- Theme bridge (VSCode CSS variables → component themes).
- Accessibility audit and remediation.

### 9.5 Phase 5: VSCode Extension Shell (Week 9-10)

Deliverables:
- Extension activation and command registration.
- **Strategy 1**: SCM context menu integration — "Resolve in Triceratops" on conflicted files, `git show :N:` to extract base/ours/theirs from index stages.
- **Strategy 2**: Conflict marker detection — `onDidOpenTextDocument` listener, editor title bar button, optional notification prompt.
- **Strategy 3**: `CustomTextEditorProvider` registration for "Reopen Editor With…" — `priority: "option"` so it never auto-opens.
- **Strategy 4**: URI handler for `git mergetool` CLI integration, plus "Configure as Git Mergetool" setup command.
- Git integration: detect merge/rebase/cherry-pick state, extract stage contents, auto-`git add` on save when all conflicts resolved.
- Theme extraction: read active VSCode theme, serialize, send to WebView.
- Save integration: write result back via `WorkspaceEdit` (Strategy 3) or direct file I/O (Strategies 1, 2, 4).
- End-to-end testing with real Git merge conflicts across all four strategies.

### 9.6 Storybook Test Fixtures

The following fixtures should be maintained in `merge-ui/stories/fixtures/`:

| Fixture | Description | Purpose |
|---|---|---|
| `trivial-conflict` | 10-line file, 1 conflict | Basic smoke test |
| `multi-conflict` | 100-line file, 5 conflicts of varying types | Conflict navigation, mixed resolutions |
| `no-conflicts` | 200-line file, changes on both sides but no conflicts | Verify auto-merge and clean display |
| `large-file` | 50K-line file, 20 conflicts | Performance testing |
| `entirely-different` | Base, ours, and theirs share no lines | Stress test for alignment and diff |
| `binary-like` | Long lines (>10K chars), unusual characters | Edge case for character diffing |
| `empty-sides` | One or more inputs are empty | Edge case handling |
| `identical` | All three inputs identical | No-op case |
| `whitespace-only` | Changes are only whitespace | Verify whitespace-aware diffing |

---

## 10. Open Questions & Risks

### 10.1 Open Questions

**OQ-1: Spacer widget visual design.** Should spacers be invisible (just empty vertical space), faintly colored bars, or have a pattern (e.g., subtle diagonal lines)? Kaleidoscope uses subtle colored bands. This is a design decision that doesn't affect the architecture but impacts perceived quality. **Recommend**: faintly colored bands matching the chunk type.

**OQ-2: Result panel initialization for conflicts.** When the result is first shown, what appears in conflict regions? Options: (a) base text with conflict markers, (b) empty lines, (c) base text without markers. **Recommend**: base text without markers — it's the most useful starting point for manual editing and avoids the visual noise of conflict markers.

**OQ-3: Character-level diff granularity.** Should char diffs operate at the character level or the word level? Word-level diffs are more readable (avoids highlighting individual characters within words when a whole word was replaced). **Recommend**: word-level by default, with character-level as a toggle.

**OQ-4: Web Worker threshold.** At what file size should we offload diff computation to a Web Worker? Starting with a synchronous computation and measuring is the pragmatic approach. **Tentative threshold**: 20K lines.

**OQ-5: Horizontal scroll sync.** Should horizontal scrolling also be synchronized across panels? Kaleidoscope does this. It's simpler than vertical sync (no alignment issues), but may be disorienting if panels have different indentation. **Recommend**: yes, sync horizontal scroll, but make it toggleable.

**OQ-6: WebView panel vs. editor tab.** Strategy 1 (SCM context menu) can open our merge UI in either a standalone `WebviewPanel` (floating panel) or via the `CustomTextEditorProvider` (editor tab). The editor tab integrates better with VSCode's tab model (dirty indicators, Ctrl+S, tab reordering) but requires the `TextDocument` model. The standalone panel gives us full control but feels less native. **Recommend**: use `CustomTextEditorProvider` as the single WebView host for all strategies, so the merge tool always appears as an editor tab with native dirty/save behavior.

**OQ-7: Auto-stage behavior.** When all conflicts are resolved and the user saves, should the extension automatically `git add` the file? This is convenient but opaque — some users want to review the full diff before staging. **Recommend**: auto-stage by default with a setting to disable (`triceratops.autoStageOnSave`).

**OQ-8: Fallback for missing Git stages.** In some edge cases (e.g., file added by both sides, or a rebase with complex history), one or more Git index stages may be missing. How should the merge tool handle this? **Recommend**: treat missing stages as empty strings, clearly label which side is "new file", and allow the tool to function as a 2-way diff when only two sides exist.

### 10.2 Risks

**R-1: CM6 spacer widget performance at scale.** If a heavily modified file produces thousands of spacer widgets, CM6's height map recalculation may become expensive. **Mitigation**: aggressive collapsing of unchanged regions limits total widget count. If still problematic, implement a "virtual spacer" approach where spacers are only materialized within the viewport.

**R-2: Scroll sync jitter.** Setting `scrollTop` programmatically on multiple panels can cause visual jitter if the browser paints between updates. **Mitigation**: batch all `scrollTop` assignments in a single `requestAnimationFrame` callback, before any connector recomputation. Test on low-end hardware.

**R-3: Shiki WASM loading in VSCode WebView.** Shiki relies on Oniguruma compiled to WASM. Loading WASM in a VSCode WebView requires the WASM file to be served as a WebView resource, which has CSP (Content Security Policy) implications. **Mitigation**: if WASM loading proves problematic, fall back to CM6 Lezer-only highlighting (the fallback strategy from section 4.2).

**R-4: VSCode WebView memory limits.** VSCode WebViews share the Electron renderer process. Four CM6 instances plus a large alignment map for a 100K-line file may approach memory limits. **Mitigation**: profile memory usage early in Phase 3. If needed, implement panel virtualization (only fully instantiate the visible panels; collapsed panels release their CM6 view).

**R-5: Undo/redo coherence.** The result panel has its own CM6 undo history (for text edits) plus the engine's undo stack (for conflict resolutions). These must be interleaved correctly so that `Ctrl+Z` always undoes the most recent action regardless of type. **Mitigation**: intercept CM6's undo command and delegate to the engine's unified undo stack, which wraps CM6 transactions.

**R-6: Git extension API stability.** Our extension depends on the built-in Git extension's context keys (e.g., `scmProvider == git`, `scmResourceGroup == merge`) and activation behavior. These are not part of a formal extension API and could change in VSCode updates. **Mitigation**: pin minimum VSCode version, test against VSCode Insiders, and use the Git extension's public API (`vscode.extensions.getExtension('vscode.git')?.exports`) where possible instead of relying on context keys.

**R-7: Conflict marker parsing fragility.** Strategy 2 (auto-detect on file open) relies on regex matching of `<<<<<<<` markers. False positives can occur in files that legitimately contain these character sequences (e.g., documentation about Git conflicts). **Mitigation**: require all three markers (`<<<<<<<`, `=======`, `>>>>>>>`) in the correct order, and verify Git merge state before offering the merge tool. If Git is not in a merge state, don't auto-offer — require explicit invocation.

**R-8: Race condition between file save and `git add`.** If auto-stage is enabled (OQ-7), writing the result file and running `git add` are two operations. If the user or another tool modifies the file between write and stage, we could stage unexpected content. **Mitigation**: perform write and `git add` in immediate succession (no `await` gap between them), and verify file content hash before staging.

---
