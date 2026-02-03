/**
 * Toolbar - Merge view toolbar with conflict navigation and actions
 */

import React from "react";

export interface ToolbarProps {
  /** Total number of conflicts */
  totalConflicts: number;
  /** Number of resolved conflicts */
  resolvedConflicts: number;
  /** Whether undo is available */
  canUndo: boolean;
  /** Whether redo is available */
  canRedo: boolean;
  /** Callback for previous conflict navigation */
  onPreviousConflict?: () => void;
  /** Callback for next conflict navigation */
  onNextConflict?: () => void;
  /** Callback for undo */
  onUndo?: () => void;
  /** Callback for redo */
  onRedo?: () => void;
  /** Callback for save/apply */
  onSave?: () => void;
  /** Whether to show panel visibility toggles */
  showPanelToggles?: boolean;
  /** Panel visibility state */
  panelVisibility?: {
    ours: boolean;
    base: boolean;
    theirs: boolean;
  };
  /** Callback when panel visibility changes */
  onPanelVisibilityChange?: (panel: "ours" | "base" | "theirs", visible: boolean) => void;
  /** CSS class name */
  className?: string;
}

/**
 * Toolbar component for merge view controls
 */
export function Toolbar({
  totalConflicts,
  resolvedConflicts,
  canUndo,
  canRedo,
  onPreviousConflict,
  onNextConflict,
  onUndo,
  onRedo,
  onSave,
  showPanelToggles = false,
  panelVisibility,
  onPanelVisibilityChange,
  className = "",
}: ToolbarProps) {
  const unresolvedConflicts = totalConflicts - resolvedConflicts;
  const allResolved = unresolvedConflicts === 0;

  return (
    <div className={`merge-toolbar ${className}`} style={toolbarStyle}>
      {/* Conflict status */}
      <div style={sectionStyle}>
        <span style={statusStyle}>
          {totalConflicts === 0 ? (
            <span style={{ color: "#2e7d32" }}>No conflicts</span>
          ) : allResolved ? (
            <span style={{ color: "#2e7d32" }}>All conflicts resolved</span>
          ) : (
            <>
              <span style={{ color: "#ed6c02" }}>{unresolvedConflicts}</span>
              <span style={{ color: "#666" }}> / {totalConflicts} conflicts remaining</span>
            </>
          )}
        </span>
      </div>

      {/* Navigation */}
      <div style={sectionStyle}>
        <button
          onClick={onPreviousConflict}
          disabled={totalConflicts === 0}
          style={buttonStyle}
          title="Previous conflict (Alt+Shift+Up)"
        >
          ← Prev
        </button>
        <button
          onClick={onNextConflict}
          disabled={totalConflicts === 0}
          style={buttonStyle}
          title="Next conflict (Alt+Shift+Down)"
        >
          Next →
        </button>
      </div>

      {/* Undo/Redo */}
      <div style={sectionStyle}>
        <button onClick={onUndo} disabled={!canUndo} style={buttonStyle} title="Undo (Cmd/Ctrl+Z)">
          Undo
        </button>
        <button onClick={onRedo} disabled={!canRedo} style={buttonStyle} title="Redo (Cmd/Ctrl+Shift+Z)">
          Redo
        </button>
      </div>

      {/* Panel toggles */}
      {showPanelToggles && panelVisibility && onPanelVisibilityChange && (
        <div style={sectionStyle}>
          <label style={toggleLabelStyle}>
            <input
              type="checkbox"
              checked={panelVisibility.ours}
              onChange={(e) => onPanelVisibilityChange("ours", e.target.checked)}
            />
            Ours
          </label>
          <label style={toggleLabelStyle}>
            <input
              type="checkbox"
              checked={panelVisibility.base}
              onChange={(e) => onPanelVisibilityChange("base", e.target.checked)}
            />
            Base
          </label>
          <label style={toggleLabelStyle}>
            <input
              type="checkbox"
              checked={panelVisibility.theirs}
              onChange={(e) => onPanelVisibilityChange("theirs", e.target.checked)}
            />
            Theirs
          </label>
        </div>
      )}

      {/* Save button */}
      {onSave && (
        <div style={{ ...sectionStyle, marginLeft: "auto" }}>
          <button onClick={onSave} disabled={!allResolved} style={saveButtonStyle}>
            {allResolved ? "Save" : "Resolve all conflicts to save"}
          </button>
        </div>
      )}
    </div>
  );
}

const toolbarStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "16px",
  padding: "8px 12px",
  backgroundColor: "#f5f5f5",
  borderBottom: "1px solid #ddd",
  fontSize: "13px",
};

const sectionStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
};

const statusStyle: React.CSSProperties = {
  fontWeight: 500,
};

const buttonStyle: React.CSSProperties = {
  padding: "4px 12px",
  fontSize: "12px",
  border: "1px solid #ccc",
  borderRadius: "4px",
  backgroundColor: "#fff",
  cursor: "pointer",
};

const saveButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  backgroundColor: "#1976d2",
  color: "#fff",
  border: "1px solid #1565c0",
};

const toggleLabelStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "4px",
  cursor: "pointer",
};
