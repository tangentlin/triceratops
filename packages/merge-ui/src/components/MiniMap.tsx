/**
 * MiniMap - Canvas-based document overview with chunk visualization
 */

import React, { useRef, useEffect, useCallback } from "react";
import type { ChunkKind } from "@triceratops/merge-engine";

export interface MiniMapChunk {
  /** Chunk ID */
  id: string;
  /** Chunk kind for color coding */
  kind: ChunkKind;
  /** Start line (0-indexed) */
  startLine: number;
  /** End line (exclusive, 0-indexed) */
  endLine: number;
  /** Whether this conflict is unresolved */
  isUnresolved?: boolean;
}

export interface MiniMapProps {
  /** Total number of lines in the document */
  totalLines: number;
  /** Chunks to display */
  chunks: MiniMapChunk[];
  /** Currently visible first line */
  visibleStart: number;
  /** Currently visible last line */
  visibleEnd: number;
  /** Height of the minimap */
  height: number;
  /** Width of the minimap */
  width?: number;
  /** Callback when user clicks to navigate */
  onNavigate?: (line: number) => void;
  /** CSS class name */
  className?: string;
}

/**
 * Colors for each chunk kind
 */
const chunkColors: Record<ChunkKind, string> = {
  unchanged: "transparent",
  "ours-only": "#22c55e",
  "theirs-only": "#3b82f6",
  "both-same": "#14b8a6",
  conflict: "#f59e0b",
};

/**
 * MiniMap component
 */
export function MiniMap({
  totalLines,
  chunks,
  visibleStart,
  visibleEnd,
  height,
  width = 60,
  onNavigate,
  className = "",
}: MiniMapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);

  // Calculate line height in minimap
  const lineHeight = Math.max(1, height / Math.max(totalLines, 1));

  // Draw the minimap
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Draw background
    ctx.fillStyle = "#f5f5f5";
    ctx.fillRect(0, 0, width, height);

    // Draw chunks
    for (const chunk of chunks) {
      if (chunk.kind === "unchanged") continue;

      const y = chunk.startLine * lineHeight;
      const chunkHeight = Math.max(2, (chunk.endLine - chunk.startLine) * lineHeight);

      ctx.fillStyle = chunkColors[chunk.kind];
      ctx.globalAlpha = 0.6;
      ctx.fillRect(0, y, width, chunkHeight);

      // Highlight unresolved conflicts
      if (chunk.isUnresolved && chunk.kind === "conflict") {
        ctx.fillStyle = "#dc2626";
        ctx.globalAlpha = 0.8;
        ctx.fillRect(0, y, 4, chunkHeight);
      }
    }

    // Reset alpha
    ctx.globalAlpha = 1;

    // Draw viewport indicator
    const viewportY = visibleStart * lineHeight;
    const viewportHeight = Math.max(10, (visibleEnd - visibleStart) * lineHeight);

    ctx.strokeStyle = "#1976d2";
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, viewportY + 0.5, width - 1, viewportHeight - 1);

    ctx.fillStyle = "rgba(25, 118, 210, 0.1)";
    ctx.fillRect(0, viewportY, width, viewportHeight);
  }, [chunks, visibleStart, visibleEnd, height, width, lineHeight, totalLines]);

  // Redraw on changes
  useEffect(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
    animationRef.current = requestAnimationFrame(draw);
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [draw]);

  // Handle click to navigate
  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLCanvasElement>) => {
      if (!onNavigate) return;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const y = event.clientY - rect.top;
      const line = Math.floor(y / lineHeight);

      onNavigate(Math.max(0, Math.min(totalLines - 1, line)));
    },
    [onNavigate, lineHeight, totalLines],
  );

  return (
    <div
      className={`minimap ${className}`}
      style={{
        width,
        height,
        position: "relative",
        cursor: onNavigate ? "pointer" : "default",
        borderLeft: "1px solid #ddd",
      }}
    >
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        onClick={handleClick}
        style={{
          display: "block",
          width: "100%",
          height: "100%",
        }}
      />
    </div>
  );
}
