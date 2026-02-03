/**
 * ConnectorOverlay - SVG Bézier curve connectors between adjacent panels
 */

import React, { useMemo } from "react";
import type { ChunkKind } from "@triceratops/merge-engine";

export interface ConnectorChunk {
  /** Chunk ID */
  id: string;
  /** Chunk kind for color coding */
  kind: ChunkKind;
  /** Top position in left panel (pixels) */
  leftTop: number;
  /** Bottom position in left panel (pixels) */
  leftBottom: number;
  /** Top position in right panel (pixels) */
  rightTop: number;
  /** Bottom position in right panel (pixels) */
  rightBottom: number;
  /** Whether this chunk is focused */
  focused?: boolean;
}

export interface ConnectorOverlayProps {
  /** Width of the connector area */
  width: number;
  /** Height of the connector area */
  height: number;
  /** Chunks to render connectors for */
  chunks: ConnectorChunk[];
  /** CSS class name */
  className?: string;
}

/**
 * Colors for each chunk kind
 */
const chunkColors: Record<ChunkKind, string> = {
  unchanged: "#888888",
  "ours-only": "#22c55e",
  "theirs-only": "#3b82f6",
  "both-same": "#14b8a6",
  conflict: "#f59e0b",
};

/**
 * Generate a Bézier curve path between two regions
 */
function generateConnectorPath(
  leftTop: number,
  leftBottom: number,
  rightTop: number,
  rightBottom: number,
  width: number,
): string {
  const cpOffset = width * 0.4; // Control point offset

  // Start from left top
  let path = `M 0 ${leftTop}`;

  // Curve to right top
  path += ` C ${cpOffset} ${leftTop}, ${width - cpOffset} ${rightTop}, ${width} ${rightTop}`;

  // Line down to right bottom
  path += ` L ${width} ${rightBottom}`;

  // Curve back to left bottom
  path += ` C ${width - cpOffset} ${rightBottom}, ${cpOffset} ${leftBottom}, 0 ${leftBottom}`;

  // Close path
  path += " Z";

  return path;
}

/**
 * ConnectorOverlay renders Bézier curve connectors between panels
 */
export function ConnectorOverlay({ width, height, chunks, className = "" }: ConnectorOverlayProps) {
  // Filter and sort chunks for rendering
  const visibleChunks = useMemo(() => {
    return chunks
      .filter((chunk) => {
        // Filter out chunks that are completely outside the viewport
        const minTop = Math.min(chunk.leftTop, chunk.rightTop);
        const maxBottom = Math.max(chunk.leftBottom, chunk.rightBottom);
        return maxBottom > 0 && minTop < height;
      })
      .sort((a, b) => {
        // Sort by top position, focused chunks on top
        if (a.focused !== b.focused) {
          return a.focused ? 1 : -1;
        }
        return Math.min(a.leftTop, a.rightTop) - Math.min(b.leftTop, b.rightTop);
      });
  }, [chunks, height]);

  return (
    <svg
      className={`connector-overlay ${className}`}
      width={width}
      height={height}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        pointerEvents: "none",
        overflow: "hidden",
      }}
    >
      {visibleChunks.map((chunk) => {
        // Skip unchanged chunks unless focused
        if (chunk.kind === "unchanged" && !chunk.focused) {
          return null;
        }

        const path = generateConnectorPath(
          chunk.leftTop,
          chunk.leftBottom,
          chunk.rightTop,
          chunk.rightBottom,
          width,
        );

        const opacity = chunk.focused ? 0.6 : 0.15;
        const color = chunkColors[chunk.kind];

        return (
          <path
            key={chunk.id}
            d={path}
            fill={color}
            fillOpacity={opacity}
            stroke={color}
            strokeWidth={chunk.focused ? 1.5 : 0.5}
            strokeOpacity={chunk.focused ? 0.8 : 0.3}
          />
        );
      })}
    </svg>
  );
}
