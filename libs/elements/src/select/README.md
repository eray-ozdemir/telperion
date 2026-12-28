# `<tp-select>`

Framework-agnostic, form-associated selectbox built on top of [`<tp-popover>`](../popover/README.md).

**It is not a styled copy of the native `<select>`.** A native `<select>` holds only `<option>`s. A `<tp-select>` holds any HTML: wrappers, headings, separators, icons, links and buttons sit between its `<tp-option>`s, and the whole panel (`slot="popover"`) or the whole control, the closed part (`slot="control"`: a search field, chips, icons), can be replaced. The `<tp-option>`s keep the selection, the form value and validation wherever they are. Reach for it for every picker in an app, including the ones with extras in the list: an organization switcher with a "Create organization" link, a grouped list, a list with a footer. See [What goes in the panel](#what-goes-in-the-panel).

Single-select by default; switches to multi-select with FIFO eviction via the `max` attribute. Selection state is signal-backed (via [`@lit-labs/signals`](https://www.npmjs.com/package/@lit-labs/signals)), so it stays reactive across nested shadow DOM boundaries through [`@lit/context`](https://lit.dev/docs/data/context/). The selected-option highlight color is driven by the shared shade-mixer palette — set `color` and `shade` to retheme the control with the same tokens used by `<tp-button>` and any other `ShadeMixerLitElement`-based element.

## Highlights

- Form-associated custom element — full `<form>` integration via `ElementInternals` (`name`, `disabled`, `required`, `formResetCallback`, `formStateRestoreCallback`, `validity`).
- Single- or multi-select via the `max` attribute (`1` by default; any positive integer; or the literal `infinite`).
- Value-based selection: the selected `values` are the chosen ones that a registered `<tp-option>` carries — see [How selection works](#how-selection-works).
- FIFO eviction when a new selection would exceed `max`; auto-trims when `max` is shrunk.
- Lower-bound floor via the `min` attribute — user-driven deselection is ignored once the selection size hits `min`.
- Auto-closes the popover when a new selection fills the quota; stays open while accumulating in multi-select.
- Palette-driven highlight color via the shared shade-mixer mixin — `color` (`primary`, `secondary`, …), `shade` (`0`–`1000`), and the auto-derived `mixer` tint the selected option (`--tp-select-selection-color`).
- Framed default look (full-width control, panel at least as wide as the control, background, border, radius, shadow), every value a `--tp-select-*` variable in `@layer base` — see [CSS custom properties](#css-custom-properties).
- Any HTML among the options: wrappers, headings, separators, links and buttons; `<tp-option>`s can sit at any depth.
- Composable through three slots:
  - `slot="control"` — replace the control (the closed part), interactive content included; `toggle-on` and `anchor` say which clicks open the panel and what it is placed against.
  - `slot="popover"` — replace the panel rendering while keeping `<tp-option>` children registered in the select context.
  - default slot — projects `<tp-option>` children into the popover.
- Live state for frameworks: `options`, `values`, `selectedOptions`, `activeOption` (writable) and `open` (writable), each with an event — see [Building on `<tp-select>`](#building-on-tp-select).
- `<tp-selected-content>` — drop-in mirror of the current selection, usable anywhere in the descendant composed tree (works across shadow boundaries).
- Light, signal-driven re-rendering via `withSignals` of `@telperion/lit-kit` — no manual change listeners.
- Accessible: the WAI-ARIA APG [select-only combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/) pattern, full keyboard support with type-ahead, named by `<label>` / `aria-label` / `aria-labelledby`, and checked with axe-core — see [Accessibility](#accessibility).
- Angular: `ngModel` / `formControl` through `SelectValueAccessorDirective` from [`@telperion/ng-pack/forms`](../../../ng-pack/forms/README.md#selectvalueaccessordirective) — see [Angular forms](#angular-forms).

## What goes in the panel

The panel shows the select's children (the default slot), so it shows whatever HTML you put there, in your layout:

- **`<tp-option>`s anywhere in the subtree.** An option finds its select through `@lit/context`, so it may sit inside wrappers, framework components or shadow roots. It is selectable, reached by the keyboard and submitted with the form, wherever it is.
- **Content that is not an option.** Headings, separators, help text, images: they are shown as written and are never selected.
- **Actions: links and buttons.** Write them as plain `<a href>` / `<button>`, next to the options. A click runs them (a press on them keeps the focus they take) and does not change the selection. They are not `<tp-option>`s: an option is a value of the field, an action is not.

```html
<!-- An organization switcher: the options are the organizations, the link is an action. -->
<tp-select name="organization" aria-label="Organization" value="telperion">
  <tp-option value="telperion">Telperion</tp-option>
  <tp-option value="acme">Acme Corp</tp-option>
  <hr>
  <a href="/organizations/new">+ Create organization</a>
</tp-select>
```

```html
<!-- Groups: wrappers and headings around the options. -->
<tp-select name="city" aria-label="City">
  <div class="group">
    <strong>Aegean</strong>
    <tp-option value="izmir">İzmir</tp-option>
    <tp-option value="mugla">Muğla</tp-option>
  </div>
  <div class="group">
    <strong>Central Anatolia</strong>
    <tp-option value="ankara">Ankara</tp-option>
  </div>
</tp-select>
```

**The value is the thing chosen, not a route.** In a switcher the value is the organization's id, and navigation follows the `change` event (`userInitiated` tells the user's pick from a programmatic one). Do not model actions as `<tp-option>`s whose value is a URL: they would become the field's value, and the control would show them as selected.

**Replacing the panel.** Put an element with `slot="popover"` in the select to draw the whole panel yourself: a search field, categories, a list your framework renders in windows (a virtual list). The `<tp-option>`s outside it stay registered (selection, the keyboard, form value and validation keep working) but are no longer shown; see [Building on `<tp-select>`](#building-on-tp-select).

**Replacing the control.** `slot="control"` replaces what the closed select shows; put [`<tp-selected-content>`](#tp-selected-content) in it to keep a live label. It may hold interactive content (a search input, a clear button); see [Custom control](#custom-control).

**Keyboard and focus.** The arrow keys move the active option over the `<tp-option>`s; `Tab` moves the focus on as usual, to the links and buttons of an open panel too, and the panel closes once the focus leaves the select. An action does not close the panel by itself: call `hidePopover()` (or set `open = false`) in its handler when the page stays.

**Accessibility of what you add.** The default panel is a `role="listbox"`, which holds options only: assistive technologies may not announce other content in it well, and you own the accessibility of what you add.

## Members

- `<tp-select>` — the select element itself.
- `<tp-option>` — a single selectable item.
- `<tp-selected-content>` — mirrors the current selection (used as the control label by default).

## `<tp-select>`

### Attributes

| Attribute     | Type / values                       | Default            | Description                                                                                                                                       |
| ------------- | ----------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`       | comma-separated string              | `""`               | The selected values, comma-joined. Writing it selects those values; a value no `<tp-option>` carries is kept and counts once one does. Values must not contain commas. |
| `placeholder` | string                              | `Select an option` | Text shown by `<tp-selected-content>` when nothing is selected.                                                                                   |
| `max`         | positive integer \| `infinite`      | `1`                | `1` = single-select. Any positive integer = multi-select with FIFO eviction at the cap. `infinite` = unbounded (serialised back as `"infinite"`). |
| `min`         | non-negative integer                | `0`                | Minimum number of options that must stay selected. While the current selection is at or below `min`, the user's deselection (a click or key press on a selected option) is ignored. Code (`values`, `value`, `deselect()`) and options leaving the DOM are not policed. |
| `name`        | string                              | _(none)_           | Form field name.                                                                                                                                  |
| `disabled`    | boolean                             | `false`            | Non-interactive; excluded from form submission.                                                                                                   |
| `required`    | boolean                             | `false`            | Empty selection sets `valueMissing`.                                                                                                              |
| `open`        | boolean                             | `false`            | Whether the panel is open. Writing it opens or closes the panel.                                                                                  |
| `toggle-on`   | CSS selector \| `none`              | _(the control)_    | Which clicks in the control open and close the panel. By default a click anywhere in the control does. Going up from the clicked element, the first element that matches the selector or is interactive (a button, an input, a link, …) decides, so a button in the control does its own job. `none`: clicks never toggle (code and the keyboard still do). |
| `anchor`      | CSS selector                        | _(the control)_    | The element of a custom control the panel is placed against (e.g. `.field`).                                                                      |
| `position`    | `<tp-popover>` position syntax      | `start to start / bottom` | Placement of the panel against its anchor; see [`<tp-popover>`](../popover/README.md).                                                     |
| `color`       | `contrast` \| `primary` \| `secondary` \| `tertiary` \| `quaternary` \| `success` \| `danger` \| `warning` \| `neutral` \| custom token | `contrast` | Palette token (inherited from `ShadeMixerLitElement`). Drives the selected-option highlight color and its contrast text color. |
| `shade`       | `0`&ndash;`1000`                    | `500`              | Lighten/darken the resolved `color`. `500` is the base; lower mixes white, higher mixes black. Inherited from `ShadeMixerLitElement`.            |
| `mixer`       | `none` \| `black` \| `white`        | `none`             | Read-only output, derived from `shade`. Inherited from `ShadeMixerLitElement`.                                                                    |

`color`, `shade`, and `mixer` are inherited from [`ShadeMixerLitElement`](../utils/shade-mixer-lit-element.ts) and behave the same way as on [`<tp-button>`](../button/README.md#theming) — override any palette token at `:root` (or any ancestor) to retheme every shade-mixer-aware element underneath.

### Slots

| Slot          | Purpose                                                                                                                                                                                                                                            |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `control`     | Replaces the whole control (the closed part). Embed `<tp-selected-content>` inside if you still want a live label. It may be interactive (a search input, buttons); the select then gives the control wrapper no role, and you write the ARIA of your elements — see [Custom control](#custom-control). |
| `indicator`   | Replaces the default open/close caret (`▾`) shown inside the default control. Rotated 180° while the select is `open`.                                                                                                                              |
| `popover`     | Replaces the default rendering of the host's children inside the panel. The `<tp-option>` children remain registered in the select context (so they keep driving selection / validation / form submission) — they just aren't displayed any more. |
| `placeholder` | Replaces the default placeholder span shown by `<tp-selected-content>` when no option is selected. Forwarded by the light-DOM `<slot name="placeholder">` that `<tp-selected-content>` renders, so any direct child of `<tp-select>` carrying `slot="placeholder"` lands here (icon + text, custom markup, …). |
| _default_     | The `<tp-option>` items projected into the popover by default.                                                                                                                                                                                     |

### CSS Parts

All parts below sit inside `<tp-select>`'s shadow root, so they're styled with `tp-select::part(…)`. The last two come from the default `<tp-selected-content>` — they're exposed through this element only because `<tp-selected-content>` is light-DOM and is rendered inside the select's shadow root by default.

| Part                          | Element                                                                                            |
| ----------------------------- | -------------------------------------------------------------------------------------------------- |
| `control`                     | The control wrapper, around the default or the slotted control.                                    |
| `indicator`                   | The default open/close caret (`▾`); rotates 180° while `open`. Suppressed when the `indicator` slot is filled. |
| `popover`                     | The inner `<tp-popover>` panel.                                                                    |
| `selected-content`            | The default `<tp-selected-content>` rendered inside the default control.                           |
| `placeholder`                 | The `<span>` rendered by the default `<tp-selected-content>` when no option is selected.           |
| `selected-content-option`     | Each cloned `<tp-option>` mirrored by the default `<tp-selected-content>`.                         |

### CSS custom properties

Every value of the default look is a `--tp-select-*` custom property. None is declared by the element: each is read with its default as the fallback, so you can set it on the select itself or on any ancestor (`:root`, a theme wrapper, …). Defaults come from the shared palette (`--tp-color-white`, `--tp-color-contrast`, `--tp-color-black`), so re-theming the palette re-themes the select too.

**Control** (the default one; a slotted control brings its own look)

| Property                              | Default                     | Description                                                                 |
| ------------------------------------- | --------------------------- | --------------------------------------------------------------------------- |
| `--tp-select-control-background`      | `var(--tp-color-white)`     | Background of the control (`::part(control)`). It fills the host's width.   |
| `--tp-select-control-padding`         | `0.25em 0.5em`              | Padding of the control.                                                     |

**Panel** (`::part(popover)`)

| Property                              | Default                                                                         | Description                                                                                             |
| ------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `--tp-select-panel-background`        | `var(--tp-color-white)`                                                         | Panel background.                                                                                       |
| `--tp-select-panel-text-color`        | `var(--tp-color-contrast)`                                                      | Text color inside the panel.                                                                            |
| `--tp-select-panel-border`            | `1px solid color-mix(in oklab, var(--tp-color-contrast) 20%, transparent)`      | Panel border (the `border` shorthand).                                                                  |
| `--tp-select-panel-radius`            | `0.375em`                                                                       | Panel corner radius.                                                                                    |
| `--tp-select-panel-shadow`            | `0 0.25em 0.75em color-mix(in oklab, var(--tp-color-black) 15%, transparent)`   | Panel `box-shadow`. `none` removes it.                                                                  |
| `--tp-select-panel-padding`           | `0.25em 0`                                                                      | Padding around the option list.                                                                         |
| `--tp-select-panel-gap`               | `0.25em`                                                                        | Space between the anchor and the panel (`margin-block`).                                                |
| `--tp-select-panel-min-width`         | `var(--tp-popover-anchor-width)` (the anchor's width)                           | Minimum panel width. The panel grows past it for longer options.                                        |
| `--tp-select-panel-max-height`        | `20em`                                                                          | Maximum panel height; the list scrolls beyond it.                                                       |

**Options**

| Property                                  | Default                                                                      | Description                                                                                                                              |
| ----------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `--tp-select-option-color`                | `transparent`                                                                | Background of each `<tp-option>`. Transparent, so the panel background shows through.                                                    |
| `--tp-select-option-padding`              | `0.25em 0.5em`                                                               | Padding of each `<tp-option>`.                                                                                                           |
| `--tp-select-selection-color`             | `color-mix(in oklab, var(--tp-calc-element-color) var(--tp-select-selection-percent), transparent)` | Background of the selected option(s). Derived from `color` + `shade`; set it to bypass the math.                   |
| `--tp-select-selection-percent`           | `15%`                                                                        | How strong the selection tint is: `100%` is the solid `color`.                                                                           |
| `--tp-select-selection-contrast-color`    | `currentColor`                                                               | Text color of the selected option(s). Set `var(--tp-calc-contrast-color)` for a solid selection (see below).                            |
| `--tp-select-highlight-color`             | `var(--tp-color-contrast)`                                                   | Color blended into an option on hover / press.                                                                                           |
| `--tp-select-highlight-percent`           | `10%`                                                                        | Hover / press blend strength applied to both unselected and selected options (hover only on devices that can hover).                    |
| `--tp-select-active-outline-color`        | `currentColor`                                                               | Outline of the option the keyboard points at, shown only while the keyboard drives the list (`tp-option[data-active-visible]`).        |
| `--tp-select-disabled-color`              | `#6d6d6d`                                                                    | Text color of a `disabled` option.                                                                                                       |

**Why a tint, not a solid bar.** `color` defaults to `contrast` like every shade-mixer element, and `--tp-color-contrast` is black by default, so a solid selection was a black bar. The selected option is now the `color` faded to 15% over the panel: light gray by default, light blue with `color="primary"`, and still readable with the panel's own text color. The tint is see-through, so it also works on a dark panel background.

#### Overriding

All default styles sit in `@layer base`, so any unlayered rule of yours wins without `!important`: variables, `::part()` rules and plain `tp-option` rules alike.

```css
/* Theme every select at once */
:root {
  --tp-select-panel-background: #1f2937;
  --tp-select-panel-text-color: #f9fafb;
  --tp-select-panel-border: 1px solid #374151;
  --tp-select-panel-radius: 0.5rem;
  --tp-select-panel-max-height: 16rem;
}

/* Or style the parts directly */
tp-select.compact::part(popover) {
  box-shadow: none;
  padding: 0;
}

tp-select.compact tp-option {
  padding: 0.125rem 0.375rem;
}

/* The solid selection of earlier versions */
tp-select.solid {
  --tp-select-selection-percent: 100%;
  --tp-select-selection-contrast-color: var(--tp-calc-contrast-color);
}
```

The element also inherits the full set of palette tokens from `ShadeMixerLitElement` (`--tp-color-primary`, `--tp-color-success`, &hellip;), which can be overridden globally to re-theme every shade-mixer element at once. See the [theming notes on `<tp-button>`](../button/README.md#theming) &mdash; the same overrides apply here.

### Public API

| Member                                       | Description                                                                                  |
| -------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `values: readonly string[]`                  | The selected values, in selection order. Writing it selects those values (see [How selection works](#how-selection-works)). The primary API. |
| `value: string`                              | The same, comma-joined; also the `value` attribute.                                          |
| `selectedOptions: readonly OptionElement[]`  | The options whose value is selected (two options with one value are both selected).          |
| `select(value)` / `deselect(value)` / `toggle(value)` | Select or deselect a value. `select()` first drops chosen values no option carries, then the oldest beyond `max`. `deselect()` is not guarded by `min`. |
| `options: readonly OptionElement[]`          | Every registered `<tp-option>`, in document order, shown or not. `tp-options-change` tells its changes. |
| `activeOption: OptionElement \| null`        | The option the keyboard points at while open. Writable, to move it your own way; `tp-active-option-change` tells its changes. |
| `open: boolean`                              | Whether the panel is open; writable. `toggle` tells its changes.                             |
| `togglePopover(force?)`                      | Open / close / toggle the dropdown popover. Overrides the native [`HTMLElement.togglePopover`](https://developer.mozilla.org/docs/Web/API/HTMLElement/togglePopover) and delegates to the inner `<tp-popover>` (the host element itself is not the popover). Pass `true` / `false` (or `{ force }`) to force a state, or omit to toggle. Returns the resulting open state. |
| `showPopover(options?)`                      | Open the dropdown popover. Overrides the native [`HTMLElement.showPopover`](https://developer.mozilla.org/docs/Web/API/HTMLElement/showPopover) and delegates to the inner `<tp-popover>`. |
| `hidePopover()`                              | Close the dropdown popover. Overrides the native [`HTMLElement.hidePopover`](https://developer.mozilla.org/docs/Web/API/HTMLElement/hidePopover) and delegates to the inner `<tp-popover>`. |
| `internals` / `form` / `validity` / …        | Standard form-associated surface from `ElementInternals`.                                    |
| `checkValidity()` / `reportValidity()`       | Standard form validity helpers.                                                              |

### Events

| Event    | Type                 | Description                                                                                                                                                            |
| -------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `change` | `SelectChangeEvent`  | Dispatched whenever the selected values change: a pick, a write, and an option of a selected value leaving the DOM. Bubbles, **not** composed (mirrors the native `<select>` `change` event). Not fired on initial mount or when the selection is re-set to the same value. |
| `toggle` | `ToggleEvent`        | Dispatched on the host when the listbox opens or closes (`newState` is `"open"` / `"closed"`), like the native popover `toggle` event. Does not bubble. |
| `tp-options-change` | `Event`   | The registered options changed: added, removed, moved, or a value, label or `disabled` changed. Read `options`. Does not bubble. |
| `tp-active-option-change` | `Event` | `activeOption` changed. Does not bubble.                                                                                                      |

`SelectChangeEvent extends Event` and exposes:

| Property          | Type                       | Description                                                       |
| ----------------- | -------------------------- | ----------------------------------------------------------------- |
| `values`          | `readonly string[]`        | The selected values (same as `tp-select.values`).                 |
| `value`           | `string`                   | The same, comma-joined (same as `tp-select.value`).               |
| `added`           | `readonly string[]`        | Values selected since the previous `change`.                      |
| `removed`         | `readonly string[]`        | Values no longer selected since the previous `change`.            |
| `selectedOptions` | `readonly OptionElement[]` | Snapshot of the currently selected `<tp-option>` elements.        |
| `userInitiated`   | `boolean`                  | `true` when the user picked by mouse or keyboard; `false` when code changed the selection (`values`, `value`, `select()`, a form reset, an option leaving the DOM, …). A native `<select>` fires `change` only for the former, so form bindings report only those. |

```ts
import { SelectChangeEvent } from '@telperion/elements/select';

select.addEventListener('change', e => {
  if (e instanceof SelectChangeEvent && e.userInitiated) {
    console.log(e.values, e.added, e.removed);
  }
});
```

### Form integration

- `max === 1` → submits a single string (the value of the selected option).
- `max > 1` → submits a `FormData` with one entry per selected value under `name`, matching the wire format of native `<select multiple>`.
- `required` + empty selection → sets `valueMissing` with a friendly message.
- `formResetCallback` restores the values written when the select connected, also those whose options came later.
- `formStateRestoreCallback` accepts strings and `FormData`.
- Only values that a registered option carries are submitted and count for `required`.

### How selection works

The select keeps the values you write or the user picks (the *chosen* values), and reports as selected the ones a registered `<tp-option>` carries:

**`values` = chosen values ∩ values of the registered `<tp-option>`s**

You decide which values are valid by what you keep in the DOM; there is no mode to set.

- **Options that load later.** Write `values` (or the `value` attribute) before the options exist: the value stays empty until options with those values register, then they are selected.
- **An option deleted on the backend.** Remove its `<tp-option>`: its value is no longer selected, and `change` fires with `removed` and `userInitiated: false`.
- **Re-rendering.** A framework that removes and re-adds the options (new elements with the same values) keeps the selection; within one task nothing even changes. The selection is stored as values, not as elements.
- **Free text** (a tag the user types). Add a `<tp-option>` for it, then select its value.
- **Duplicates.** Two options with the same value are both selected.

`max` keeps the newest values: on a pick, chosen values no option carries are dropped first, then the oldest one (first in, first out). Commas are not allowed in values (the `value` attribute and the form state are comma-joined).

### Custom control

`slot="control"` replaces the closed part. It may hold anything, interactive content included:

```html
<tp-select name="city" toggle-on="none" anchor=".field">
  <div slot="control" class="field">
    <tp-selected-content></tp-selected-content>
    <input aria-label="City" role="combobox" placeholder="Search a city">
    <button type="button" class="clear">×</button>
  </div>
  <tp-option value="istanbul">Istanbul</tp-option>
  <tp-option value="izmir">Izmir</tp-option>
</tp-select>
```

- **Opening.** `toggle-on` says which clicks open and close the panel: by default a click anywhere in the control; `.arrow` only the arrow; `none` never (open it yourself, e.g. `open = true` on `focusin` or `input`). Going up from the clicked element, the first element that matches or is interactive decides, so the clear button above does not open the panel.
- **Placement.** The panel is placed against the control; `anchor` points at another element in it, and `position` sets the placement. An anchor in the light DOM is placed by script (CSS anchor names do not reach across shadow roots), the control by CSS.
- **Keyboard.** Keys are listened on the select, so they work from your input: the arrows open the panel and move the active option, `Enter` picks it, `Escape` closes. In a text field, the keys that type (characters, `Space`, `Home` / `End`, and `Enter` while closed) are left to it. On a button or link, `Enter` and `Space` are its own. A key you handle with `preventDefault()` (on your element, or on the select in the capture phase) is left alone: define your own keys that way.
- **Accessibility.** The select gives the control wrapper no role. Your focusable element is the combobox: give it its role and states. A `<label for>` pointing at the select does not reach a slotted element (`delegatesFocus` does not delegate to light-DOM elements): point your label at your own element.

### Building on `<tp-select>`

A complex picker — a virtual list of 100 000 options, categories, search results, chips — is built in your framework on the select's live state. Every `<tp-option>` stays in the DOM and registered; options that are not slotted anywhere are not rendered, so they cost no layout. With a `slot="popover"` element you draw the panel from:

| State          | Changes told by           |
| -------------- | ------------------------- |
| `options`      | `tp-options-change`       |
| `values`, `selectedOptions` | `change`     |
| `activeOption` | `tp-active-option-change` |
| `open`         | `toggle`                  |

and act through `select()` / `deselect()` / `toggle()`, `values`, `activeOption` and `open`. Each option has a `label` (its `label` attribute, else `aria-label`, else its text) for searching. The *Search with categories* story shows a search field as the control and a panel that lists the matching categories, then the options of one, with its own arrow keys over the options shown.

The select gives a custom panel no `listbox` role: write the ARIA of your own elements (your combobox points at your list with `aria-controls`). Option elements cannot be shown somewhere else without moving or cloning them (a slot takes only its host's children), so draw your own elements for them.

### Accessibility

`<tp-select>` follows the WAI-ARIA APG [select-only combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/) pattern.

| Element                     | Role and states                                                                                                                                           |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Default control (`part="control"`) | `role="combobox"`, `aria-haspopup="listbox"`, `aria-expanded`, `aria-controls` (the listbox), `aria-activedescendant` while open, `aria-disabled`, `aria-required`. Focusable (`tabindex="0"`), unless `disabled`. A slotted control gets none of these. |
| Default panel (`part="popover"`) | `role="listbox"`, `aria-multiselectable="true"` when `max > 1`. A `slot="popover"` panel gets none of these.                                       |
| `<tp-option>`               | `role="option"`, `aria-selected`, `aria-disabled` — set through `ElementInternals`. The active option matches `tp-option:state(active)` (Safari 17.4+) and `tp-option[data-active]`; while the keyboard drives the list it also matches `tp-option:state(active-visible)` and `tp-option[data-active-visible]`. |

Everything except the option roles lives in the shadow root, so none of it lands on attributes you set yourself. The select writes ARIA only on what it renders itself: on a custom control or panel, you write it. `<tp-option>` also gets a `role="option"` attribute when it has no `role` of its own, because axe-core (4.10) does not read roles from `ElementInternals` and would otherwise report a listbox without options.

**Keyboard.** Focus stays on the combobox; the active option is pointed at through `aria-activedescendant`. Keys are listened on the select itself, so they also come from a [custom control](#custom-control); a key whose event is `defaultPrevented` is left alone.

| Key                                   | Closed                                     | Open                                                                                      |
| ------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `Enter`, `Space`                      | Opens on the selected (or first) option    | Picks the active option. Single-select: selects it and closes. Multi-select: toggles it (closes once the selection reaches `max`). |
| `ArrowDown`, `Alt+ArrowDown`, `ArrowUp` | Opens on the selected (or first) option  | `ArrowDown` / `ArrowUp` move the active option (no wrap). `Alt+ArrowUp` picks it (single-select) and closes. |
| `Home`, `End`                         | Opens on the first / last option           | Moves to the first / last option.                                                         |
| `Escape`                              | —                                          | Closes without picking; focus stays on the combobox.                                      |
| `Tab`                                 | Focus moves on                             | Focus moves on (to links and buttons in the panel too); the panel closes once the focus leaves the select. |
| Printable characters                  | Opens on the first match                   | Type-ahead: moves to the next option whose label starts with the typed text (500 ms window; `Space` extends the query while typing; repeating one character cycles through its matches). |

`disabled` options are skipped by the keyboard and cannot be picked. Clicking an option keeps focus on the combobox.

**Active option outline.** Like `:focus-visible`, the active option is outlined only while the keyboard drives the list. Opening it by mouse or touch shows no outline (the active option is still set, so `aria-activedescendant` points at the selected option); the first key press on the combobox (opening it with `Enter` / `Space` / `ArrowDown`, moving, type-ahead) shows it, and a pointer press or hover over the list hides it again. Style `tp-option[data-active-visible]` (or `:state(active-visible)`) to change the indicator; `tp-option[data-active]` marks the active option whatever moved it.

**Labelling.** The combobox (and the listbox) take their name from, in order:

1. `aria-labelledby` on `<tp-select>`,
2. `aria-label` on `<tp-select>`,
3. a `<label for="…">` pointing at it, or a `<label>` wrapping it (`ElementInternals.labels`; the options' text is left out).

`aria-describedby` on `<tp-select>` reaches the combobox too. Clicking the `<label>` focuses the combobox. The name is set as text (`aria-label` inside the shadow root) so that checkers which do not follow element references across shadow roots see it.

```html
<label for="camera">Camera</label>
<tp-select id="camera" name="camera">…</tp-select>

<label>Camera <tp-select name="camera">…</tp-select></label>

<tp-select name="camera" aria-label="Camera">…</tp-select>
```

### Angular forms

[`@telperion/ng-pack/forms`](../../../ng-pack/forms/README.md#selectvalueaccessordirective) has a `ControlValueAccessor` for `<tp-select>` (`SelectValueAccessorDirective`), so it works with `ngModel`, `formControl` and `formControlName`. With [`<tui-field>`](../../../ng-ui/form/field/README.md) from `@telperion/ng-ui`, the field shows its required marker, errors and focus ring:

```html
<tui-field label="Camera">
  <tp-select name="camera" [ngModel]="selected" (ngModelChange)="pick($event)" required>
    @for (camera of cameras(); track camera.deviceId) {
      <tp-option [value]="camera.deviceId">{{ camera.label }}</tp-option>
    }
  </tp-select>
</tui-field>
```

For values that are not strings (`true`/`false`, objects), give the options `[ngValue]` with `SelectOptionDirective` of the same entry point: the form gets the picked option's `ngValue`.

`<tui-field>` (ng-ui 1.8+) names the `<tp-select>` by its label: the select gets `aria-labelledby` pointing at the field's legend and forwards it to its combobox.

## `<tp-option>`

### Attributes

| Attribute  | Type    | Description                                                                                  |
| ---------- | ------- | -------------------------------------------------------------------------------------------- |
| `value`    | string  | The submitted value when this option is selected. No commas.                                 |
| `label`    | string  | The text that stands for the option in type-ahead and searches, where its content does not do. |
| `selected` | boolean | Reflects current selection state. **Read-only** — driven by the host, do not set manually.   |
| `disabled` | boolean | The option cannot be picked, and keyboard navigation skips it.                               |
| `aria-label` | string | The option's name, instead of its text. Give an option without visible text (an icon) an `aria-label` rather than visually hidden text: page CSS does not reach the copy in the control. |
| `data-active` | boolean | The option the combobox points at (`aria-activedescendant`) while the list is open. **Read-only.** |
| `data-active-visible` | boolean | The active option while the keyboard drives the list, so it is outlined (like `:focus-visible`). **Read-only.** |

`label` (read-only property) is the option's text for type-ahead and searching: the `label` attribute, else `aria-label`, else its text content, with white space collapsed. `selected` (read-only property) tells whether its value is selected.

`internals` exposes the option's `ElementInternals` (role, `aria-selected`, `aria-disabled`, the `active` and `active-visible` custom states).

### Slots

| Slot      | Purpose                       |
| --------- | ----------------------------- |
| _default_ | Visible label for the option. |

`<tp-option>` discovers its host `<tp-select>` via `@lit/context`, so it can live anywhere in the descendant composed tree — including across shadow DOM boundaries.

## `<tp-selected-content>`

A lightweight, light-DOM mirror of the host's current selection. Falls back to the host's `placeholder` when no option is selected. Selected `<tp-option>`s are deeply cloned and projected into this element's light DOM; the clones are inert (they do not register back) and carry `part="selected-content-option"`. A clone has no role, unless its option has an `aria-label`: then it is `role="img"` with that label, so the combobox's value is the option's name. `<tp-icon>`s in a clone draw in the host's shadow root too (they bring their styles and symbols with them), but your page's own CSS does not reach a clone there. The placeholder fallback is wrapped in `<span part="placeholder">` and lives inside a `<slot name="placeholder">` — see below.

Use it as a drop-in label inside a custom `slot="control"`, or anywhere outside the control (e.g. as a live status line).

### Slots

| Slot          | Purpose                                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `placeholder` | Replaces the default placeholder span shown when the host has no selection. Defaults to `<span part="placeholder">{placeholder}</span>`. |

Because this element renders into its own light DOM, the `<slot name="placeholder">` it emits ends up sitting inside its host's shadow root. When the host is `<tp-select>` (the default arrangement), that means a `slot="placeholder"` child of the `<tp-select>` is what fills it — see the `placeholder` slot of `<tp-select>` above.

The `part` attributes on the rendered nodes only become real Shadow Parts when this element lives inside another shadow root — which is what happens by default inside `<tp-select>`, where they surface as the [`placeholder`](#css-parts) and [`selected-content-option`](#css-parts) parts of `<tp-select>`. When used standalone in light DOM, those `part` attributes are inert; style the rendered content directly with descendant selectors instead.

## Examples

### Single-select with form integration

```html
<form>
  <label for="fruit">Fruit</label>
  <tp-select id="fruit" name="fruit" required placeholder="Pick a fruit">
    <tp-option value="apple">Apple</tp-option>
    <tp-option value="banana">Banana</tp-option>
    <tp-option value="cherry">Cherry</tp-option>
  </tp-select>
  <button type="submit">Submit</button>
</form>
```

### Multi-select with FIFO cap

```html
<tp-select name="tags" max="3" placeholder="Pick up to 3">
  <tp-option value="apple">Apple</tp-option>
  <tp-option value="banana">Banana</tp-option>
  <tp-option value="cherry">Cherry</tp-option>
  <tp-option value="date">Date</tp-option>
</tp-select>

<!-- Unbounded: -->
<tp-select max="infinite">…</tp-select>
```

### Custom control content

```html
<tp-select max="infinite" aria-label="Fruits">
  <div slot="control" class="my-control">
    <span>🍇</span>
    <tp-selected-content></tp-selected-content>
  </div>
  <tp-option value="apple">Apple</tp-option>
  <tp-option value="banana">Banana</tp-option>
</tp-select>
```

### Custom popover content (options stay live, but hidden)

```html
<tp-select max="infinite" placeholder="Featured">
  <tp-option value="apple">Apple</tp-option>
  <tp-option value="cherry">Cherry</tp-option>

  <div slot="popover">
    <header>Featured</header>
    <p>Use the API to pick.</p>
    <button type="button" onclick="this.closest('tp-select').values = ['apple', 'cherry']">
      Pick apple + cherry
    </button>
  </div>
</tp-select>
```

### Standalone `<tp-selected-content>`

```html
<tp-select max="infinite">
  <tp-option value="apple">Apple</tp-option>
  <tp-option value="banana">Banana</tp-option>
</tp-select>

Current selection:
<strong><tp-selected-content></tp-selected-content></strong>
```

### Themed selection highlight

```html
<!-- Default palette token, base shade -->
<tp-select color="primary" placeholder="Primary">…</tp-select>

<!-- Lightened (shade < 500) -->
<tp-select color="success" shade="200" placeholder="Subtle success">…</tp-select>

<!-- Darkened (shade > 500) -->
<tp-select color="danger" shade="800" placeholder="Bold danger">…</tp-select>

<!-- Solid instead of a tint -->
<tp-select color="primary" style="--tp-select-selection-percent: 100%; --tp-select-selection-contrast-color: var(--tp-calc-contrast-color)">…</tp-select>

<!-- Custom token -->
<style>
  tp-select[color="brand"] { --tp-element-color: hsl(265 75% 45%); }
</style>
<tp-select color="brand" placeholder="Brand">…</tp-select>
```

## Importing

```ts
import "@telperion/elements/select";
```

Or via a CDN script tag:

```html
<script src="https://unpkg.com/@telperion/elements/iife/select/index.js"></script>
```

## Browser support

Inherits the [`<tp-popover>`](../popover/README.md) requirements (native Popover API + CSS Anchor Positioning). Form association requires `ElementInternals` and `formAssociated` on custom elements (Chromium 77+, Firefox 98+, Safari 16.4+).
