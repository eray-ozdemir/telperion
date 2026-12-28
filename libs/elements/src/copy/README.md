# `<tp-copy>`

A button that copies a text to the clipboard. After a successful copy its icon turns into a check
and the `copied` attribute is set for a moment.

```html
<tp-copy value="pnpm add @telperion/elements"></tp-copy>
<tp-copy value="bcn_..." label="Copy the token">Copy</tp-copy>
<tp-copy label="Copy the token"><code slot="value">bcn_...</code></tp-copy>
```

## Setup

```ts
import "@telperion/elements/copy";
```

It is also part of the root `@telperion/elements` import and of the all-in-one IIFE. Standalone
script:

```html
<script src="https://unpkg.com/@telperion/elements/iife/copy/index.js"></script>
```

`<tp-code copyable>` uses it for its copy button.

## Attributes / properties

| Attribute      | Property      | Type      | Default    | Description |
| -------------- | ------------- | --------- | ---------- | ----------- |
| `value`        | `value`       | `string`  | `""`       | The text to copy. Empty copies the text in `slot="value"`. |
| `label`        | `label`       | `string`  | `"Copy"`   | Accessible name and tooltip before copying. |
| `copied-label` | `copiedLabel` | `string`  | `"Copied"` | Accessible name and tooltip after a successful copy. |
| `duration`     | `duration`    | `number`  | `2000`     | How long the copied state lasts, in ms. |
| `disabled`     | `disabled`    | `boolean` | `false`    | Disables the button. |
| `copied`       | `copied`      | `boolean` | `false`    | Read-only, reflected. Set for `duration` ms after a successful copy. |

Method: `copy()` copies the text and resolves to whether it worked.

Copying uses the async Clipboard API, and `document.execCommand("copy")` where that is not
available (insecure contexts). `copyText(text)` is exported for the same copy without the element.

## Events

| Event     | `detail`                              | When |
| --------- | ------------------------------------- | ---- |
| `tp-copy` | `{ value: string; success: boolean }` | After each copy attempt (click or `copy()`). Bubbles and crosses shadow roots. |

## Slots

The default slot is an optional visible label, shown after the icon. Without it the button is the
icon alone, named by `label`.

`slot="value"` is optional text that is on the page and copied: a token, an address, a command. It
stands before the button and outside of it, so it is not part of the button's name or click area.

```html
<tp-copy label="Copy the address"><code slot="value">https://example.com/invite/42</code></tp-copy>
```

- The button copies the text as it is when it is pressed, without the whitespace around it. With a
  `value` attribute that is what is copied, e.g. the whole token next to a shortened one.
- One click on the text selects all of it, to copy it by hand.
- A long text without spaces wraps.

## Styling

The inner button has no look of its own: it fills the host and inherits font and color. Style the
host like any element (classes, utility CSS), and the success state with `tp-copy[copied]`.

```css
tp-copy.pill { padding: 0.4em 0.9em; border: 1px solid #c8ccd4; border-radius: 999px; }
tp-copy.pill[copied] { border-color: #2e9d5b; }
```

| Custom property           | Default                                 |
| ------------------------- | --------------------------------------- |
| `--tp-copy-success-color` | `--tp-color-success`, then `green`      |
| `--tp-copy-icon-size`     | `1.15em`                                |
| `--tp-copy-gap`           | `0.4em` (between the icon and the label, and between the shown value and the button) |

Parts: `button`, `icon`. With `slot="value"` the host holds the text and the button: style the button
alone with `::part(button)`.
