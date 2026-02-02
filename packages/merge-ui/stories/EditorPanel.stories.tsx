import type { Meta, StoryObj } from "@storybook/react";
import { EditorPanel } from "../src/components/EditorPanel";

const meta: Meta<typeof EditorPanel> = {
  title: "Components/EditorPanel",
  component: EditorPanel,
  parameters: {
    layout: "padded",
  },
  decorators: [
    (Story) => (
      <div style={{ height: "400px", width: "100%" }}>
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof EditorPanel>;

const sampleCode = `function fibonacci(n) {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

// Calculate first 10 fibonacci numbers
for (let i = 0; i < 10; i++) {
  console.log(\`fib(\${i}) = \${fibonacci(i)}\`);
}

export { fibonacci };`;

export const Default: Story = {
  args: {
    doc: sampleCode,
    title: "Editor",
  },
};

export const ReadOnly: Story = {
  args: {
    doc: sampleCode,
    title: "Read Only",
    readonly: true,
  },
};

export const Empty: Story = {
  args: {
    doc: "",
    title: "Empty Editor",
  },
};

export const LongDocument: Story = {
  args: {
    doc: Array.from({ length: 100 }, (_, i) => `// Line ${i + 1}: This is a sample line of code`).join("\n"),
    title: "Long Document",
    readonly: true,
  },
};

export const WithTitle: Story = {
  args: {
    doc: sampleCode,
    title: "Ours (Local)",
  },
};
