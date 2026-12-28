import type { Meta, StoryObj } from '@storybook/web-components';
import { html, nothing } from 'lit';
import { cssExampleStory } from '../../examples/css-example';
import '../mesh-gradient';
import * as examples from '../../examples/pal-gradient';
import { PalGradientPaintlet } from './pal-gradient.paintlet';

/**
 * Story arguments: the paintlet's properties, plus the element around it
 * and the CSS that animates it.
 */
interface PalGradientStoryArgs {
  colors: string;
  lines: number;
  seed: number;
  depth: number;
  spread: number;
  drift: number;
  offset: number;
  blend: string;
  /** CSS `animation` of the element */
  animation: string;
  /** Extra CSS for the story: its `@keyframes` */
  css: string;
  width: number;
  height: number;
}

const range = (min: number, max: number, step: number) => ({ control: { type: 'range' as const, min, max, step } });
const meta: Meta<PalGradientStoryArgs> = {
  title: 'Paintlets/PAL Gradient',
  tags: ['autodocs'],
  argTypes: {
    colors: { control: 'text', description: 'Comma-separated colours, the sheet first and then the creases' },
    lines: { ...range(0, 60, 1), description: 'Number of creases' },
    seed: { ...range(0, 100, 1), description: 'Seed of the point positions' },
    depth: { ...range(0, 1, 0.05), description: 'Strength of the colour at the crease' },
    spread: { ...range(0, 1.5, 0.05), description: "How far the colour reaches, as a fraction of the element's diagonal" },
    drift: { ...range(0, 0.5, 0.01), description: 'How far the points move around their place' },
    offset: { ...range(0, 1, 0.01), description: 'Moves the points around their place; 1 is one full turn' },
    blend: { control: 'select', options: PalGradientPaintlet.BLEND_MODES, description: 'Composite operation of the creases' },
    animation: { control: 'text', description: 'CSS `animation` of the element; `none` to stop it' },
    css: { control: 'text', description: 'Extra CSS of the story: its `@keyframes`' },
    width: { ...range(200, 1200, 50), description: 'Container width' },
    height: { ...range(200, 700, 50), description: 'Container height' },
  },
  parameters: {
    docs: {
      description: {
        component: `
# PAL Gradient Paintlet

Points and lines: sharp creases that catch the light, like folded paper or layered glass.
A line runs through each pair of neighbouring points; on one side its colour starts sharply and fades out.

## CSS Custom Properties

- \`--tp-pal-gradient-colors\`: Comma-separated colours, the sheet first and then the creases
- \`--tp-pal-gradient-lines\`: Number of creases
- \`--tp-pal-gradient-seed\`: Seed of the point positions
- \`--tp-pal-gradient-depth\`: Strength of the colour at the crease (0 to 1)
- \`--tp-pal-gradient-spread\`: How far the colour reaches, as a fraction of the element's diagonal
- \`--tp-pal-gradient-drift\`: How far the points move around their place
- \`--tp-pal-gradient-offset\`: Moves the points around their place; \`1\` is one full turn
- \`--tp-pal-gradient-blend\`: Composite operation of the creases

## Animation

There is no built-in animation: every property is typed, so animate any of them with CSS.
The offset loops seamlessly from \`0\` to \`1\` with \`linear\` timing:

\`\`\`css
@keyframes fold {
  to { --tp-pal-gradient-offset: 1; }
}

.hero {
  background-image: --tp-pal-gradient();
  animation: fold 40s linear infinite;
}
\`\`\`
        `,
      },
    },
  },
};

export default meta;
type Story = StoryObj<PalGradientStoryArgs>;

const palStyle = (args: PalGradientStoryArgs) => [
  `width: ${args.width}px`,
  `height: ${args.height}px`,
  'border-radius: 12px',
  'background-image: --tp-pal-gradient()',
  `animation: ${args.animation}`,
  `--tp-pal-gradient-colors: ${args.colors}`,
  `--tp-pal-gradient-lines: ${args.lines}`,
  `--tp-pal-gradient-seed: ${args.seed}`,
  `--tp-pal-gradient-depth: ${args.depth}`,
  `--tp-pal-gradient-spread: ${args.spread}`,
  `--tp-pal-gradient-drift: ${args.drift}`,
  `--tp-pal-gradient-offset: ${args.offset}`,
  `--tp-pal-gradient-blend: ${args.blend}`,
].join('; ');
const renderPal = (args: PalGradientStoryArgs) => html`
  ${args.css ? html`<style>${args.css}</style>` : nothing}
  <div style=${palStyle(args)}></div>
`;
const glass: PalGradientStoryArgs = {
  colors: '#667eea, #764ba2, #f093fb, #4facfe',
  lines: 6,
  seed: 4,
  depth: 0.7,
  spread: 0.6,
  drift: 0.12,
  offset: 0,
  blend: 'source-over',
  animation: 'none',
  css: '',
  width: 900,
  height: 450,
};
const story = (description: string, args: Partial<PalGradientStoryArgs>): Story => ({
  args: { ...glass, ...args },
  render: renderPal,
  parameters: { docs: { description: { story: description } } },
});

export const Glass = story('Layered sheets of coloured glass that turn slowly. The offset runs from 0 to 1, so the loop has no seam.', {
  animation: 'pal-glass 40s linear infinite',
  css: '@keyframes pal-glass { to { --tp-pal-gradient-offset: 1; } }',
});

export const Paper = story('Close, light colours: a sheet of folded paper behind text.', {
  colors: '#f4f1ec, #ffffff, #d9cfc4, #c9d6df',
  lines: 8,
  seed: 2,
});

export const Night = story('Deep red and blue planes on a dark sheet.', {
  colors: '#0b1a2e, #1b6ca8, #420039, #d72638',
  lines: 7,
  seed: 9,
});

export const Shards = story('A short spread keeps the colour close to the creases, so the sheet stays visible between them.', {
  colors: '#8338ec, #ff006e, #3a86ff, #ffbe0b',
  lines: 9,
  seed: 12,
  spread: 0.35,
});

export const Foil = story('`difference` blend: every crossing flips the colours, like a crumpled foil.', {
  colors: '#101020, #5b8def, #ff5c8a, #43e5d0',
  lines: 10,
  seed: 21,
  blend: 'difference',
});

export const Unfold = story('`--tp-pal-gradient-depth` back and forth: the creases appear in a flat sheet and are smoothed out again.', {
  animation: 'pal-unfold 5s ease-in-out infinite alternate',
  css: '@keyframes pal-unfold { from { --tp-pal-gradient-depth: 0; } to { --tp-pal-gradient-depth: 0.9; } }',
});

// Techniques: one stylesheet each, to copy as it is
export const BreathingLight = cssExampleStory(meta, examples.breathingLight);
export const Seasons = cssExampleStory(meta, examples.seasons);
export const ScrollUnfold = cssExampleStory(meta, examples.scrollUnfold);
export const HoverFold = cssExampleStory(meta, examples.hoverFold);

// In a user interface
export const OverMesh = cssExampleStory(meta, examples.overMesh);
export const FacetedText = cssExampleStory(meta, examples.facetedText);
export const Invitation = cssExampleStory(meta, examples.invitation);
export const Gems = cssExampleStory(meta, examples.gems);

/** Order of the stories; the first one is the preview on the docs site. */
export const __namedExportsOrder = [
  'Glass',
  'Paper',
  'Night',
  'Shards',
  'Foil',
  'Unfold',
  'BreathingLight',
  'Seasons',
  'ScrollUnfold',
  'HoverFold',
  'OverMesh',
  'FacetedText',
  'Invitation',
  'Gems',
];
