import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { Toolbar } from "../src/components/Toolbar";

const meta: Meta<typeof Toolbar> = {
  title: "Components/Toolbar",
  component: Toolbar,
  parameters: {
    layout: "padded",
  },
};

export default meta;
type Story = StoryObj<typeof Toolbar>;

export const NoConflicts: Story = {
  args: {
    totalConflicts: 0,
    resolvedConflicts: 0,
    canUndo: false,
    canRedo: false,
  },
};

export const WithConflicts: Story = {
  args: {
    totalConflicts: 5,
    resolvedConflicts: 2,
    canUndo: true,
    canRedo: false,
  },
};

export const AllResolved: Story = {
  args: {
    totalConflicts: 5,
    resolvedConflicts: 5,
    canUndo: true,
    canRedo: true,
  },
};

export const WithPanelToggles: Story = {
  render: () => {
    const [panelVisibility, setPanelVisibility] = useState({
      ours: true,
      base: true,
      theirs: true,
    });

    return (
      <Toolbar
        totalConflicts={3}
        resolvedConflicts={1}
        canUndo={true}
        canRedo={false}
        showPanelToggles
        panelVisibility={panelVisibility}
        onPanelVisibilityChange={(panel, visible) =>
          setPanelVisibility((prev) => ({ ...prev, [panel]: visible }))
        }
      />
    );
  },
};

export const WithSaveButton: Story = {
  args: {
    totalConflicts: 3,
    resolvedConflicts: 3,
    canUndo: true,
    canRedo: false,
    onSave: () => alert("Save clicked!"),
  },
};
