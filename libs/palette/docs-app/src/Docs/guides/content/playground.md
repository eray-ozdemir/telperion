<!-- demo: palette -->

## What you see

Everything here is computed in your browser by [`ThemePalette`](/palette/theme-palette), the TypeScript side of the library. It gives the same colours as the Sass mixins.

- **Shades** are the base colour mixed in OKLab with white below 500 and with black above it. `neutral` runs from white to black. The number under a shade is the contrast of the text on it.
- **Text** on a shade is black or white, whichever contrasts more. [`text-auto`](/palette/guides/tailwind) picks the same one in CSS.
- **Dark** shows the shades with black and white swapped, so a high shade is always near the text colour. Without the swap, the shades are the same in both schemes; see [light and dark](/palette/guides/light-and-dark).

Try a softer black, such as `#333333`. Mid tones then drop below 4.5 even with the better of the two text colours. A [contrast test](/palette/guides/contrast-tests) finds these pairs before your users do.
