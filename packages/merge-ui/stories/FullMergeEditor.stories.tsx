/**
 * Full Merge Editor Story - Complete 3-way merge with connectors, minimap, and conflict controls
 */

import type { Meta, StoryObj } from "@storybook/react";
import React, { useState, useRef, useEffect, useCallback } from "react";
import { MergeView, MergeViewRef } from "../src/components/MergeView";
import { ConnectorOverlay, ConnectorChunk } from "../src/components/ConnectorOverlay";
import { MiniMap, MiniMapChunk } from "../src/components/MiniMap";
import { Toolbar } from "../src/components/Toolbar";
import { ConflictControls } from "../src/components/ConflictControls";
import type { ChunkKind, ConflictStatus } from "@triceratops/merge-engine";

// Sample conflict data with clear visual differences
const conflictFixture = {
  base: `// Configuration file
const config = {
  name: "my-app",
  version: "1.0.0",

  // Server settings
  server: {
    port: 3000,
    host: "localhost",
  },

  // Database settings
  database: {
    host: "localhost",
    port: 5432,
    name: "mydb",
  },

  // Feature flags
  features: {
    darkMode: false,
    notifications: true,
  },

  // Logging
  logging: {
    level: "info",
    format: "json",
  },
};

export default config;`,

  ours: `// Configuration file
const config = {
  name: "my-app",
  version: "1.1.0",  // Updated version

  // Server settings
  server: {
    port: 8080,      // Changed port
    host: "localhost",
    timeout: 30000,  // Added timeout
  },

  // Database settings
  database: {
    host: "localhost",
    port: 5432,
    name: "mydb",
  },

  // Feature flags
  features: {
    darkMode: true,  // Enabled dark mode
    notifications: true,
    analytics: true, // Added analytics
  },

  // Logging
  logging: {
    level: "debug",  // Changed to debug
    format: "json",
  },
};

export default config;`,

  theirs: `// Configuration file
const config = {
  name: "my-app",
  version: "1.0.1",  // Patch version

  // Server settings
  server: {
    port: 3000,
    host: "0.0.0.0", // Changed host for Docker
  },

  // Database settings
  database: {
    host: "db.example.com", // Changed to remote
    port: 5432,
    name: "mydb_prod",      // Changed name
    pool: 10,               // Added pool
  },

  // Feature flags
  features: {
    darkMode: false,
    notifications: false,   // Disabled notifications
    betaFeatures: true,     // Added beta features
  },

  // Logging
  logging: {
    level: "warn",   // Changed to warn
    format: "json",
    file: "/var/log/app.log", // Added file logging
  },
};

export default config;`,
};

// Mock chunk data for visualization
const mockChunks: Array<{
  id: string;
  kind: ChunkKind;
  oursStart: number;
  oursEnd: number;
  theirsStart: number;
  theirsEnd: number;
  resultStart: number;
  resultEnd: number;
}> = [
  { id: "1", kind: "unchanged", oursStart: 0, oursEnd: 3, theirsStart: 0, theirsEnd: 3, resultStart: 0, resultEnd: 3 },
  { id: "2", kind: "conflict", oursStart: 3, oursEnd: 4, theirsStart: 3, theirsEnd: 4, resultStart: 3, resultEnd: 4 },
  { id: "3", kind: "unchanged", oursStart: 4, oursEnd: 6, theirsStart: 4, theirsEnd: 6, resultStart: 4, resultEnd: 6 },
  { id: "4", kind: "ours-only", oursStart: 6, oursEnd: 10, theirsStart: 6, theirsEnd: 8, resultStart: 6, resultEnd: 10 },
  { id: "5", kind: "unchanged", oursStart: 10, oursEnd: 12, theirsStart: 8, theirsEnd: 10, resultStart: 10, resultEnd: 12 },
  { id: "6", kind: "theirs-only", oursStart: 12, oursEnd: 15, theirsStart: 10, theirsEnd: 16, resultStart: 12, resultEnd: 18 },
  { id: "7", kind: "unchanged", oursStart: 15, oursEnd: 18, theirsStart: 16, theirsEnd: 19, resultStart: 18, resultEnd: 21 },
  { id: "8", kind: "conflict", oursStart: 18, oursEnd: 22, theirsStart: 19, theirsEnd: 23, resultStart: 21, resultEnd: 25 },
  { id: "9", kind: "unchanged", oursStart: 22, oursEnd: 26, theirsStart: 23, theirsEnd: 27, resultStart: 25, resultEnd: 29 },
  { id: "10", kind: "both-same", oursStart: 26, oursEnd: 28, theirsStart: 27, theirsEnd: 29, resultStart: 29, resultEnd: 31 },
  { id: "11", kind: "unchanged", oursStart: 28, oursEnd: 32, theirsStart: 29, theirsEnd: 33, resultStart: 31, resultEnd: 35 },
];

const LINE_HEIGHT = 20; // Approximate line height in pixels

interface FullMergeEditorProps {
  showBase?: boolean;
  showConnectors?: boolean;
  showMinimap?: boolean;
}

function FullMergeEditor({
  showBase = false,
  showConnectors = true,
  showMinimap = true
}: FullMergeEditorProps) {
  const [result, setResult] = useState(conflictFixture.ours);
  const [focusedChunkId, setFocusedChunkId] = useState<string | null>("2");
  const [chunkStatuses, setChunkStatuses] = useState<Record<string, ConflictStatus>>({});
  const [visibleStart, setVisibleStart] = useState(0);
  const [visibleEnd, setVisibleEnd] = useState(25);
  const mergeViewRef = useRef<MergeViewRef>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Calculate connector chunks for left (ours) to center (result) connection
  const leftConnectorChunks: ConnectorChunk[] = mockChunks
    .filter(c => c.kind !== "unchanged")
    .map(chunk => ({
      id: `left-${chunk.id}`,
      kind: chunk.kind,
      leftTop: chunk.oursStart * LINE_HEIGHT,
      leftBottom: chunk.oursEnd * LINE_HEIGHT,
      rightTop: chunk.resultStart * LINE_HEIGHT,
      rightBottom: chunk.resultEnd * LINE_HEIGHT,
      focused: chunk.id === focusedChunkId,
    }));

  // Calculate connector chunks for center (result) to right (theirs) connection
  const rightConnectorChunks: ConnectorChunk[] = mockChunks
    .filter(c => c.kind !== "unchanged")
    .map(chunk => ({
      id: `right-${chunk.id}`,
      kind: chunk.kind,
      leftTop: chunk.resultStart * LINE_HEIGHT,
      leftBottom: chunk.resultEnd * LINE_HEIGHT,
      rightTop: chunk.theirsStart * LINE_HEIGHT,
      rightBottom: chunk.theirsEnd * LINE_HEIGHT,
      focused: chunk.id === focusedChunkId,
    }));

  // Calculate minimap chunks
  const minimapChunks: MiniMapChunk[] = mockChunks.map(chunk => ({
    id: chunk.id,
    kind: chunk.kind,
    startLine: chunk.resultStart,
    endLine: chunk.resultEnd,
    isUnresolved: chunk.kind === "conflict" && (!chunkStatuses[chunk.id] || chunkStatuses[chunk.id] === "unresolved"),
  }));

  const conflicts = mockChunks.filter(c => c.kind === "conflict");
  const resolvedCount = conflicts.filter(c => chunkStatuses[c.id] && chunkStatuses[c.id] !== "unresolved").length;

  const handleResolve = (chunkId: string, status: ConflictStatus) => {
    setChunkStatuses(prev => ({ ...prev, [chunkId]: status }));
    // Move to next unresolved conflict if resolved
    if (status !== "unresolved") {
      const currentIndex = conflicts.findIndex(c => c.id === chunkId);
      const nextUnresolved = conflicts.find((c, i) =>
        i > currentIndex && (!chunkStatuses[c.id] || chunkStatuses[c.id] === "unresolved")
      );
      if (nextUnresolved) {
        setFocusedChunkId(nextUnresolved.id);
      }
    }
  };

  const handleNavigate = (line: number) => {
    mergeViewRef.current?.scrollToLine(line);
    setVisibleStart(Math.max(0, line - 5));
    setVisibleEnd(line + 20);
  };

  const navigateToChunk = (direction: "prev" | "next") => {
    const currentIndex = conflicts.findIndex(c => c.id === focusedChunkId);
    if (direction === "next") {
      const next = conflicts[(currentIndex + 1) % conflicts.length];
      setFocusedChunkId(next.id);
    } else {
      const prev = conflicts[(currentIndex - 1 + conflicts.length) % conflicts.length];
      setFocusedChunkId(prev.id);
    }
  };

  const focusedConflict = conflicts.find(c => c.id === focusedChunkId);
  const focusedIndex = focusedConflict ? conflicts.indexOf(focusedConflict) + 1 : 0;
  const focusedStatus: ConflictStatus = focusedChunkId ? (chunkStatuses[focusedChunkId] || "unresolved") : "unresolved";

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: "#1e1e1e" }}>
      {/* Toolbar */}
      <Toolbar
        totalConflicts={conflicts.length}
        resolvedConflicts={resolvedCount}
        canUndo={false}
        canRedo={false}
        onPreviousConflict={() => navigateToChunk("prev")}
        onNextConflict={() => navigateToChunk("next")}
        onSave={resolvedCount === conflicts.length ? () => alert("Saved!") : undefined}
      />

      {/* Conflict controls for focused conflict */}
      {focusedConflict && (
        <div style={{
          padding: "8px 12px",
          background: "#2d2d2d",
          borderBottom: "1px solid #404040",
          display: "flex",
          alignItems: "center",
          gap: "12px"
        }}>
          <span style={{ color: "#f59e0b", fontWeight: 500 }}>
            Conflict {focusedIndex} of {conflicts.length}
          </span>
          <ConflictControls
            chunkId={focusedConflict.id}
            status={focusedStatus}
            onResolve={(status) => handleResolve(focusedConflict.id, status)}
            focused={true}
          />
        </div>
      )}

      {/* Main content area */}
      <div ref={containerRef} style={{ flex: 1, display: "flex", position: "relative", overflow: "hidden" }}>
        {/* Left connector overlay (between Ours and Result) */}
        {showConnectors && (
          <div style={{
            position: "absolute",
            left: "calc(33.33% - 20px)",
            top: 0,
            width: "40px",
            height: "100%",
            zIndex: 10,
            pointerEvents: "none"
          }}>
            <ConnectorOverlay
              width={40}
              height={600}
              chunks={leftConnectorChunks}
            />
          </div>
        )}

        {/* Right connector overlay (between Result and Theirs) */}
        {showConnectors && (
          <div style={{
            position: "absolute",
            left: "calc(66.66% - 20px)",
            top: 0,
            width: "40px",
            height: "100%",
            zIndex: 10,
            pointerEvents: "none"
          }}>
            <ConnectorOverlay
              width={40}
              height={600}
              chunks={rightConnectorChunks}
            />
          </div>
        )}

        {/* Merge View */}
        <div style={{ flex: 1 }}>
          <MergeView
            ref={mergeViewRef}
            base={conflictFixture.base}
            ours={conflictFixture.ours}
            theirs={conflictFixture.theirs}
            result={result}
            onResultChange={setResult}
            showBase={showBase}
          />
        </div>

        {/* Minimap */}
        {showMinimap && (
          <MiniMap
            totalLines={35}
            chunks={minimapChunks}
            visibleStart={visibleStart}
            visibleEnd={visibleEnd}
            height={600}
            width={80}
            onNavigate={handleNavigate}
          />
        )}
      </div>

      {/* Legend */}
      <div style={{
        padding: "8px 12px",
        background: "#2d2d2d",
        borderTop: "1px solid #404040",
        display: "flex",
        gap: "16px",
        fontSize: "12px",
        color: "#999"
      }}>
        <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
          <span style={{ width: 12, height: 12, background: "#22c55e", borderRadius: 2 }} />
          Ours only
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
          <span style={{ width: 12, height: 12, background: "#3b82f6", borderRadius: 2 }} />
          Theirs only
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
          <span style={{ width: 12, height: 12, background: "#14b8a6", borderRadius: 2 }} />
          Both (same change)
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
          <span style={{ width: 12, height: 12, background: "#f59e0b", borderRadius: 2 }} />
          Conflict
        </span>
      </div>
    </div>
  );
}

const meta: Meta<typeof FullMergeEditor> = {
  title: "Full Merge Editor",
  component: FullMergeEditor,
  parameters: {
    layout: "fullscreen",
  },
};

export default meta;
type Story = StoryObj<typeof FullMergeEditor>;

export const Default: Story = {
  name: "3-Panel with Connectors & Minimap",
  render: () => <FullMergeEditor />,
};

export const WithBasePanel: Story = {
  name: "4-Panel with Base Visible",
  render: () => <FullMergeEditor showBase={true} />,
};

export const WithoutConnectors: Story = {
  name: "Without Connectors",
  render: () => <FullMergeEditor showConnectors={false} />,
};

export const WithoutMinimap: Story = {
  name: "Without Minimap",
  render: () => <FullMergeEditor showMinimap={false} />,
};

export const MinimalView: Story = {
  name: "Minimal (No Connectors or Minimap)",
  render: () => <FullMergeEditor showConnectors={false} showMinimap={false} />,
};
