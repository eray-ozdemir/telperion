import type { Meta, StoryObj } from "@storybook/web-components";
import { html, render } from "lit";

import "./select.element";
import "./option.element";
import "./selected-content.element";
import type { SelectElement } from "./select.element";
import type { OptionElement } from "./option.element";
import { SelectChangeEvent } from "./select-change-event";

interface SelectArgs {
  color: string;
  shade: number;
}

const COLORS: string[] = [
  "contrast",
  "primary",
  "secondary",
  "tertiary",
  "quaternary",
  "success",
  "danger",
  "warning",
  "neutral",
];

const meta: Meta<SelectArgs> = {
  title: "Elements/Select",
  component: "tp-select",
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
  },
  argTypes: {
    color: {
      control: { type: "select" },
      options: COLORS,
      description:
        "Shade-mixer palette token used for the selected-option highlight.",
    },
    shade: {
      control: { type: "range", min: 0, max: 1000, step: 50 },
      description:
        "Lightens (<500, mixes white) or darkens (>500, mixes black) the resolved color.",
    },
  },
  args: {
    color: "primary",
    shade: 500,
  },
};

export default meta;

type Story = StoryObj<SelectArgs>;

/** Shared style block for the demos so stories stay readable. */
const demoStyles = html`
  <style>
    tp-select {
      font-family: system-ui, sans-serif;
      min-width: 12rem;
    }
    tp-select::part(control) {
      padding: 0.4rem 0.75rem;
      border: 1px solid #d4d4d8;
      border-radius: 6px;
      background: #fafafa;
      min-width: 12rem;
    }
    tp-select::part(popover) {
      border: 1px solid #d4d4d8;
      border-radius: 6px;
      background: white;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
      min-width: 12rem;
      margin-top: 4px;
    }
    tp-option {
      padding: 0.4rem 0.75rem;
    }
    tp-option:hover {
      background: #f4f4f5;
    }
    .demo-form {
      display: grid;
      gap: 0.75rem;
      font-family: system-ui, sans-serif;
    }
    .demo-form output {
      display: block;
      font-family: ui-monospace, monospace;
      font-size: 0.85rem;
      padding: 0.5rem;
      background: #f4f4f5;
      border-radius: 4px;
      white-space: pre;
      min-height: 1.5rem;
    }
    .demo-form button {
      justify-self: start;
      padding: 0.4rem 0.75rem;
      border: 1px solid #d4d4d8;
      border-radius: 6px;
      background: #fafafa;
      cursor: pointer;
    }
  </style>
`;

const fruitOptions = html`
  <tp-option value="apple">Apple</tp-option>
  <tp-option value="banana">Banana</tp-option>
  <tp-option value="cherry">Cherry</tp-option>
  <tp-option value="date">Date</tp-option>
  <tp-option value="elderberry">Elderberry</tp-option>
`;

/** Default single-select. `max` defaults to `1`; the placeholder shows until a value is chosen. */
export const SingleSelect: Story = {
  render: (args) => html`
    ${demoStyles}
    <tp-select
      placeholder="Pick a fruit"
      color=${args.color}
      shade=${args.shade}
    >${fruitOptions}</tp-select>
  `,
};

/** Single-select with a pre-set `value` attribute. */
export const InitialValue: Story = {
  render: () => html`
    ${demoStyles}
    <tp-select value="cherry">${fruitOptions}</tp-select>
  `,
};

/** Multi-select with `max="3"`. Selecting a 4th option evicts the oldest one (FIFO). */
export const MultiSelectMax: Story = {
  render: () => html`
    ${demoStyles}
    <tp-select max="3" placeholder="Pick up to 3">${fruitOptions}</tp-select>
  `,
};

/** Unbounded multi-select with `max="infinite"`. */
export const MultiSelectInfinite: Story = {
  render: () => html`
    ${demoStyles}
    <tp-select max="infinite" placeholder="Pick any">${fruitOptions}</tp-select>
  `,
};

/** `disabled` makes the control non-interactive and excludes it from form submission. */
export const Disabled: Story = {
  render: () => html`
    ${demoStyles}
    <tp-select disabled value="banana">${fruitOptions}</tp-select>
  `,
};

/** A custom control via `slot="control"`. Embed `<tp-selected-content>` to mirror the selection. */
export const CustomControl: Story = {
  render: () => html`
    ${demoStyles}
    <style>
      .custom-trigger {
        padding: 0.5rem 1rem;
        background: #0078d4;
        color: white;
        border-radius: 6px;
        cursor: pointer;
        display: inline-flex;
        gap: 0.5rem;
        align-items: center;
      }
    </style>
    <tp-select max="infinite">
      <div slot="control" class="custom-trigger">
        <span>🍇</span>
        <tp-selected-content></tp-selected-content>
      </div>
      ${fruitOptions}
    </tp-select>
  `,
};

/**
 * `slot="placeholder"` replaces the default placeholder span shown by the
 * built-in `<tp-selected-content>` when nothing is selected.
 *
 * It's forwarded by a light-DOM `<slot name="placeholder">` inside
 * `<tp-selected-content>`, so any direct child of `<tp-select>` carrying
 * `slot="placeholder"` lands there — drop in an icon + text combo, a styled
 * span, whatever you want as the empty-state label. Once a selection exists
 * the slot is hidden and the selected option clones take over.
 */
export const CustomPlaceholder: Story = {
  render: () => html`
    ${demoStyles}
    <style>
      .custom-placeholder {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        color: #71717a;
        font-style: italic;
      }
    </style>
    <tp-select max="infinite">
      <span slot="placeholder" class="custom-placeholder">
        <span aria-hidden="true">🍽️</span>
        <span>Choose your fruits…</span>
      </span>
      ${fruitOptions}
    </tp-select>
  `,
};

/**
 * `slot="popover"` lets the consumer **hide** the default rendering of
 * `<tp-option>` children and show arbitrary content inside the panel instead.
 *
 * The options remain children of `<tp-select>`, so they still register with
 * the select context and participate in selection/validation/form submission —
 * they just aren't displayed. Pair it with the programmatic API
 * (`values` / `select()`) or with custom UI inside the slot to drive
 * selection without the default option list.
 *
 * In this demo, the four `<tp-option>`s are kept in context but the panel
 * shows a custom message and a button that selects programmatically.
 */
export const CustomPopoverContent: Story = {
  render: () => html`
    ${demoStyles}
    <style>
      .panel-header {
        padding: 0.4rem 0.75rem;
        font-weight: 600;
        border-bottom: 1px solid #e4e4e7;
      }
      .panel-body {
        padding: 0.75rem;
        display: grid;
        gap: 0.5rem;
        font-family: system-ui, sans-serif;
        font-size: 0.9rem;
      }
      .panel-body button {
        padding: 0.3rem 0.6rem;
        border: 1px solid #d4d4d8;
        border-radius: 4px;
        background: #fafafa;
        cursor: pointer;
      }
    </style>
    <tp-select max="infinite" placeholder="Featured fruits">
      <tp-option value="apple">🍎 Apple</tp-option>
      <tp-option value="banana">🍌 Banana</tp-option>
      <tp-option value="cherry">🍒 Cherry</tp-option>
      <tp-option value="grape">🍇 Grape</tp-option>
      <div slot="popover">
        <div class="panel-header">Featured</div>
        <div class="panel-body">
          <span>Options are in context but hidden — pick via the button.</span>
          <button @click=${(e: Event) => {
            const select = (e.currentTarget as HTMLElement).closest("tp-select") as SelectElement;
            select.values = ["apple", "cherry"];
          }}>Pick apple + cherry</button>
        </div>
      </div>
    </tp-select>
  `,
};

/**
 * A search field as the control and a custom popover, built only on what `<tp-select>` exposes:
 * every `<tp-option>` stays registered (selection, form value, keyboard), while the panel shows the
 * categories that have matches, or the matching options of one category, from `options`,
 * `activeOption` and `values`. The story's own arrow keys move `activeOption` over the options shown
 * (it prevents the default, so the select leaves those keys alone); `Enter` picks the active one.
 */
export const SearchWithCategories: Story = {
  render: () => {
    const cities = [
      ["Marmara", "Istanbul", "Bursa", "Edirne"],
      ["Aegean", "Izmir", "Aydin", "Mugla"],
      ["Central Anatolia", "Ankara", "Konya", "Eskisehir"],
    ];
    /** The matches of the search, their categories, and the options shown: those of one category. */
    const view = (select: SelectElement) => {
      const query = select.querySelector("input")!.value.trim().toLowerCase();
      const matches = select.options.filter(option => option.label.toLowerCase().includes(query));
      const categories = [...new Set(matches.map(option => option.dataset["category"]!))];
      const chosen = select.dataset["category"];
      const shown = categories.length === 1 || chosen
        ? matches.filter(option => option.dataset["category"] === (chosen ?? categories[0]))
        : [];

      return { matches, categories, chosen, shown };
    };
    /** Arrow keys walk the shown options only. */
    const walk = (e: KeyboardEvent) => {
      const select = e.currentTarget as SelectElement;
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      const { shown } = view(select);

      if (!step || !select.open || !shown.length) return;

      e.preventDefault();
      const index = shown.indexOf(select.activeOption!);
      select.activeOption = shown[Math.min(Math.max(index + step, 0), shown.length - 1)] ?? shown[0]!;
    };
    const draw = (select: SelectElement) => {
      const { matches, categories, chosen, shown } = view(select);
      const pick = (option: OptionElement) => select.select(option.value);

      render(shown.length
        ? html`${chosen ? html`<button type="button" class="back" @click=${() => { delete select.dataset["category"]; draw(select); }}>← All regions</button>` : ""}
          ${shown.map(option => html`<div class="row" ?data-active=${option === select.activeOption} ?data-selected=${select.values.includes(option.value)}
            @click=${() => pick(option)}>${option.label}</div>`)}`
        : html`${categories.map(category => html`<button type="button" class="row" @click=${() => { select.dataset["category"] = category; draw(select); }}>
            ${category} (${matches.filter(option => option.dataset["category"] === category).length})</button>`)}
          ${categories.length ? "" : html`<div class="row">No city</div>`}`,
        select.querySelector<HTMLElement>("[slot=popover]")!);
    };
    const redraw = (e: Event) => draw(e.currentTarget as SelectElement);

    return html`
      ${demoStyles}
      <style>
        .search { display: flex; gap: 0.25rem; padding: 0.25rem; border: 1px solid #d4d4d8; border-radius: 6px; background: white; }
        .search input { border: 0; outline: 0; font: inherit; }
        .row { display: block; inline-size: 100%; text-align: start; padding: 0.3rem 0.75rem; border: 0; background: none; font: inherit; cursor: pointer; }
        .row[data-active] { outline: 2px solid currentColor; outline-offset: -2px; }
        .row[data-selected] { background: #e0f2fe; }
        .back { padding: 0.3rem 0.75rem; border: 0; background: none; cursor: pointer; }
      </style>
      <tp-select name="city" toggle-on="none" anchor=".search" @keydown=${{ handleEvent: walk, capture: true }}
        @focusin=${(e: Event) => { (e.currentTarget as SelectElement).open = true; }}
        @tp-options-change=${redraw} @tp-active-option-change=${redraw} @change=${redraw} @toggle=${redraw}
        @input=${(e: Event) => { const select = e.currentTarget as SelectElement; delete select.dataset["category"]; select.open = true; draw(select); }}>
        <div slot="control" class="search">
          <tp-selected-content></tp-selected-content>
          <input placeholder="Search a city" aria-label="City" role="combobox">
        </div>
        <div slot="popover"></div>
        ${cities.map(([category, ...names]) => names.map(name => html`<tp-option value=${name!.toLowerCase()} data-category=${category!}>${name}</tp-option>`))}
      </tp-select>
    `;
  },
};

/** A standalone `<tp-selected-content>` placed outside the control acts as a live label. */
export const StandaloneSelectedContent: Story = {
  render: () => html`
    ${demoStyles}
    <div style="display: grid; gap: 0.5rem; font-family: system-ui, sans-serif;">
      <tp-select max="infinite" placeholder="Pick fruits">${fruitOptions}</tp-select>
      <div>
        Current selection:
        <strong>
          <tp-selected-content></tp-selected-content>
        </strong>
      </div>
    </div>
  `,
};

/** `required` triggers `valueMissing`; the form below shows the submitted FormData. */
export const RequiredInForm: Story = {
  render: () => {
    const onSubmit = (e: Event) => {
      e.preventDefault();
      const form = e.currentTarget as HTMLFormElement;
      const data = new FormData(form);
      const out = form.querySelector("output")!;
      const entries: Record<string, string[]> = {};
      data.forEach((value, key) => {
        const list = (entries[key] ??= []);
        list.push(typeof value === "string" ? value : value.name);
      });
      out.textContent = JSON.stringify(entries, null, 2);
    };
    return html`
      ${demoStyles}
      <form class="demo-form" @submit=${onSubmit}>
        <label>
          Fruit (required, single):
          <tp-select name="fruit" required placeholder="Required">${fruitOptions}</tp-select>
        </label>
        <label>
          Tags (multi):
          <tp-select name="tags" max="infinite" placeholder="Any number">${fruitOptions}</tp-select>
        </label>
        <div style="display: flex; gap: 0.5rem;">
          <button type="submit">Submit</button>
          <button type="reset">Reset</button>
        </div>
        <output>(submit to see FormData)</output>
      </form>
    `;
  },
};

/**
 * `<tp-select>` dispatches a bubbling, non-composed `change` event of type
 * `SelectChangeEvent` whenever the selection changes. The event payload
 * exposes both the joined `value` string and a snapshot of the currently
 * selected `<tp-option>` elements.
 *
 * The event is **not** fired on initial mount (even when a `value` attribute
 * is present), and a no-op assignment to `.value` does not re-emit it.
 */
export const ChangeEvent: Story = {
  render: () => {
    const onChange = (e: Event) => {
      if (!(e instanceof SelectChangeEvent)) return;
      const log = (e.currentTarget as HTMLElement)
        .closest(".demo-form")!
        .querySelector("output")!;
      const labels = e.selectedOptions.map(opt => opt.label);
      const line = `change → values=${JSON.stringify(e.values)} added=${JSON.stringify(e.added)} removed=${JSON.stringify(e.removed)} user=${e.userInitiated}  options=[${labels.join(", ")}]`;
      log.textContent = `${line}\n${log.textContent ?? ""}`.trim();
    };
    return html`
      ${demoStyles}
      <div class="demo-form" @change=${onChange}>
        <tp-select max="infinite" placeholder="Pick a few">${fruitOptions}</tp-select>
        <output>(change events appear here)</output>
      </div>
    `;
  },
};

/** Programmatic API: `select()` / `deselect()` / `toggle()` by value, plus the `values` setter. */
export const ProgrammaticApi: Story = {
  render: () => {
    const getSelect = (e: Event): SelectElement =>
      (e.currentTarget as HTMLElement)
        .closest(".demo-form")!
        .querySelector("tp-select") as SelectElement;
    return html`
      ${demoStyles}
      <div class="demo-form">
        <tp-select max="infinite" placeholder="Use the buttons">${fruitOptions}</tp-select>
        <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
          <button @click=${(e: Event) => getSelect(e).toggle("apple")}>Toggle apple</button>
          <button @click=${(e: Event) => {
            getSelect(e).values = ["banana", "cherry"];
          }}>Set values=[banana, cherry]</button>
          <button @click=${(e: Event) => {
            getSelect(e).values = [];
          }}>Clear</button>
        </div>
      </div>
    `;
  },
};

/**
 * The library's default look, without the demo styles: a full-width control,
 * a framed panel at least as wide as the control and a tinted selection. The
 * second select overrides a few `--tp-select-*` variables.
 */
export const DefaultStyles: Story = {
  render: () => html`
    <div style="display: grid; gap: 1rem; max-width: 24rem; font-family: system-ui, sans-serif">
      <tp-select style="width: 100%" aria-label="Default" value="banana">${fruitOptions}</tp-select>
      <tp-select
        style="width: 100%; --tp-select-panel-radius: 0; --tp-select-panel-shadow: none; --tp-select-selection-percent: 100%; --tp-select-selection-contrast-color: var(--tp-calc-contrast-color)"
        aria-label="Overridden"
        color="primary"
        value="banana"
      >${fruitOptions}</tp-select>
    </div>
  `,
};

/**
 * Themed selection highlight via the shared shade-mixer system.
 *
 * `<tp-select>` extends `ShadeMixerLitElement`, so the `color` and `shade`
 * attributes tint the selected option (`--tp-select-selection-color`, the
 * color faded to `--tp-select-selection-percent`) &mdash; the same tokens
 * `<tp-button>` uses. Tweak the controls in the toolbar to preview every
 * palette token at any shade.
 */
export const ShadeMixerPlayground: Story = {
  render: (args) => html`
    ${demoStyles}
    <tp-select
      max="infinite"
      placeholder="Pick a few"
      value="apple,cherry"
      color=${args.color}
      shade=${args.shade}
    >${fruitOptions}</tp-select>
  `,
};

/**
 * Every palette token rendered side by side at the current `shade`. The
 * selected option in each cell shows how `--tp-select-selection-color`
 * resolves for that token.
 */
export const ColorPalette: Story = {
  render: (args) => html`
    ${demoStyles}
    <style>
      .color-grid {
        display: grid;
        grid-template-columns: 8rem 1fr;
        gap: 0.5rem 1rem;
        align-items: center;
        font-family: system-ui, sans-serif;
      }
      .color-grid .row-label {
        text-transform: capitalize;
        font-size: 0.85rem;
      }
    </style>
    <div class="color-grid">
      ${COLORS.map(
        (color) => html`
          <span class="row-label">${color}</span>
          <tp-select
            placeholder=${`color="${color}"`}
            value="apple"
            color=${color}
            shade=${args.shade}
          >${fruitOptions}</tp-select>
        `,
      )}
    </div>
  `,
};
