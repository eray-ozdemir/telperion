import { html } from 'lit';
import type { CssExample } from './css-example';

/** One registered number per drop, so each can run on its own timing. */
const drops = (count: number) =>
  Array.from({ length: count }, (_, i) => `@property --drop-${i + 1} {
  syntax: '<number>';
  inherits: true;
  initial-value: 0;
}`).join('\n\n');

export const pond: CssExample = {
  description: 'Drops falling on water, without JavaScript. The surface is tilted away, a light raises the rings, and a mesh gradient is the water below. Each drop has its own progress in a registered property, so each runs at its own pace.',
  css: `
.pond {
  width: 900px;
  height: 450px;
  border-radius: 12px;
  background-image: --tp-ripple(), --tp-mesh-gradient();

  --tp-ripple-rotate-x: 62deg;
  --tp-ripple-perspective: 1200px;
  --tp-ripple-x: 28%, 68%, 48%, 84%, 12%;
  --tp-ripple-y: 62%, 40%, 84%, 74%, 30%;
  --tp-ripple-progress: var(--drop-1), var(--drop-2), var(--drop-3), var(--drop-4), var(--drop-5);
  --tp-ripple-radius: 320px, 380px, 260px, 300px, 360px;
  --tp-ripple-color: transparent;
  --tp-ripple-density: 12;
  --tp-ripple-wave-width: 24;
  --tp-ripple-trail: 0.45;
  --tp-ripple-fade: 1;
  --tp-ripple-light: 0.6;
  --tp-ripple-light-angle: 20deg;

  --tp-mesh-gradient-colors:
    #7cc4d8, #a5dbe3, #6fb4cf,
    #1f7a9c, #2b93ad, #17688c,
    #06324f, #0a4767, #052a45;
  --tp-mesh-gradient-seed: 5;

  animation:
    drop-1 5s linear infinite,
    drop-2 6.5s -2s linear infinite,
    drop-3 4.3s -1s linear infinite,
    drop-4 5.7s -4s linear infinite,
    drop-5 7.1s -5s linear infinite;
}

@keyframes drop-1 { to { --drop-1: 1; } }
@keyframes drop-2 { to { --drop-2: 1; } }
@keyframes drop-3 { to { --drop-3: 1; } }
@keyframes drop-4 { to { --drop-4: 1; } }
@keyframes drop-5 { to { --drop-5: 1; } }

${drops(5)}
`,
  markup: html`<div class="pond"></div>`,
};

export const fromAbove: CssExample = {
  description: 'The same water seen from above: no tilt, wide soft rings and a transparent colour, so only the light draws them.',
  css: `
.pool {
  width: 900px;
  height: 450px;
  border-radius: 12px;
  background: --tp-ripple(), linear-gradient(135deg, #1aa6b7, #0b5c7a);

  --tp-ripple-x: 30%, 72%, 55%;
  --tp-ripple-y: 40%, 65%, 15%;
  --tp-ripple-progress: var(--drop-1), var(--drop-2), var(--drop-3);
  --tp-ripple-radius: 340px;
  --tp-ripple-color: transparent;
  --tp-ripple-density: 10;
  --tp-ripple-wave-width: 34;
  --tp-ripple-trail: 0.4;
  --tp-ripple-fade: 1;
  --tp-ripple-light: 0.35;

  animation:
    drop-1 6s linear infinite,
    drop-2 7.5s -3s linear infinite,
    drop-3 5.2s -2s linear infinite;
}

@keyframes drop-1 { to { --drop-1: 1; } }
@keyframes drop-2 { to { --drop-2: 1; } }
@keyframes drop-3 { to { --drop-3: 1; } }

${drops(3)}
`,
  markup: html`<div class="pool"></div>`,
};

export const sonar: CssExample = {
  description: 'An endless signal: the progress runs from 1 to 1 plus one ring (`1 / density`), where the picture is the same again. The mask fades it out at the edge.',
  css: `
.sonar {
  width: 450px;
  height: 450px;
  border-radius: 12px;
  background: #04130d;
}

.sonar::before {
  content: '';
  display: block;
  height: 100%;
  background-image: --tp-ripple();
  mask-image: radial-gradient(closest-side, #000000, transparent);
  animation: sonar-pulse 2s linear infinite;
  --tp-ripple-color: #38f9a5;
  --tp-ripple-radius: 240px;
  --tp-ripple-density: 5;
  --tp-ripple-wave-width: 3;
}

@keyframes sonar-pulse {
  from { --tp-ripple-progress: 1; }
  to { --tp-ripple-progress: 1.2; }
}
`,
  markup: html`<div class="sonar"></div>`,
};

export const signals: CssExample = {
  description: 'Several places on one element, each with its own colour: discs that spread and fade, as for live events on a map.',
  css: `
.signals {
  width: 900px;
  height: 450px;
  border-radius: 12px;
  background:
    --tp-ripple(),
    radial-gradient(circle, #334155 1.5px, transparent 2px) 0 0 / 22px 22px,
    #0f172a;

  --tp-ripple-x: 22%, 50%, 78%;
  --tp-ripple-y: 35%, 68%, 30%;
  --tp-ripple-color: #38bdf8, #fbbf24, #f472b6;
  --tp-ripple-fill: rgb(56 189 248 / 0.35), rgb(251 191 36 / 0.35), rgb(244 114 182 / 0.35);
  --tp-ripple-progress: var(--drop-1), var(--drop-2), var(--drop-3);
  --tp-ripple-radius: 110px, 160px, 90px;
  --tp-ripple-density: 1;
  --tp-ripple-fade: 1;

  animation:
    drop-1 2.4s ease-out infinite,
    drop-2 3.2s -1s ease-out infinite,
    drop-3 2s -0.6s ease-out infinite;
}

@keyframes drop-1 { to { --drop-1: 1; } }
@keyframes drop-2 { to { --drop-2: 1; } }
@keyframes drop-3 { to { --drop-3: 1; } }

${drops(3)}
`,
  markup: html`<div class="signals"></div>`,
};

export const stage: CssExample = {
  description: 'Tilted around both axes, with glowing rings that keep coming: a stage for a headline.',
  css: `
.stage {
  display: grid;
  place-content: center;
  width: 900px;
  height: 450px;
  border-radius: 12px;
  color: #ffffff;
  font: 700 64px/1 system-ui, sans-serif;
  background: --tp-ripple(), radial-gradient(#3b0764, #0c0118 70%);
  animation: stage-rings 3s linear infinite;

  --tp-ripple-rotate-x: 68deg;
  --tp-ripple-rotate-y: -14deg;
  --tp-ripple-perspective: 500px;
  --tp-ripple-y: 60%;
  --tp-ripple-radius: 900px;
  --tp-ripple-density: 10;
  --tp-ripple-wave-width: 5;
  --tp-ripple-color: #c084fc;
}

@keyframes stage-rings {
  from { --tp-ripple-progress: 1; }
  to { --tp-ripple-progress: 1.1; }
}
`,
  markup: html`<div class="stage">Now live</div>`,
};

export const press: CssExample = {
  description: 'The Material look: no rings, only a disc in a see-through colour. Press and hold a button. In plain CSS the disc starts in the middle; to start where the pointer is, set `--tp-ripple-x` and `--tp-ripple-y` from a script.',
  css: `
.press {
  margin-right: 12px;
  padding: 14px 28px;
  border: 0;
  border-radius: 999px;
  color: #ffffff;
  font: 600 16px/1.2 system-ui, sans-serif;
  background-color: #6750a4;
  background-image: --tp-ripple();
  --tp-ripple-density: 0;
  --tp-ripple-progress: 0;
  --tp-ripple-fill: rgb(255 255 255 / 0);
  /* Let go: the disc fades where it is, and goes back to the start unseen. */
  transition: --tp-ripple-fill 0.4s, --tp-ripple-progress 0s 0.4s;
}

.press:active {
  --tp-ripple-fill: rgb(255 255 255 / 0.28);
  --tp-ripple-progress: 1;
  transition: --tp-ripple-progress 0.45s ease-out;
}

.press.tonal {
  color: #1d192b;
  background-color: #e8def8;
  --tp-ripple-fill: rgb(29 25 43 / 0);
}

.press.tonal:active {
  --tp-ripple-fill: rgb(29 25 43 / 0.16);
}
`,
  markup: html`<button class="press">Press me</button><button class="press tonal">Press me too</button>`,
};
