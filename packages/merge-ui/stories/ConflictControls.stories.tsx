import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { ConflictControls } from "../src/components/ConflictControls";
import type { ConflictStatus } from "@triceratops/merge-engine";

const meta: Meta<typeof ConflictControls> = {
  title: "Components/ConflictControls",
  component: ConflictControls,
  parameters: {
    layout: "padded",
  },
};

export default meta;
type Story = StoryObj<typeof ConflictControls>;

// Interactive story with state
function InteractiveConflictControls() {
  const [status, setStatus] = useState<ConflictStatus>("unresolved");
  return <ConflictControls chunkId="chunk-1" status={status} onResolve={setStatus} />;
}

export const Unresolved: Story = {
  args: {
    chunkId: "chunk-1",
    status: "unresolved",
    onResolve: () => {},
  },
};

export const ResolvedOurs: Story = {
  args: {
    chunkId: "chunk-1",
    status: "resolved-ours",
    onResolve: () => {},
  },
};

export const ResolvedTheirs: Story = {
  args: {
    chunkId: "chunk-1",
    status: "resolved-theirs",
    onResolve: () => {},
  },
};

export const ResolvedBothOursFirst: Story = {
  args: {
    chunkId: "chunk-1",
    status: "resolved-both-ours-first",
    onResolve: () => {},
  },
};

export const Focused: Story = {
  args: {
    chunkId: "chunk-1",
    status: "unresolved",
    focused: true,
    onResolve: () => {},
  },
};

export const Interactive: Story = {
  render: () => <InteractiveConflictControls />,
};
