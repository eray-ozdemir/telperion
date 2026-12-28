import type { Meta, StoryObj } from '@storybook/web-components';
import { html, nothing } from 'lit';
import { cssExampleStory } from '../../examples/css-example';
import * as examples from '../../examples/mesh-gradient';
import './mesh-gradient.paintlet';

/**
 * Story arguments: the paintlet's properties, plus the element around it
 * and the CSS that animates it.
 */
interface MeshGradientStoryArgs {
  colors: string;
  weights: string;
  columns: number;
  warp: number;
  seed: number;
  offset: number;
  step: number;
  /** CSS `animation` of the element */
  animation: string;
  /** Extra CSS for the story: its `@keyframes`, a `:hover` rule, … */
  css: string;
  /** Class of the element, for selectors in `css` */
  className: string;
  width: number;
  height: number;
}

const range = (min: number, max: number, step: number) => ({ control: { type: 'range' as const, min, max, step } });
const meta: Meta<MeshGradientStoryArgs> = {
  title: 'Paintlets/Mesh Gradient',
  tags: ['autodocs'],
  argTypes: {
    colors: { control: 'text', description: 'Comma-separated colours of the grid points, row by row' },
    weights: { control: 'text', description: 'Comma-separated weights of the colours, 0.1 to 10; missing ones are 1' },
    columns: { ...range(2, 6, 1), description: 'Colours per row' },
    warp: { ...range(0, 1, 0.05), description: 'How far the points leave the regular grid' },
    seed: { ...range(0, 100, 1), description: 'Seed of the point positions' },
    offset: { ...range(0, 1, 0.01), description: 'Moves the points around their place; 1 is one full turn' },
    step: { ...range(1, 24, 1), description: 'Height in px of the painted strips; larger is cheaper but coarser' },
    animation: { control: 'text', description: 'CSS `animation` of the element; `none` to stop it' },
    css: { control: 'text', description: 'Extra CSS of the story: its `@keyframes`, a `:hover` rule' },
    className: { control: false },
    width: { ...range(200, 1200, 50), description: 'Container width' },
    height: { ...range(200, 700, 50), description: 'Container height' },
  },
  parameters: {
    docs: {
      description: {
        component: `
# Mesh Gradient Paintlet

A grid of colours whose points are pushed out of place, with the colours flowing smoothly between them.
Colours are mixed in OKLab, so neighbours stay clean in between instead of turning grey.

## CSS Custom Properties

- \`--tp-mesh-gradient-colors\`: Comma-separated colours of the grid points, row by row
- \`--tp-mesh-gradient-weights\`: Weights of the colours in the same order (0.1 to 10); a heavier colour looks larger
- \`--tp-mesh-gradient-columns\`: Colours per row; the number of rows follows from it
- \`--tp-mesh-gradient-warp\`: How far the points leave the regular grid (0 to 1)
- \`--tp-mesh-gradient-seed\`: Seed of the point positions
- \`--tp-mesh-gradient-offset\`: Moves the points around their place; \`1\` is one full turn
- \`--tp-mesh-gradient-step\`: Height in px of the painted strips; larger is cheaper but coarser

## Animation

There is no built-in animation: every property is typed, so animate any of them with CSS.
The offset loops seamlessly from \`0\` to \`1\` with \`linear\` timing:

\`\`\`css
@keyframes drift {
  to { --tp-mesh-gradient-offset: 1; }
}

.hero {
  background-image: --tp-mesh-gradient();
  animation: drift 30s linear infinite;
}
\`\`\`
        `,
      },
    },
  },
};

export default meta;
type Story = StoryObj<MeshGradientStoryArgs>;

const meshStyle = (args: MeshGradientStoryArgs) => [
  `width: ${args.width}px`,
  `height: ${args.height}px`,
  'border-radius: 12px',
  'background-image: --tp-mesh-gradient()',
  `animation: ${args.animation}`,
  `--tp-mesh-gradient-colors: ${args.colors}`,
  `--tp-mesh-gradient-weights: ${args.weights}`,
  `--tp-mesh-gradient-columns: ${args.columns}`,
  `--tp-mesh-gradient-warp: ${args.warp}`,
  `--tp-mesh-gradient-seed: ${args.seed}`,
  `--tp-mesh-gradient-offset: ${args.offset}`,
  `--tp-mesh-gradient-step: ${args.step}`,
].join('; ');
const renderMesh = (args: MeshGradientStoryArgs) => html`
  ${args.css ? html`<style>${args.css}</style>` : nothing}
  <div class=${args.className} style=${meshStyle(args)}></div>
`;
const vivid: MeshGradientStoryArgs = {
  colors: '#ff006e, #8338ec, #3a86ff, #ffbe0b, #fb5607, #06ffa5, #3a86ff, #ff006e, #8338ec',
  weights: '1',
  columns: 3,
  warp: 0.9,
  seed: 3,
  offset: 0,
  step: 4,
  animation: 'none',
  css: '',
  className: 'mesh',
  width: 900,
  height: 450,
};
const story = (description: string, args: Partial<MeshGradientStoryArgs>): Story => ({
  args: { ...vivid, ...args },
  render: renderMesh,
  parameters: { docs: { description: { story: description } } },
});

export const Drift = story('`--tp-mesh-gradient-offset` from 0 to 1, linear: every point circles its place and the loop has no seam.', {
  animation: 'mesh-drift 20s linear infinite',
  css: '@keyframes mesh-drift { to { --tp-mesh-gradient-offset: 1; } }',
});

export const Pastel = story('Six soft colours in two rows: a calm page background.', {
  colors: '#667eea, #764ba2, #f093fb, #4facfe, #ff9a9e, #fad0c4',
  seed: 7,
});

export const Ember = story('Sixteen colours, four per row: bright points in the middle of a dark frame.', {
  colors: `#0b1a2e, #12355b, #1b6ca8, #0b1a2e, #420039, #d72638, #f46036, #12355b,
    #1b998b, #e2c044, #f46036, #420039, #0b1a2e, #1b998b, #12355b, #0b1a2e`,
  columns: 4,
  seed: 5,
});

export const FourCorners = story('Four colours, one per corner: with no point inside the grid nothing is warped.', {
  colors: '#ffd6a5, #ffadad, #a0c4ff, #bdb2ff',
  columns: 2,
});

export const Warp = story('`--tp-mesh-gradient-warp` back and forth: from a regular grid to a bent one.', {
  animation: 'mesh-warp 6s ease-in-out infinite alternate',
  css: '@keyframes mesh-warp { from { --tp-mesh-gradient-warp: 0; } to { --tp-mesh-gradient-warp: 1; } }',
});

export const Weights = story('`--tp-mesh-gradient-weights` back and forth: the colour in the middle grows and shrinks.', {
  animation: 'mesh-weights 4s ease-in-out infinite alternate',
  css: `@keyframes mesh-weights {
    from { --tp-mesh-gradient-weights: 1, 1, 1, 1, 0.3, 1, 1, 1, 1; }
    to { --tp-mesh-gradient-weights: 1, 1, 1, 1, 5, 1, 1, 1, 1; }
  }`,
});

export const HoverTransition = story('A plain transition instead of an animation: hover the mesh to change its colours.', {
  className: 'mesh-hover',
  css: `
    .mesh-hover {
      transition: --tp-mesh-gradient-colors 0.8s;
    }

    .mesh-hover:hover {
      --tp-mesh-gradient-colors: #06ffa5, #3a86ff, #8338ec, #3a86ff, #06ffa5, #ffbe0b, #8338ec, #3a86ff, #06ffa5 !important;
    }
  `,
});

// Techniques: one stylesheet each, to copy as it is
export const Lava = cssExampleStory(meta, examples.lava);
export const DayAndNight = cssExampleStory(meta, examples.dayAndNight);
export const ScrollPalette = cssExampleStory(meta, examples.scrollPalette);
export const Loader = cssExampleStory(meta, examples.loader);

// In a user interface
export const PageHero = cssExampleStory(meta, examples.pageHero);
export const GradientText = cssExampleStory(meta, examples.gradientText);
export const GradientBorder = cssExampleStory(meta, examples.gradientBorder);
export const Glow = cssExampleStory(meta, examples.glow);
export const Button = cssExampleStory(meta, examples.button);
export const Avatars = cssExampleStory(meta, examples.avatars);

/** Order of the stories; the first one is the preview on the docs site. */
export const __namedExportsOrder = [
  'Drift',
  'Pastel',
  'Ember',
  'FourCorners',
  'Warp',
  'Weights',
  'HoverTransition',
  'Lava',
  'DayAndNight',
  'ScrollPalette',
  'Loader',
  'PageHero',
  'GradientText',
  'GradientBorder',
  'Glow',
  'Button',
  'Avatars',
];
