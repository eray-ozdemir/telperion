import { html } from 'lit';
import type { CssExample } from './css-example';

/** Several animations at once, each on its own property and at its own pace. */
export const lava: CssExample = {
  description: 'Three animations on one element: the offset loops, while the warp and the weights go back and forth at their own pace. The periods differ, so the picture hardly ever repeats.',
  css: `
.lava {
  width: 900px;
  height: 450px;
  border-radius: 12px;
  background-image: --tp-mesh-gradient();
  --tp-mesh-gradient-seed: 6;
  --tp-mesh-gradient-colors:
    #1a0b2e, #5a189a, #1a0b2e,
    #c9184a, #ff7b00, #ff0054,
    #1a0b2e, #ff9e00, #3c096c;
  animation:
    lava-drift 24s linear infinite,
    lava-bend 9s ease-in-out infinite alternate,
    lava-swell 7s ease-in-out infinite alternate;
}

@keyframes lava-drift {
  to { --tp-mesh-gradient-offset: 1; }
}

@keyframes lava-bend {
  from { --tp-mesh-gradient-warp: 0.4; }
  to { --tp-mesh-gradient-warp: 1; }
}

@keyframes lava-swell {
  from { --tp-mesh-gradient-weights: 1, 2, 1, 0.5, 0.4, 2, 1, 0.5, 1; }
  to { --tp-mesh-gradient-weights: 1, 0.5, 1, 2, 5, 0.5, 1, 2, 1; }
}
`,
  markup: html`<div class="lava"></div>`,
};

export const dayAndNight: CssExample = {
  description: 'A palette per keyframe: dawn, day, dusk and night. Every palette has the same number of colours, so they blend into each other.',
  css: `
.sky {
  width: 900px;
  height: 450px;
  border-radius: 12px;
  background-image: --tp-mesh-gradient();
  --tp-mesh-gradient-seed: 7;
  animation: sky-colors 24s linear infinite;
}

@keyframes sky-colors {
  0%, 100% {
    --tp-mesh-gradient-colors: #355c9a, #6d83c4, #4b6cb0, #f7b2a0, #ffd9a8, #f29e9e, #ffcf87, #ffb37a, #f58f7c;
  }
  25% {
    --tp-mesh-gradient-colors: #2e8be6, #4aa8f5, #3a98ee, #8fd0ff, #b9e4ff, #7cc6ff, #dff3ff, #c4e8ff, #e8f7ff;
  }
  50% {
    --tp-mesh-gradient-colors: #3b1d60, #5e2b7e, #46206b, #c43e7a, #ff6b57, #a8347c, #ffb03b, #ff8a3d, #ff6f4e;
  }
  75% {
    --tp-mesh-gradient-colors: #050816, #0b1030, #070b20, #0f1b4d, #1b2a6b, #14205a, #22357d, #1a2b6a, #2a3f8f;
  }
}
`,
  markup: html`<div class="sky"></div>`,
};

export const scrollPalette: CssExample = {
  description: 'Scroll the box: `animation-timeline: scroll()` ties the keyframes to the scroll position instead of time. No JavaScript.',
  css: `
.scroll-mesh {
  width: 600px;
  height: 420px;
  overflow-y: auto;
  border-radius: 12px;
  color: #ffffff;
  font: 600 32px/1.2 system-ui, sans-serif;
  background-image: --tp-mesh-gradient();
  --tp-mesh-gradient-warp: 0.9;
  --tp-mesh-gradient-seed: 3;
  animation: scroll-mesh-colors linear;
  animation-timeline: scroll(self);
}

.scroll-mesh p {
  display: grid;
  place-content: center;
  height: 420px;
  margin: 0;
}

@keyframes scroll-mesh-colors {
  from {
    --tp-mesh-gradient-offset: 0;
    --tp-mesh-gradient-colors: #3a0ca3, #4361ee, #3a0ca3, #7209b7, #4895ef, #560bad, #3a0ca3, #4361ee, #3f37c9;
  }
  50% {
    --tp-mesh-gradient-colors: #b5179e, #7209b7, #f72585, #7209b7, #f72585, #b5179e, #560bad, #b5179e, #7209b7;
  }
  to {
    --tp-mesh-gradient-offset: 1;
    --tp-mesh-gradient-colors: #006d77, #0a9396, #2a9d8f, #0a9396, #2a9d8f, #006d77, #005f73, #0a9396, #264653;
  }
}
`,
  markup: html`<div class="scroll-mesh" tabindex="0"><p>Scroll down</p><p>Keep going</p><p>The end</p></div>`,
};

export const loader: CssExample = {
  description: 'Small shapes work too. The weights of four colours take turns, so each one swells in its corner.',
  css: `
.mesh-loader {
  width: 120px;
  height: 120px;
  border-radius: 50%;
  background-image: --tp-mesh-gradient();
  --tp-mesh-gradient-columns: 2;
  --tp-mesh-gradient-step: 2;
  --tp-mesh-gradient-colors: #ff006e, #ffbe0b, #8338ec, #3a86ff;
  animation: mesh-loader 2.4s linear infinite;
}

@keyframes mesh-loader {
  0%, 100% { --tp-mesh-gradient-weights: 8, 1, 1, 1; }
  25% { --tp-mesh-gradient-weights: 1, 8, 1, 1; }
  50% { --tp-mesh-gradient-weights: 1, 1, 1, 8; }
  75% { --tp-mesh-gradient-weights: 1, 1, 8, 1; }
}
`,
  markup: html`<div class="mesh-loader" role="img" aria-label="Loading"></div>`,
};

export const pageHero: CssExample = {
  description: 'A page header. `mask-image` fades the mesh into the page, and the drift stops for people who prefer reduced motion.',
  css: `
.mesh-hero {
  position: relative;
  display: grid;
  place-content: center;
  gap: 12px;
  width: 900px;
  height: 450px;
  text-align: center;
  color: #1e1b4b;
  font: 18px/1.5 system-ui, sans-serif;
  background-color: #ffffff;
}

.mesh-hero::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image: --tp-mesh-gradient();
  mask-image: linear-gradient(#000 40%, transparent);
  --tp-mesh-gradient-seed: 7;
  --tp-mesh-gradient-warp: 0.9;
  --tp-mesh-gradient-colors:
    #c7d2fe, #fbcfe8, #bae6fd,
    #ddd6fe, #fde68a, #c7d2fe,
    #ffffff, #fbcfe8, #ffffff;
  animation: mesh-hero-drift 30s linear infinite;
}

.mesh-hero > * {
  position: relative;
  margin: 0;
}

.mesh-hero h2 {
  font-size: 52px;
  line-height: 1.1;
}

@keyframes mesh-hero-drift {
  to { --tp-mesh-gradient-offset: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .mesh-hero::before { animation: none; }
}
`,
  markup: html`<header class="mesh-hero"><h2>Colours that flow</h2><p>Painted by CSS, no images.</p></header>`,
};

export const gradientText: CssExample = {
  description: '`background-clip: text` cuts the mesh to the letters.',
  css: `
.mesh-text {
  width: 900px;
  margin: 0;
  text-align: center;
  font: 800 130px/1.2 system-ui, sans-serif;
  color: transparent;
  background-image: --tp-mesh-gradient();
  background-clip: text;
  --tp-mesh-gradient-columns: 4;
  --tp-mesh-gradient-warp: 1;
  --tp-mesh-gradient-colors:
    #ff006e, #8338ec, #3a86ff, #06b6a4,
    #fb5607, #ff006e, #8338ec, #3a86ff,
    #ffbe0b, #fb5607, #ff006e, #8338ec;
  animation: mesh-text-drift 12s linear infinite;
}

@keyframes mesh-text-drift {
  to { --tp-mesh-gradient-offset: 1; }
}
`,
  markup: html`<h2 class="mesh-text">Hello mesh</h2>`,
};

export const gradientBorder: CssExample = {
  description: 'Two backgrounds: a plain one up to the padding, and the mesh under the transparent border.',
  css: `
.mesh-border {
  box-sizing: border-box;
  width: 420px;
  padding: 28px;
  border: 4px solid transparent;
  border-radius: 20px;
  color: #e5e7eb;
  font: 16px/1.5 system-ui, sans-serif;
  background:
    linear-gradient(#111827, #111827) padding-box,
    --tp-mesh-gradient() border-box;
  --tp-mesh-gradient-warp: 1;
  --tp-mesh-gradient-colors:
    #22d3ee, #6366f1, #ec4899,
    #a855f7, #111827, #f59e0b,
    #ec4899, #f59e0b, #22d3ee;
  animation: mesh-border-drift 6s linear infinite;
}

.mesh-border strong {
  display: block;
  font-size: 22px;
}

@keyframes mesh-border-drift {
  to { --tp-mesh-gradient-offset: 1; }
}
`,
  markup: html`<div class="mesh-border"><strong>Pro plan</strong>Everything in Free, and a border that never sits still.</div>`,
};

export const glow: CssExample = {
  description: 'A blurred mesh behind a card makes a coloured glow. It grows while the card is hovered.',
  css: `
.mesh-glow {
  position: relative;
  isolation: isolate;
  box-sizing: border-box;
  width: 360px;
  margin: 60px;
  padding: 32px;
  border-radius: 20px;
  color: #f9fafb;
  font: 16px/1.5 system-ui, sans-serif;
  background-color: #0f172a;
}

.mesh-glow::before {
  content: '';
  position: absolute;
  inset: 4px;
  z-index: -1;
  border-radius: inherit;
  background-image: --tp-mesh-gradient();
  filter: blur(24px);
  opacity: 0.7;
  --tp-mesh-gradient-columns: 2;
  --tp-mesh-gradient-step: 8;
  --tp-mesh-gradient-colors: #22d3ee, #a855f7, #f43f5e, #f59e0b;
  transition: inset 0.4s, opacity 0.4s;
}

.mesh-glow::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background-color: inherit;
}

.mesh-glow:hover::before {
  inset: -14px;
  opacity: 1;
}
`,
  markup: html`<div class="mesh-glow">Hover me: the light around this card gets brighter.</div>`,
};

export const button: CssExample = {
  description: 'Hover or focus the button: a transition on the weights lets the pink grow over the blue.',
  css: `
.mesh-button {
  padding: 18px 44px;
  border: 0;
  border-radius: 999px;
  color: #ffffff;
  font: 600 20px/1 system-ui, sans-serif;
  cursor: pointer;
  background-image: --tp-mesh-gradient();
  --tp-mesh-gradient-step: 2;
  --tp-mesh-gradient-colors: #4338ca, #be185d, #4338ca, #1d4ed8, #6d28d9, #1d4ed8;
  --tp-mesh-gradient-weights: 1, 0.3, 1, 1, 1, 1;
  transition: --tp-mesh-gradient-weights 0.5s;
}

.mesh-button:is(:hover, :focus-visible) {
  --tp-mesh-gradient-weights: 1, 10, 1, 0.5, 1, 0.5;
}
`,
  markup: html`<button class="mesh-button" type="button">Get started</button>`,
};

export const avatars: CssExample = {
  description: 'One rule, a different picture per person: `attr()` reads the seed from `data-seed`, e.g. a user id. The same seed always gives the same picture.',
  css: `
.mesh-avatars {
  display: flex;
  gap: 16px;
}

.mesh-avatars span {
  width: 88px;
  height: 88px;
  border-radius: 50%;
  background-image: --tp-mesh-gradient();
  --tp-mesh-gradient-step: 2;
  --tp-mesh-gradient-warp: 1;
  --tp-mesh-gradient-seed: attr(data-seed type(<number>), 1);
  --hue: calc(attr(data-seed type(<number>), 1) * 47deg);
  --tp-mesh-gradient-colors:
    oklch(0.75 0.16 var(--hue)), oklch(0.6 0.2 calc(var(--hue) + 60deg)), oklch(0.8 0.14 calc(var(--hue) + 120deg)),
    oklch(0.55 0.22 calc(var(--hue) + 30deg)), oklch(0.85 0.12 calc(var(--hue) + 90deg)), oklch(0.6 0.2 var(--hue)),
    oklch(0.8 0.14 calc(var(--hue) + 60deg)), oklch(0.55 0.2 calc(var(--hue) + 120deg)), oklch(0.75 0.16 var(--hue));
}
`,
  markup: html`<div class="mesh-avatars">${[11, 24, 38, 45, 52, 67].map((seed) => html`<span data-seed=${seed}></span>`)}</div>`,
};
