import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { MergeView } from "../src/components/MergeView";
import { trivialConflict, multiConflict, noConflicts, generateLargeFile } from "./fixtures";

const meta: Meta<typeof MergeView> = {
  title: "Components/MergeView",
  component: MergeView,
  parameters: {
    layout: "fullscreen",
  },
  decorators: [
    (Story) => (
      <div style={{ height: "100vh", width: "100%" }}>
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof MergeView>;

// Wrapper component to manage result state
function MergeViewWithState({
  base,
  ours,
  theirs,
  initialResult,
  ...props
}: {
  base: string;
  ours: string;
  theirs: string;
  initialResult: string;
  showBase?: boolean;
  showOurs?: boolean;
  showTheirs?: boolean;
}) {
  const [result, setResult] = useState(initialResult);
  return <MergeView base={base} ours={ours} theirs={theirs} result={result} onResultChange={setResult} {...props} />;
}

export const TrivialConflict: Story = {
  render: () => (
    <MergeViewWithState
      base={trivialConflict.base}
      ours={trivialConflict.ours}
      theirs={trivialConflict.theirs}
      initialResult={trivialConflict.ours}
    />
  ),
};

export const MultipleConflicts: Story = {
  render: () => (
    <MergeViewWithState
      base={multiConflict.base}
      ours={multiConflict.ours}
      theirs={multiConflict.theirs}
      initialResult={multiConflict.ours}
    />
  ),
};

export const NoConflicts: Story = {
  render: () => (
    <MergeViewWithState
      base={noConflicts.base}
      ours={noConflicts.ours}
      theirs={noConflicts.theirs}
      initialResult={noConflicts.ours}
    />
  ),
};

export const LargeFile: Story = {
  render: () => {
    const fixture = generateLargeFile(1000);
    return (
      <MergeViewWithState
        base={fixture.base}
        ours={fixture.ours}
        theirs={fixture.theirs}
        initialResult={fixture.ours}
      />
    );
  },
};

export const WithBase: Story = {
  name: "4-Panel (With Base)",
  render: () => (
    <MergeViewWithState
      base={trivialConflict.base}
      ours={trivialConflict.ours}
      theirs={trivialConflict.theirs}
      initialResult={trivialConflict.ours}
      showBase={true}
    />
  ),
};

export const OnlyOursAndResult: Story = {
  name: "2-Panel (Ours + Result)",
  render: () => (
    <MergeViewWithState
      base={trivialConflict.base}
      ours={trivialConflict.ours}
      theirs={trivialConflict.theirs}
      initialResult={trivialConflict.ours}
      showTheirs={false}
    />
  ),
};
