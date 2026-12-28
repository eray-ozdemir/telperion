import type { Meta, StoryObj } from '@storybook/web-components';
import { html, nothing } from 'lit';
import { cssExampleStory } from '../../examples/css-example';
import * as examples from '../../examples/ripple';
import './ripple.paintlet';

/**
 * Story arguments: the paintlet's properties, plus the element around it
 * and the CSS that animates it.
 */
interface RippleStoryArgs {
  color: string;
  fill: string;
  x: string;
  y: string;
  progress: string;
  radius: string;
  density: number;
  waveWidth: number;
  trail: string;
  fade: number;
  rotateX: number;
  rotateY: number;
  perspective: string;
  light: number;
  lightAngle: number;
  /** CSS `background-color` of the element */
  background: string;
  /** CSS `animation` of the element */
  animation: string;
  /** Extra CSS for the story, such as its `@keyframes` */
  css: string;
  width: number;
  height: number;
}

const range = (min: number, max: number, step: number) => ({ control: { type: 'range' as const, min, max, step } });
const meta: Meta<RippleStoryArgs> = {
  title: 'Paintlets/Ripple',
  tags: ['autodocs'],
  argTypes: {
    color: { control: 'text', description: 'Colour of the rings; a list has one item per wave' },
    fill: { control: 'text', description: 'Colour of the disc inside the wave; can be a list' },
    x: { control: 'text', description: 'Where the wave starts, from the left; can be a list' },
    y: { control: 'text', description: 'Where the wave starts, from the top; can be a list' },
    progress: { control: 'text', description: 'How far the wave has spread, 0 to 1 and on; can be a list' },
    radius: { control: 'text', description: 'Radius at progress 1, or `auto` to cover the element; can be a list' },
    density: { ...range(0, 40, 1), description: 'Number of rings from the start of the wave to its radius' },
    waveWidth: { ...range(1, 60, 0.5), description: 'Width of a ring in px' },
    trail: { control: 'text', description: 'How far the rings follow the front, as a fraction of the radius, or `none` to keep them all' },
    fade: { ...range(0, 1, 0.05), description: 'How much the wave fades on its way' },
    rotateX: { ...range(-89, 89, 1), description: 'Tilt around the horizontal axis, in degrees' },
    rotateY: { ...range(-89, 89, 1), description: 'Tilt around the vertical axis, in degrees' },
    perspective: { control: 'text', description: 'Distance of the viewer, such as `600px`, or `none`' },
    light: { ...range(0, 1, 0.05), description: 'Strength of the light on the rings' },
    lightAngle: { ...range(-180, 180, 5), description: 'Where the light comes from, in degrees; 0 is the top, clockwise' },
    background: { control: 'color', description: 'Background colour of the element' },
    animation: { control: 'text', description: 'CSS `animation` of the element; `none` to stop it' },
    css: { control: 'text', description: 'Extra CSS of the story, such as its `@keyframes`' },
    width: { ...range(200, 1200, 50), description: 'Container width' },
    height: { ...range(200, 700, 50), description: 'Container height' },
  },
  parameters: {
    docs: {
      description: {
        component: `
# Ripple Paintlet

Circular waves that spread over a surface, which can be tilted away like water and lit from one side.

## CSS Custom Properties

One item per wave, separated by commas (shorter lists start again):

- \`--tp-ripple-color\`: Colour of the rings
- \`--tp-ripple-fill\`: Colour of the disc inside the wave
- \`--tp-ripple-x\`, \`--tp-ripple-y\`: Where the wave starts on the element
- \`--tp-ripple-progress\`: How far the wave has spread (0 to 1, and on)
- \`--tp-ripple-radius\`: Radius at progress 1, or \`auto\` to cover the element

Shared by all waves:

- \`--tp-ripple-density\`: Number of rings from the start of the wave to its radius
- \`--tp-ripple-wave-width\`: Width of a ring in px
- \`--tp-ripple-trail\`: How far the rings follow the front, as a fraction of the radius, or \`none\`
- \`--tp-ripple-fade\`: How much the wave fades on its way (0 to 1)
- \`--tp-ripple-rotate-x\`, \`--tp-ripple-rotate-y\`: Tilt of the surface
- \`--tp-ripple-perspective\`: Distance of the viewer, or \`none\`
- \`--tp-ripple-light\`: Strength of the light on the rings (0 to 1)
- \`--tp-ripple-light-angle\`: Where the light comes from; \`0deg\` is the top

## Animation

There is no built-in animation: every property is typed, so animate any of them with CSS.

\`\`\`css
@keyframes drop {
  from { --tp-ripple-progress: 0; }
}

.pond {
  background-image: --tp-ripple();
  --tp-ripple-fade: 1;
  animation: drop 3s linear infinite;
}
\`\`\`

## Browser Support

Needs the CSS Paint API and CSS custom functions (@function): Chrome 139+ and Chromium browsers built on that version or later, such as Edge.

Firefox and Safari do not support the Paint API, so nothing is drawn there. Set a background-color as a fallback.
        `,
      },
    },
  },
};

export default meta;
type Story = StoryObj<RippleStoryArgs>;

const rippleStyle = (args: RippleStoryArgs) => [
  `width: ${args.width}px`,
  `height: ${args.height}px`,
  'border-radius: 12px',
  `background-color: ${args.background}`,
  'background-image: --tp-ripple()',
  `animation: ${args.animation}`,
  `--tp-ripple-color: ${args.color}`,
  `--tp-ripple-fill: ${args.fill}`,
  `--tp-ripple-x: ${args.x}`,
  `--tp-ripple-y: ${args.y}`,
  `--tp-ripple-progress: ${args.progress}`,
  `--tp-ripple-radius: ${args.radius}`,
  `--tp-ripple-density: ${args.density}`,
  `--tp-ripple-wave-width: ${args.waveWidth}`,
  `--tp-ripple-trail: ${args.trail}`,
  `--tp-ripple-fade: ${args.fade}`,
  `--tp-ripple-rotate-x: ${args.rotateX}deg`,
  `--tp-ripple-rotate-y: ${args.rotateY}deg`,
  `--tp-ripple-perspective: ${args.perspective}`,
  `--tp-ripple-light: ${args.light}`,
  `--tp-ripple-light-angle: ${args.lightAngle}deg`,
].join('; ');
const renderRipple = (args: RippleStoryArgs) => html`
  ${args.css ? html`<style>${args.css}</style>` : nothing}
  <div style=${rippleStyle(args)}></div>
`;
const plain: RippleStoryArgs = {
  color: '#3498db',
  fill: 'transparent',
  x: '50%',
  y: '50%',
  progress: '1',
  radius: 'auto',
  density: 5,
  waveWidth: 2,
  trail: 'none',
  fade: 0,
  rotateX: 0,
  rotateY: 0,
  perspective: 'none',
  light: 0,
  lightAngle: -45,
  background: '#ffffff',
  animation: 'none',
  css: '',
  width: 600,
  height: 400,
};
const story = (description: string, args: Partial<RippleStoryArgs>): Story => ({
  args: { ...plain, ...args },
  render: renderRipple,
  parameters: { docs: { description: { story: description } } },
});
const water: Partial<RippleStoryArgs> = {
  color: 'transparent',
  background: '#0e6f8f',
  density: 12,
  waveWidth: 26,
  light: 0.5,
};

// One property at a time
export const Rings = story('The defaults: evenly spaced rings around the middle.', {});

export const Spread = story('`--tp-ripple-progress` from 0 to 1 with `--tp-ripple-fade: 1`: the wave is gone when it starts again.', {
  fade: 1,
  waveWidth: 4,
  animation: 'ripple-spread 3s linear infinite',
  css: '@keyframes ripple-spread { from { --tp-ripple-progress: 0; } }',
});

export const Trail = story('`--tp-ripple-trail` lets only some rings follow the front, so the middle calms down behind them.', {
  density: 14,
  waveWidth: 5,
  trail: '0.4',
  fade: 1,
  animation: 'ripple-trail 3s linear infinite',
  css: '@keyframes ripple-trail { from { --tp-ripple-progress: 0; } }',
});

export const ManyWaves = story('Lists: one item per wave. The two colours take turns.', {
  x: '20%, 50%, 80%',
  y: '30%, 75%, 35%',
  color: '#e74c3c, #3498db',
  radius: '160px, 220px, 120px',
  progress: '1',
  density: 8,
});

export const Light = story('`--tp-ripple-light` raises the rings: bright where they face the light, dark where they turn away. Here the light goes round.', {
  ...water,
  animation: 'ripple-light 8s linear infinite',
  css: '@keyframes ripple-light { from { --tp-ripple-light-angle: 0deg; } to { --tp-ripple-light-angle: 360deg; } }',
});

export const Tilt = story('`--tp-ripple-rotate-x` tilts the surface while the element stays as it is; `--tp-ripple-perspective` makes the near side larger.', {
  ...water,
  perspective: '600px',
  lightAngle: 0,
  animation: 'ripple-tilt 5s ease-in-out infinite alternate',
  css: '@keyframes ripple-tilt { from { --tp-ripple-rotate-x: 0deg; } to { --tp-ripple-rotate-x: 70deg; } }',
});

// Examples: one stylesheet each, to copy as it is
export const Pond = cssExampleStory(meta, examples.pond);
export const FromAbove = cssExampleStory(meta, examples.fromAbove);
export const Sonar = cssExampleStory(meta, examples.sonar);
export const Signals = cssExampleStory(meta, examples.signals);
export const Stage = cssExampleStory(meta, examples.stage);
export const Press = cssExampleStory(meta, examples.press);

/** Order of the stories; the first one is the preview on the docs site. */
export const __namedExportsOrder = [
  'Pond',
  'Rings',
  'Spread',
  'Trail',
  'ManyWaves',
  'Light',
  'Tilt',
  'FromAbove',
  'Sonar',
  'Signals',
  'Stage',
  'Press',
];
