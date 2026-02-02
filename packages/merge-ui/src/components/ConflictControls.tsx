/**
 * ConflictControls - Inline controls for resolving a single conflict
 */

import React from "react";
import type { ConflictStatus } from "@triceratops/merge-engine";

export interface ConflictControlsProps {
  /** Chunk ID */
  chunkId: string;
  /** Current resolution status */
  status: ConflictStatus;
  /** Callback to resolve conflict */
  onResolve: (status: ConflictStatus) => void;
  /** Whether this conflict is focused */
  focused?: boolean;
  /** CSS class name */
  className?: string;
}

/**
 * Inline conflict resolution controls
 */
export function ConflictControls({
  chunkId,
  status,
  onResolve,
  focused = false,
  className = "",
}: ConflictControlsProps) {
  const isResolved = status !== "unresolved";

  return (
    <div
      className={`conflict-controls ${className}`}
      style={{
        ...containerStyle,
        ...(focused ? focusedContainerStyle : {}),
      }}
    >
      <div style={labelStyle}>
        {isResolved ? (
          <span style={{ color: "#2e7d32" }}>✓ Resolved</span>
        ) : (
          <span style={{ color: "#ed6c02" }}>⚠ Conflict</span>
        )}
      </div>
      <div style={buttonsStyle}>
        <button
          onClick={() => onResolve("resolved-ours")}
          style={{
            ...buttonStyle,
            ...(status === "resolved-ours" ? activeButtonStyle : {}),
          }}
          title="Accept ours (Alt+1)"
        >
          Accept Ours
        </button>
        <button
          onClick={() => onResolve("resolved-theirs")}
          style={{
            ...buttonStyle,
            ...(status === "resolved-theirs" ? activeButtonStyle : {}),
          }}
          title="Accept theirs (Alt+2)"
        >
          Accept Theirs
        </button>
        <button
          onClick={() => onResolve("resolved-both-ours-first")}
          style={{
            ...buttonStyle,
            ...(status === "resolved-both-ours-first" ? activeButtonStyle : {}),
          }}
          title="Accept both, ours first (Alt+3)"
        >
          Both (Ours First)
        </button>
        <button
          onClick={() => onResolve("resolved-both-theirs-first")}
          style={{
            ...buttonStyle,
            ...(status === "resolved-both-theirs-first" ? activeButtonStyle : {}),
          }}
          title="Accept both, theirs first"
        >
          Both (Theirs First)
        </button>
        {isResolved && (
          <button onClick={() => onResolve("unresolved")} style={undoButtonStyle} title="Reset this conflict">
            Reset
          </button>
        )}
      </div>
    </div>
  );
}

const containerStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "6px 12px",
  backgroundColor: "rgba(255, 200, 0, 0.1)",
  borderTop: "1px solid rgba(255, 200, 0, 0.3)",
  borderBottom: "1px solid rgba(255, 200, 0, 0.3)",
  fontSize: "12px",
};

const focusedContainerStyle: React.CSSProperties = {
  backgroundColor: "rgba(255, 200, 0, 0.2)",
  borderColor: "rgba(255, 200, 0, 0.5)",
};

const labelStyle: React.CSSProperties = {
  fontWeight: 500,
  minWidth: "80px",
};

const buttonsStyle: React.CSSProperties = {
  display: "flex",
  gap: "6px",
  flexWrap: "wrap",
};

const buttonStyle: React.CSSProperties = {
  padding: "3px 8px",
  fontSize: "11px",
  border: "1px solid #ccc",
  borderRadius: "3px",
  backgroundColor: "#fff",
  cursor: "pointer",
  transition: "background-color 0.15s",
};

const activeButtonStyle: React.CSSProperties = {
  backgroundColor: "#e3f2fd",
  borderColor: "#1976d2",
  color: "#1976d2",
};

const undoButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  backgroundColor: "#f5f5f5",
  color: "#666",
};
