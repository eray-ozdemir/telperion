# `<tp-select>`: design of the next major version

Status: design agreed, not implemented. The current behaviour is described in
[`libs/elements/src/select/README.md`](../libs/elements/src/select/README.md).

`<tp-select>` is meant to be the base of many pickers, written in Angular, React or plain HTML. The
target is a complex one: a search field as the combobox, options loaded live or lazily from a
backend, custom HTML beside the field that opens a popover of its own, a panel that shows only
categories while searching and the options of one category after a click, and keyboard behaviour
the app defines. The decisions below make that possible without new helper elements: the element
offers the mechanics (selection, form, keyboard, popover), the framework builds the rest.

## Options and selection

- `<tp-option>`s are the options of one `<tp-select>`, written as its descendants. All of them stay
  in the DOM, even many thousands: options that are not slotted anywhere are not rendered, so they
  cost no layout.
- The selection is stored as values (`chosen`), not as option elements. What the element reports
  is the intersection: **`values` = chosen values ∩ values of the registered `<tp-option>`s**.
  - A value is valid while some registered option carries it; the developer decides validity by
    what they keep in the DOM. A free-text value gets an option of its own; an option deleted on the
    backend leaves the DOM and its value drops; there is no mode attribute.
  - Re-rendering an option as a new element with the same value keeps the selection; removing and
    re-adding options within one task is invisible (the intersection is a `computed`, read after
    the update).
  - Two options with the same value are both selected.
- Option registration must scale to that size (today every registration copies the whole set and
  every key press sorts all options).

## Selection API

| Member | |
| --- | --- |
| `values: readonly string[]` | Selected values in selection order, after the intersection. The primary API. |
| `value: string` | The same, comma-joined; the attribute. Values must not contain commas (documented, no escaping). |
| `selectedOptions: readonly OptionElement[]` | Options whose value is selected. |
| `select(value)`, `deselect(value)`, `toggle(value)` | Replace the element-taking `selectOption` family. |

- Writing `values` / `value` writes `chosen` directly. The pending-written-value mechanism goes
  away: until options with those values exist, the value and the form value are empty.
- `change` fires when the intersected `values` change, also when an option leaves the DOM
  (`userInitiated: false`). Payload: `values`, `value`, `selectedOptions`, `userInitiated`,
  `added`, `removed`.
- `max` (FIFO): on a user pick, `chosen` is first reduced to registered values, then trimmed.
  `min` only guards user deselection; an option leaving the DOM is not one.

## Popover

- Without a `slot="popover"` element the panel shows the select's children: any HTML, with
  `<tp-option>`s at any depth. This is the default use: actions (plain links and buttons),
  headings and separators between options.
- With a `slot="popover"` element the developer draws the whole panel in their framework (infinite
  scroll, categories, search results), from the live state the element exposes (`options`,
  `values`, `activeOption`, `open`). The `<tp-option>`s stay registered but are not shown.
- An option cannot be shown in another place without moving or cloning it: a slot only takes the
  children of its own shadow host, a shadow root cannot be shared, and moving nodes that Angular or
  React own breaks them. So there are no helper elements such as an option list.

## Control

The closed part is the **control** (`slot="control"`, replacing today's `button` slot), fully
customizable: chips, a search input, icons, buttons that open popovers of their own. Without it the
default look (selected content and indicator) is rendered.

- **Opening by click:** a CSS-selector attribute on `<tp-select>` (name to be chosen, placeholder
  `toggle`). Default: the whole control; `none`: clicks never open; `.arrow`: only the arrow. Rule:
  walk up from the click target; the first element that matches the selector or is interactive
  decides, and an interactive element that does not match does not toggle.
- **Anchor:** the popover anchors to the control's wrapper (`part="control"`) by default; an
  `anchor` attribute (CSS selector into the control) changes it, and the `position` syntax of
  `<tp-popover>` is passed through. `<tp-select>` resolves the element and hands it to
  `<tp-popover>`, which needs a property that takes an element (its `target` selector is looked up
  in its own root). Anchoring across the shadow boundary is to be verified.
- **Labels:** `delegatesFocus` does not delegate to slotted light-DOM elements (verified in
  Chromium), so with a custom control a `<label for>` pointing at the select focuses nothing. The
  developer points their label at their own focusable element.

## Accessibility

`<tp-select>` writes ARIA only on what it renders itself (its shadow combobox and panel, and
`<tp-option>`s through `ElementInternals`), and only where it keeps the element simple. It does not
derive roles (which element is the combobox, which content is an action), does not switch between
patterns, and never sets attributes on elements a framework defines. A developer who customizes the
control or the popover writes the ARIA of their own elements. Note: a custom combobox cannot point
`aria-controls` at the element's shadow panel; full accessibility of a custom control comes with a
custom popover.

## Keyboard

- Keys are listened on the host (`keydown` is composed), so the default control and a custom one
  take the same path.
- Navigation moves a readable and writable `activeOption` over the registered, enabled
  `<tp-option>`s in DOM order, not over what is rendered. The default panel highlights it and
  scrolls it into view; a custom popover reads it, highlights its own element and scrolls its
  window there. `Enter` picks the active option.
- A key whose event is `defaultPrevented` is left alone: apps define their own keys (drill into a
  category, set `activeOption` to walk one category only).
- `Tab` is left to the browser; the panel closes when focus leaves the select. Buttons and links
  in the panel become reachable by keyboard.
- When the event target is a text field, characters, `Space` and `Home` / `End` belong to it (no
  type-ahead there).

## Proposed, not yet discussed in detail

- **Live state for frameworks:** `options`, `values`, `selectedOptions`, `activeOption` and a
  writable `open`, each with a change event, since frameworks cannot read Lit signals. The
  framework layers wrap them: a `tpSelect` directive in `@telperion/ng-pack` (`#s="tpSelect"` →
  `s.options()`, `s.open()`, …) and a `useTpSelect` hook in `@telperion/react-utils`.
- **Option label:** a normalized `label` on `<tp-option>` for searching and type-ahead.
- **Form:** reset and restore write `values`; multi-select keeps submitting one entry per value.
- **Base class:** make `OptionHostElement` and the hooks subclasses need public; keep
  `<tp-fan>` on it.
- **Transient drops:** when options are away for longer than a task (a reload with a loading
  state), `values` is briefly empty and `change` fires twice. Whether that needs smoothing is open.
- **Docs:** the select README, its examples and the skill catalog follow the new API; a story with
  the complex picker above is the acceptance test.
