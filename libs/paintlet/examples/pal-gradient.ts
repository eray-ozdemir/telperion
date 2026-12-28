import { html } from 'lit';
import type { CssExample } from './css-example';

/** Several animations at once, each on its own property and at its own pace. */
export const breathingLight: CssExample = {
  description: 'Three animations on one element: the folds turn, while their light gets wider and stronger at its own pace.',
  css: `
.pal-breathe {
  width: 900px;
  height: 450px;
  border-radius: 12px;
  background-image: --tp-pal-gradient();
  --tp-pal-gradient-colors: #14102b, #7c3aed, #0ea5e9, #db2777;
  --tp-pal-gradient-lines: 7;
  --tp-pal-gradient-seed: 9;
  animation:
    pal-breathe-turn 50s linear infinite,
    pal-breathe-spread 6s ease-in-out infinite alternate,
    pal-breathe-depth 4s ease-in-out infinite alternate;
}

@keyframes pal-breathe-turn {
  to { --tp-pal-gradient-offset: 1; }
}

@keyframes pal-breathe-spread {
  from { --tp-pal-gradient-spread: 0.15; }
  to { --tp-pal-gradient-spread: 0.8; }
}

@keyframes pal-breathe-depth {
  from { --tp-pal-gradient-depth: 0.45; }
  to { --tp-pal-gradient-depth: 0.95; }
}
`,
  markup: html`<div class="pal-breathe"></div>`,
};

export const seasons: CssExample = {
  description: 'A palette per keyframe: spring, summer, autumn and winter. Every palette has the same number of colours, so they blend into each other.',
  css: `
.pal-seasons {
  width: 900px;
  height: 450px;
  border-radius: 12px;
  background-image: --tp-pal-gradient();
  --tp-pal-gradient-lines: 8;
  --tp-pal-gradient-seed: 12;
  animation: pal-seasons 20s ease-in-out infinite;
}

@keyframes pal-seasons {
  0%, 100% { --tp-pal-gradient-colors: #fdf2f8, #f9a8d4, #86efac, #fde68a; }
  25% { --tp-pal-gradient-colors: #065f46, #22c55e, #facc15, #0ea5e9; }
  50% { --tp-pal-gradient-colors: #7c2d12, #f97316, #facc15, #b91c1c; }
  75% { --tp-pal-gradient-colors: #e0f2fe, #ffffff, #7dd3fc, #a5b4fc; }
}
`,
  markup: html`<div class="pal-seasons"></div>`,
};

export const scrollUnfold: CssExample = {
  description: 'Scroll the box: the flat sheet folds as you go. `animation-timeline: scroll()` ties the keyframes to the scroll position. No JavaScript.',
  css: `
.pal-scroll {
  width: 600px;
  height: 420px;
  overflow-y: auto;
  border-radius: 12px;
  color: #ffffff;
  font: 600 32px/1.2 system-ui, sans-serif;
  background-image: --tp-pal-gradient();
  --tp-pal-gradient-colors: #1e1b4b, #4f46e5, #be185d, #0e7490;
  --tp-pal-gradient-lines: 8;
  animation: pal-scroll linear;
  animation-timeline: scroll(self);
}

.pal-scroll p {
  display: grid;
  place-content: center;
  height: 420px;
  margin: 0;
}

@keyframes pal-scroll {
  from {
    --tp-pal-gradient-depth: 0;
    --tp-pal-gradient-offset: 0;
  }
  to {
    --tp-pal-gradient-depth: 0.9;
    --tp-pal-gradient-offset: 0.5;
  }
}
`,
  markup: html`<div class="pal-scroll" tabindex="0"><p>Scroll down</p><p>It folds</p><p>And folds</p></div>`,
};

export const hoverFold: CssExample = {
  description: 'Hover or focus the card: a transition on the depth and the offset folds the flat sheet.',
  css: `
.pal-card {
  box-sizing: border-box;
  display: grid;
  align-content: end;
  width: 360px;
  height: 240px;
  padding: 24px;
  border-radius: 20px;
  color: #ffffff;
  font: 600 24px/1.2 system-ui, sans-serif;
  background-image: --tp-pal-gradient();
  --tp-pal-gradient-colors: #312e81, #7c3aed, #db2777, #2563eb;
  --tp-pal-gradient-depth: 0.1;
  transition: --tp-pal-gradient-depth 0.6s, --tp-pal-gradient-offset 1.2s ease-out;
}

.pal-card:is(:hover, :focus-visible) {
  --tp-pal-gradient-depth: 0.85;
  --tp-pal-gradient-offset: 0.2;
}
`,
  markup: html`<div class="pal-card" tabindex="0">Hover me</div>`,
};

export const overMesh: CssExample = {
  description: 'Two paintlets in one background: a transparent sheet with light creases over a mesh gradient, like glass over colour.',
  css: `
.pal-over-mesh {
  width: 900px;
  height: 450px;
  border-radius: 12px;
  background-image: --tp-pal-gradient(), --tp-mesh-gradient();
  --tp-pal-gradient-colors: transparent, #ffffff, #1e1b4b;
  --tp-pal-gradient-depth: 0.4;
  --tp-pal-gradient-spread: 0.4;
  --tp-pal-gradient-lines: 7;
  --tp-pal-gradient-seed: 12;
  --tp-mesh-gradient-seed: 3;
  --tp-mesh-gradient-warp: 0.9;
  --tp-mesh-gradient-colors:
    #ff006e, #8338ec, #3a86ff,
    #ffbe0b, #fb5607, #06b6a4,
    #3a86ff, #ff006e, #8338ec;
  animation: pal-over-mesh 40s linear infinite;
}

@keyframes pal-over-mesh {
  to {
    --tp-pal-gradient-offset: 1;
    --tp-mesh-gradient-offset: 1;
  }
}
`,
  markup: html`<div class="pal-over-mesh"></div>`,
};

export const facetedText: CssExample = {
  description: '`background-clip: text` cuts the folds to the letters, so they look faceted.',
  css: `
.pal-text {
  width: 900px;
  margin: 0;
  text-align: center;
  font: 900 150px/1.2 system-ui, sans-serif;
  color: transparent;
  background-image: --tp-pal-gradient();
  background-clip: text;
  --tp-pal-gradient-colors: #4f46e5, #0ea5e9, #312e81, #c026d3;
  --tp-pal-gradient-lines: 16;
  --tp-pal-gradient-spread: 0.25;
  --tp-pal-gradient-depth: 0.9;
  animation: pal-text-turn 40s linear infinite;
}

@keyframes pal-text-turn {
  to { --tp-pal-gradient-offset: 1; }
}
`,
  markup: html`<h2 class="pal-text">Facets</h2>`,
};

export const invitation: CssExample = {
  description: 'Close colours and a low depth stay quiet enough to put text on.',
  css: `
.pal-invitation {
  box-sizing: border-box;
  display: grid;
  place-content: center;
  gap: 8px;
  width: 520px;
  height: 340px;
  border-radius: 6px;
  text-align: center;
  color: #44403c;
  font: 18px/1.5 Georgia, serif;
  background-image: --tp-pal-gradient();
  box-shadow: 0 12px 32px rgb(0 0 0 / 0.18);
  --tp-pal-gradient-colors: #faf7f2, #ffffff, #d6cbbd, #e7dfd3;
  --tp-pal-gradient-lines: 9;
  --tp-pal-gradient-seed: 2;
  --tp-pal-gradient-depth: 0.6;
}

.pal-invitation > * {
  margin: 0;
}

.pal-invitation h2 {
  font-size: 40px;
  font-weight: 400;
}
`,
  markup: html`<div class="pal-invitation"><h2>You are invited</h2><p>Saturday at seven, in the garden</p></div>`,
};

export const gems: CssExample = {
  description: 'One rule, a different cut per stone: `attr()` reads the seed from `data-seed`, `clip-path` gives the shape.',
  css: `
.pal-gems {
  display: flex;
  gap: 16px;
}

.pal-gems span {
  width: 100px;
  height: 112px;
  clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
  background-image: --tp-pal-gradient();
  --tp-pal-gradient-seed: attr(data-seed type(<number>), 1);
  --hue: calc(attr(data-seed type(<number>), 1) * 47deg);
  --tp-pal-gradient-lines: 9;
  --tp-pal-gradient-depth: 0.85;
  --tp-pal-gradient-colors:
    oklch(0.6 0.2 var(--hue)),
    oklch(0.9 0.09 var(--hue)),
    oklch(0.4 0.16 var(--hue)),
    oklch(0.72 0.18 calc(var(--hue) + 40deg));
}
`,
  markup: html`<div class="pal-gems">${[11, 24, 38, 45, 52, 67].map((seed) => html`<span data-seed=${seed}></span>`)}</div>`,
};
