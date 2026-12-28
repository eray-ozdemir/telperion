# @telperion/paintlet

Pre-built CSS Paint API worklets for modern web development.

**Documentation:** [open-source.telperion.tr/paintlet](https://open-source.telperion.tr/paintlet)

## Overview

`@telperion/paintlet` provides a collection of ready-to-use CSS Paint API (Houdini) worklets that enable powerful custom painting effects in CSS. These paintlets allow you to create complex visual effects that would be difficult or impossible with standard CSS.

## Features

- 🎨 Pre-built Paint API worklets
- 🚀 Easy to use and integrate
- 📦 Tree-shakeable ES modules
- 🔧 TypeScript support
- 📚 Comprehensive documentation with Storybook examples

## Installation

```bash
npm install @telperion/paintlet
```

or

```bash
pnpm add @telperion/paintlet
```

or

```bash
yarn add @telperion/paintlet
```

## Usage

### Installation & Import

Import the paintlet module to automatically register all worklets:

```typescript
import '@telperion/paintlet';
```

### Using in CSS

Apply the ripple effect using the custom CSS function:

```css
.ripple-effect {
  width: 300px;
  height: 300px;
  background-image: --tp-ripple();
  
  /* Customize with CSS custom properties */
  --tp-ripple-color: #3498db;
  --tp-ripple-density: 5;
  --tp-ripple-wave-width: 2;
}
```

The function returns a transparent image until the paintlet's worklet is loaded, then the paintlet appears. Use it instead of a bare `paint(tp-ripple)`: Chrome can leave an element blank for good when it uses `paint()` before the worklet is loaded.

### Available Paintlets

#### Ripple

Circular waves that spread over a surface. There can be several at once, the surface can be tilted away like water, and a light can raise the rings.

**One item per wave**, separated by commas. The longest list gives the number of waves; shorter lists start again from their first item:
- `--tp-ripple-color`: Color of the rings (default: `#3498db`)
- `--tp-ripple-fill`: Color of the disc inside the wave (default: `transparent`)
- `--tp-ripple-x`, `--tp-ripple-y`: Where the wave starts on the element (default: `50%`)
- `--tp-ripple-progress`: How far the wave has spread, 0 to 1; above 1 it goes on (default: `1`)
- `--tp-ripple-radius`: Radius in px at progress 1, or `auto` to cover the element (default: `auto`)

**Shared by all waves:**
- `--tp-ripple-density`: Number of rings from the start of the wave to its radius, at most 200; `0` for none (default: `5`)
- `--tp-ripple-wave-width`: Width of a ring in px (default: `2`)
- `--tp-ripple-trail`: How far the rings follow the front before they fade out, as a fraction of the radius, or `none` to keep them all (default: `none`)
- `--tp-ripple-fade`: How much the wave fades on its way to progress 1, 0 to 1 (default: `0`)
- `--tp-ripple-rotate-x`, `--tp-ripple-rotate-y`: Tilt of the surface (default: `0deg`)
- `--tp-ripple-perspective`: Distance of the viewer in px, or `none` (default: `none`)
- `--tp-ripple-light`: Strength of the light on the rings, 0 to 1 (default: `0`)
- `--tp-ripple-light-angle`: Where the light comes from; `0deg` is the top, clockwise (default: `-45deg`)

**Example:** drops on water, each with its own timing.

```css
@property --drop-1 { syntax: '<number>'; inherits: true; initial-value: 0; }
@property --drop-2 { syntax: '<number>'; inherits: true; initial-value: 0; }

@keyframes drop-1 { to { --drop-1: 1; } }
@keyframes drop-2 { to { --drop-2: 1; } }

.pond {
  background-color: #0b4f6c;
  background-image: --tp-ripple();
  animation: drop-1 5s linear infinite, drop-2 6.5s -2s linear infinite;
  --tp-ripple-x: 30%, 70%;
  --tp-ripple-y: 60%, 40%;
  --tp-ripple-progress: var(--drop-1), var(--drop-2);
  --tp-ripple-radius: 320px;
  --tp-ripple-color: transparent;
  --tp-ripple-density: 12;
  --tp-ripple-wave-width: 24;
  --tp-ripple-trail: 0.45;
  --tp-ripple-fade: 1;
  --tp-ripple-light: 0.6;
  --tp-ripple-rotate-x: 62deg;
  --tp-ripple-perspective: 1200px;
}
```

There is no built-in animation: animate any property with CSS. For rings that never end, run the progress from `1` to `1 + 1 / density` with `linear` timing; the picture is the same at both ends.

**Tilt:** Only the surface is tilted, not the element, and a wave still starts exactly at its `x` and `y` on the element. A wave placed above the horizon is not drawn. A small perspective bends circles near the edges strongly; about the width of the element or more looks natural.

**Light:** It is drawn over the ring's own color. With `transparent` rings only the light shows, with soft edges like water.

**Cost:** The light takes most of the drawing time. It grows with the number of waves, the rings that are visible and their width, so use a short trail for many drops.

#### Rain

Creates an animated rain effect with customizable raindrops.

**Custom Properties:**
- `--tp-rain-color`: Color of the raindrops (default: `#4a90e2`)
- `--tp-rain-density`: Number of raindrops (default: `50`)
- `--tp-rain-angle`: Angle of rain in degrees, 90 is vertical (default: `75`)
- `--tp-rain-min-length`: Minimum length of raindrops in pixels (default: `10`)
- `--tp-rain-max-length`: Maximum length of raindrops in pixels (default: `30`)
- `--tp-rain-min-thickness`: Minimum thickness of raindrops (default: `1`)
- `--tp-rain-max-thickness`: Maximum thickness of raindrops (default: `2`)
- `--tp-rain-frame`: Animation frame from 0 to 1000 (default: `0`)

**Animated Example:**

```css
.rain-effect {
  background-image: --tp-rain();
  animation: --tp-rain-animation(1s);
  --tp-rain-color: #4a90e2;
  --tp-rain-density: 50;
  --tp-rain-angle: 75;
}
```

#### Mesh Gradient

A grid of colours whose points are pushed out of place, with the colours flowing smoothly between them along the bent grid lines. Colours are mixed in OKLab, so neighbours stay clean in between instead of turning grey.

**Custom Properties:**
- `--tp-mesh-gradient-colors`: Comma-separated colours of the grid points, row by row; `var()` and `color-mix()` work as items (default: 3 × 3 colours)
- `--tp-mesh-gradient-weights`: Comma-separated weights of the colours in the same order, 0.1 to 10; missing ones are `1` (default: `1`)
- `--tp-mesh-gradient-columns`: Colours per row, at least 2 (default: `3`)
- `--tp-mesh-gradient-warp`: How far the points leave the regular grid, 0 to 1 (default: `0.6`)
- `--tp-mesh-gradient-seed`: Seed of the point positions (default: `1`)
- `--tp-mesh-gradient-offset`: Moves the points around their place; `1` is one full turn (default: `0`)
- `--tp-mesh-gradient-step`: Height in px of the strips the mesh is painted with; larger is cheaper but coarser (default: `4`)

The number of rows follows from the number of colours and columns. If the last row is incomplete, the last colour fills it up. The border points only slide along their own edge, so the mesh always covers the whole element. A grid needs at least three columns and three rows to have a point that moves in both directions; with two rows and two columns nothing moves.

**Weights:** A colour with a higher weight than its neighbours looks larger: it takes up more of the way towards them, up to their points, which stay in place. Only the ratio between neighbours counts. The higher it is, the sharper the change next to the lighter colour; ratios up to about 4 stay soft.

```css
.hero {
  background-image: --tp-mesh-gradient();
  --tp-mesh-gradient-colors: #667eea, #764ba2, #f093fb, #4facfe, #ff9a9e, #fad0c4;
  --tp-mesh-gradient-weights: 1, 1, 3, 1, 0.5, 1;
}
```

**Example:**

```css
@keyframes mesh-drift {
  to { --tp-mesh-gradient-offset: 1; }
}

.hero {
  background-color: #8338ec;
  background-image: --tp-mesh-gradient();
  animation: mesh-drift 30s linear infinite;
  --tp-mesh-gradient-colors:
    #ff006e, #8338ec, #3a86ff,
    #ffbe0b, #fb5607, #06ffa5,
    #3a86ff, #ff006e, #8338ec;
  --tp-mesh-gradient-columns: 3;
}
```

There is no built-in animation: every property is registered with a type, so CSS animations and transitions interpolate it. `--tp-mesh-gradient-offset` loops seamlessly from `0` to `1` with `linear` timing. `--tp-mesh-gradient-colors` interpolates colour by colour when both ends have the same number of colours, otherwise it switches halfway. The same goes for `--tp-mesh-gradient-weights`, so write out every weight on both ends.

**Opaque:** The alpha of a colour is ignored. Use `opacity` or `mask-image` on the element to let something shine through.

**Cost:** The drawing cost grows with the element's height, the number of columns and a smaller `--tp-mesh-gradient-step`. For a large animated background, raise the step to `6` or `8` and prefer fewer columns.

#### PAL Gradient (Points And Lines)

Sharp creases that catch the light, like folded paper or layered glass. Points are scattered over the element and a line runs through each pair of neighbours. Every line is a crease: on one side its colour starts sharply and fades out.

**Custom Properties:**
- `--tp-pal-gradient-colors`: Comma-separated colours, the sheet first and then the creases, which take turns; give at least two (default: `#667eea, #764ba2, #f093fb, #4facfe`)
- `--tp-pal-gradient-lines`: Number of creases, at most 60 (default: `6`)
- `--tp-pal-gradient-seed`: Seed of the point positions (default: `4`)
- `--tp-pal-gradient-depth`: Strength of the colour at the crease, 0 to 1 (default: `0.7`)
- `--tp-pal-gradient-spread`: How far the colour reaches, as a fraction of the element's diagonal (default: `0.6`)
- `--tp-pal-gradient-drift`: How far the points move around their place, as a fraction of the element (default: `0.12`)
- `--tp-pal-gradient-offset`: Moves the points around their place; `1` is one full turn (default: `0`)
- `--tp-pal-gradient-blend`: Composite operation of the creases: `source-over`, `lighter`, `screen`, `multiply`, `overlay`, `soft-light` or `difference` (default: `source-over`)

**Example:**

```css
@keyframes fold {
  to { --tp-pal-gradient-offset: 1; }
}

.hero {
  background-color: #0b1a2e;
  background-image: --tp-pal-gradient();
  animation: fold 40s linear infinite;
  --tp-pal-gradient-colors: #0b1a2e, #1b6ca8, #420039, #d72638;
  --tp-pal-gradient-lines: 7;
}
```

There is no built-in animation: animate any property with CSS. `--tp-pal-gradient-offset` loops seamlessly from `0` to `1` with `linear` timing. A transparent first colour leaves the element's own background visible under the creases.

**Upgrading from the earlier PAL gradient:** the look is new, so check it by eye. The old one mixed blurred circles and full-size gradients, which washed out to white with its default settings; for soft, flowing colours use the [mesh gradient](#mesh-gradient) instead.

| Before | Now |
| --- | --- |
| `--tp-pal-gradient-color-1` … `-10` | `--tp-pal-gradient-colors: <list>` |
| `--tp-pal-gradient(#667eea, …)` | `--tp-pal-gradient()` with `--tp-pal-gradient-colors` |
| `--tp-pal-gradient-complexity` | `--tp-pal-gradient-lines` |
| `--tp-pal-gradient-composite-points`, `-composite-lines` | `--tp-pal-gradient-blend` |
| `--tp-pal-gradient-frame` (0 to 100) | `--tp-pal-gradient-offset` (0 to 1) |
| `animation: --tp-pal-gradient-animation(10s)` | your own `@keyframes` on `--tp-pal-gradient-offset` |

#### Plexus

Drifting dots that bounce off the element edges, joined by lines that fade in as two dots get closer (a "particle network" background).

**Custom Properties:**
- `--tp-plexus-dot-color`: Dot color (default: `#666666`)
- `--tp-plexus-line-color`: Line color (default: `#666666`)
- `--tp-plexus-density`: Area in px² per dot, lower means more dots (default: `10000`)
- `--tp-plexus-dot-size`: Dot diameter in px (default: `3.5`)
- `--tp-plexus-line-width`: Line width in px (default: `1`)
- `--tp-plexus-proximity`: Max distance in px for two dots to be joined (default: `100`)
- `--tp-plexus-max-laps`: Max edge-to-edge round trips per axis per animation cycle (default: `2`)
- `--tp-plexus-seed`: Seed for the dot layout (default: `1`)
- `--tp-plexus-frame`: Animation frame from 0 to 100 (default: `0`)

**Animated Example:**

```css
.hero {
  background-color: #0b1a2e;
  background-image: --tp-plexus();
  animation: --tp-plexus-animation(60s);
  --tp-plexus-dot-color: #eeeeee;
  --tp-plexus-line-color: #eeeeee;
}
```

Each dot makes a whole number of round trips per cycle, so the loop is seamless. The distance travelled scales with the element size, so larger elements need longer durations to keep a calm pace.

#### Ribbon

A twisting band of thin parallel strands along a smooth curve. Where the band turns edge-on the strands bunch together and cross over. The same model gives glowing threads (few strands, `lighter` blend on a dark background), an almost solid colour band (many thick strands) or fine hatching (a wide, flat band crossing a corner).

**Custom Properties:**
- `--tp-ribbon-colors`: Comma-separated colours, spread evenly along the ribbon from its first to its last point; `var()` and `color-mix()` work as items (default: `#f7a8b8, #c04cfd, #7b5cff`)
- `--tp-ribbon-path`: Centre-line points as `x y` pairs in fractions of the element, joined by a Catmull-Rom curve (default: `-0.05 0.75 0.35 0.62 0.65 0.45 1.05 0.35`)
- `--tp-ribbon-lines`: Number of strands, at most 400 (default: `60`)
- `--tp-ribbon-line-width`: Strand width in px; under 1px the strand is drawn 1px wide and fainter (default: `1`)
- `--tp-ribbon-width`: Band width as a fraction of the element's shorter side (default: `0.35`)
- `--tp-ribbon-taper`: Width at the end relative to the start (default: `1`)
- `--tp-ribbon-twist`: Half turns of the band along its length (default: `1`)
- `--tp-ribbon-skew`: Half turns the twist lags from one edge of the band to the other, so strands cross at different places (default: `0.3`)
- `--tp-ribbon-twist-offset`: Slides the twist along the ribbon; `1` is one full turn (default: `0`)
- `--tp-ribbon-wave`: Wave amplitude as a fraction of the shorter side (default: `0.04`)
- `--tp-ribbon-waves`: Wave count along the ribbon (default: `1`)
- `--tp-ribbon-wave-offset`: Slides the wave along the ribbon; `1` is one wavelength (default: `0`)
- `--tp-ribbon-shading`: How much darker the back face is, 0 to 1 (default: `0.6`)
- `--tp-ribbon-fade`: Fraction that fades out at each end of the ribbon (default: `0.15`)
- `--tp-ribbon-blend`: Composite operation of the strands: `source-over`, `lighter`, `screen`, `multiply`, `overlay` or `soft-light` (default: `source-over`)

The path and width are relative to the element, so the ribbon scales with it. Points outside `0…1` let the band leave the element.

**Animation:**

The ribbon has no built-in animation. Every property is registered with a type, so CSS animations and transitions interpolate any of them, each on its own timing. The two offsets loop seamlessly when animated from `0` to `1` with `linear` timing:

```css
@keyframes drift-wave {
  to { --tp-ribbon-wave-offset: 1; }
}

@keyframes drift-twist {
  to { --tp-ribbon-twist-offset: 1; }
}

.hero {
  background-color: #1c2742;
  background-image: --tp-ribbon();
  /* Unrelated durations: the motion never repeats exactly */
  animation: drift-wave 17s linear infinite, drift-twist 43s linear infinite;
  --tp-ribbon-colors: #f7a8b8, #b04cff, var(--brand-accent);
  --tp-ribbon-blend: lighter;
}
```

Animating `--tp-ribbon-twist` or `--tp-ribbon-wave` changes how much the band turns or waves; animating the offsets moves it.

**Lists:**

- `--tp-ribbon-colors` and `--tp-ribbon-path` interpolate item by item only when both ends of a keyframe pair (or a transition) have the same number of items. Otherwise the value switches halfway with no blend in between. Padding the shorter list is not neutral: a repeated colour takes a larger share of the ribbon, and a repeated point leaves a kink, so add a point the curve already passes through instead.
- There is no limit on the number of colours. Each colour gets a gradient stop of every strand, so past about a dozen colours each extra one adds drawing work.
- The path needs at least two points (four numbers); with fewer the default path is used. A trailing unpaired number is ignored.

**Cost:** Each strand is one stroke with its own gradient, so the drawing cost grows with `--tp-ribbon-lines`. For a solid-looking band, fewer thick strands look the same as many thin ones and are cheaper.

## Animating and Recipes

The mesh gradient, the PAL gradient and the ribbon have no built-in animation. Their properties are registered with a type, so plain CSS animates them. The examples below use the mesh gradient; each has a live version, and the PAL gradient its own, in the Storybook stories and on the docs site.

### Ways to animate

**Loop:** run the offset from `0` to `1` with `linear` timing; the end meets the start.

```css
@keyframes drift {
  to { --tp-mesh-gradient-offset: 1; }
}

.hero {
  background-image: --tp-mesh-gradient();
  animation: drift 30s linear infinite;
}
```

**Several at once:** give each property its own `@keyframes` and duration. With different durations the picture hardly ever repeats.

```css
@keyframes bend {
  from { --tp-mesh-gradient-warp: 0.4; }
  to { --tp-mesh-gradient-warp: 1; }
}

.lava {
  background-image: --tp-mesh-gradient();
  animation:
    drift 24s linear infinite,
    bend 9s ease-in-out infinite alternate;
}
```

**On hover:** a transition on the property itself.

```css
.button {
  background-image: --tp-mesh-gradient();
  --tp-mesh-gradient-columns: 2;
  --tp-mesh-gradient-colors: #4338ca, #be185d, #1d4ed8, #6d28d9;
  --tp-mesh-gradient-weights: 1, 0.3, 1, 1;
  transition: --tp-mesh-gradient-weights 0.5s;
}

.button:is(:hover, :focus-visible) {
  --tp-mesh-gradient-weights: 1, 10, 1, 1;
}
```

**With the scroll position:** `animation-timeline` replaces time, without JavaScript.

```css
.page {
  background-image: --tp-mesh-gradient();
  animation: drift linear;
  animation-timeline: scroll();
}
```

What each property does when it is animated:

| Property | Effect |
| --- | --- |
| `--tp-mesh-gradient-offset` | The colours flow around their places |
| `--tp-mesh-gradient-colors` | One palette blends into another |
| `--tp-mesh-gradient-weights` | Single colours grow and shrink |
| `--tp-mesh-gradient-warp` | A regular grid bends and straightens |
| `--tp-pal-gradient-offset` | The folds turn and slide |
| `--tp-pal-gradient-colors` | The sheet and the creases change colour |
| `--tp-pal-gradient-depth` | The folds appear in a flat sheet |
| `--tp-pal-gradient-spread` | The light widens from the creases |
| `--tp-pal-gradient-drift` | The folds move away from their places |

The `seed` of both jumps at random on every frame, and `columns`, `lines` and `blend` switch abruptly, so leave these still.

### Things to make

A paintlet is a normal CSS image, so it goes wherever a background does:

```css
/* Text */
.headline {
  color: transparent;
  background-image: --tp-mesh-gradient();
  background-clip: text;
}

/* Border */
.card {
  border: 4px solid transparent;
  background:
    linear-gradient(#111827, #111827) padding-box,
    --tp-mesh-gradient() border-box;
}

/* Two paintlets: folded glass over a mesh */
.glass {
  background-image: --tp-pal-gradient(), --tp-mesh-gradient();
  --tp-pal-gradient-colors: transparent, #ffffff, #1e1b4b;
  --tp-pal-gradient-depth: 0.4;
}

/* A different picture per person: <span class="avatar" data-seed="42"> */
.avatar {
  border-radius: 50%;
  background-image: --tp-mesh-gradient();
  --tp-mesh-gradient-seed: attr(data-seed type(<number>), 1);
}
```

### Good manners

- Stop large movements for people who ask for it:

  ```css
  @media (prefers-reduced-motion: reduce) {
    .hero { animation: none; }
  }
  ```

- An animated paintlet is painted again on every frame. Keep animated areas few, and raise `--tp-mesh-gradient-step` on large ones.
- Chrome does not run paint worklets inside links. Put the paintlet on an element next to or around the `<a>`, not in it.

## Strict Content-Security-Policy

By default a paintlet's worklet is serialized into a `blob:` URL and loaded with `CSS.paintWorklet.addModule()`. A page whose policy allows scripts only from its own origin (`script-src 'self'`, no `blob:`) blocks that, and the paintlet draws nothing. Serve the worklet files from the page's origin instead:

1. **Ship the worklet files.** The package contains one self-contained ES module per built-in paintlet (no imports), named after its paint name: `worklets/tp-check.js`, `worklets/tp-low-poly-mesh.js`, `worklets/tp-mesh-gradient.js`, `worklets/tp-pal-gradient.js`, `worklets/tp-plexus.js`, `worklets/tp-rain.js`, `worklets/tp-ribbon.js`, `worklets/tp-ripple.js`. Copy them into a folder your app serves with the package's `tp-paintlet` command, for example in a script that runs before the build:

   ```json
   {
     "scripts": {
       "prebuild": "tp-paintlet copy public/paintlets"
     }
   }
   ```

   `tp-paintlet copy <dir>` creates `<dir>` if missing and overwrites files of the same name, so the copies always match the installed version. It reads the `worklets` folder of the package it belongs to, whatever the working directory. Other files in `<dir>` are left alone (it may hold your own paintlets too), so a worklet that a later version no longer ships stays until you delete it. Give the copies a folder of their own and keep it out of version control.

2. **Declare the folder** in the page's `<head>`. The folder ends with `/` and is resolved against the document's base URL:

   ```html
   <meta name="tp-paintlet-worklets" content="/paintlets/">
   ```

3. **Import the paintlets as usual.** With the meta element on the page, each paintlet loads `<folder><paint name>.js` (e.g. `/paintlets/tp-low-poly-mesh.js`) instead of a `blob:` URL. Its custom properties, `--tp-*()` CSS functions and animations are registered the same way.

   ```ts
   import '@telperion/paintlet/low-poly-mesh';
   ```

**Caching.** The worklet file names carry no content hash: `tp-low-poly-mesh.js` keeps its name from one version to the next. Do not serve the folder as `immutable` or with a long `max-age`; serve it with `Cache-Control: no-cache` (or another policy that revalidates), so an upgrade of the package reaches browsers that loaded the old file.

With the meta element, every paintlet on the page loads from that folder, your own too. For your own paintlets, write the module with `paintletModuleSource()` at build time, or pass its URL to `registerPaintlet` as `moduleUrl`, which takes precedence over the meta element:

```ts
// build script (Node)
import { writeFile } from 'node:fs/promises';
import { paintletModuleSource } from '@telperion/paintlet/register';
import { MyPaintlet } from './my-paintlet';

await writeFile('public/paintlets/my-paintlet.js', paintletModuleSource('my-paintlet', MyPaintlet));
```

```ts
// app
import { registerPaintlet } from '@telperion/paintlet/register';

registerPaintlet({ name: 'my-paintlet', worklet: MyPaintlet, moduleUrl: '/paintlets/my-paintlet.js' });
```

A paint worklet is fetched as a script, so `script-src 'self'` covers it; no `blob:`, `'unsafe-eval'` or `'unsafe-inline'` is needed. Keep the worklet files and the package's JavaScript from the same version, e.g. by copying them from `node_modules` on every build.

### Angular

Angular rejects `assets` inputs outside the project root, so in a workspace whose `node_modules` sits higher up (a monorepo with hoisted dependencies) it cannot read the package's `worklets` folder directly. Copy the files into the project first and list that folder as an asset:

```json
// package.json of the app
{
  "scripts": {
    "prebuild": "tp-paintlet copy src/paintlets"
  }
}
```

```json
// angular.json, projects.<app>.architect.build.options
"assets": [
  { "glob": "*.js", "input": "src/paintlets", "output": "paintlets" }
]
```

```gitignore
# .gitignore
src/paintlets/
```

Run the same copy before `ng serve` and `ng test` if they need the worklets. The meta element stays the same, since the files are served from `/paintlets/`:

```html
<meta name="tp-paintlet-worklets" content="/paintlets/">
```

Where `node_modules` is inside the project, an asset entry can also read the package directly: `{ "glob": "*.js", "input": "node_modules/@telperion/paintlet/worklets", "output": "paintlets" }`. Either way, serve `/paintlets/` without `immutable` caching (see above).

## Browser Support

Paintlets need two browser features:

- the [CSS Paint API](https://caniuse.com/css-paint-api), which runs the worklets;
- CSS custom functions ([`@function`](https://developer.chrome.com/blog/new-in-chrome-139)), which provide `--tp-<name>()` and `--tp-<name>-animation()`.

Chrome has both since version 139, and so do Chromium browsers built on that version or later, such as Edge. Firefox and Safari do not support the Paint API, so nothing is drawn there. The package does not include a polyfill.

Give the element a `background-color` as a fallback; it stays visible where the paintlet is not drawn:

```css
.hero {
  background-color: #0b1a2e;
  background-image: --tp-plexus();
}
```

## Development

This library is part of the [Telperion](https://github.com/telperiontech/telperion) monorepo.

## Support this project

If this library helps you, please consider [sponsoring Telperion on GitHub](https://github.com/sponsors/telperiontech).

## License

MIT © [Telperion Technology](https://github.com/telperiontech)
