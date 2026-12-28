import { provide } from "@lit/context";
import { signalProperty } from "@telperion/lit-kit/signal-property";
import { css, html, nothing } from "lit";
import { property } from "lit/decorators.js";
import { adoptDocumentStyles } from "@telperion/dom-utils/style/adopt-document-styles";

import { signal } from "@lit-labs/signals";

import { ACTIVE_OPTION } from "./internal-props";
import { OptionHostElement } from "./option-host-element";
import { type SelectedContentSource, selectContext } from "./select-context";
import { SelectedContentElement } from "./selected-content.element";
import { PopoverElement } from "../popover";
import { ShadeMixerLitElement } from "../utils/shade-mixer-lit-element";

declare global {
  interface HTMLElementTagNameMap {
    /**
     * A form-associated, framework-agnostic selectbox.
     *
     * Composes `<tp-popover>` for placement and `<tp-option>` for items.
     * Single-select by default; switches to multi-select via `max`.
     *
     * @example Single-select
     * ```html
     * <tp-select name="fruit" required>
     *   <tp-option value="apple">Apple</tp-option>
     *   <tp-option value="banana">Banana</tp-option>
     * </tp-select>
     * ```
     *
     * @example Multi-select with eviction limit
     * ```html
     * <tp-select name="tags" max="3">…</tp-select>
     * <tp-select name="tags" max="infinite">…</tp-select>
     * ```
     *
     * @example A custom control: a search field that opens the panel
     * ```html
     * <tp-select name="city" toggle-on="input" anchor=".field">
     *   <div slot="control" class="field">
     *     <input aria-label="City" role="combobox" placeholder="Search a city">
     *     <button type="button" class="clear">×</button>
     *   </div>
     *   <tp-option value="ist">Istanbul</tp-option>
     *   <tp-option value="izm">Izmir</tp-option>
     * </tp-select>
     * ```
     *
     * @example Any HTML among the options: groups, a separator and an action
     * The value is the organization's id; the link is an action, not a `<tp-option>`
     * (it is never selected). Navigate on `change` for a switcher.
     * ```html
     * <tp-select name="organization" aria-label="Organization">
     *   <div class="group">
     *     <strong>Mine</strong>
     *     <tp-option value="telperion">Telperion</tp-option>
     *     <tp-option value="acme">Acme Corp</tp-option>
     *   </div>
     *   <hr>
     *   <a href="/organizations/new">+ Create organization</a>
     * </tp-select>
     * ```
     *
     * The keyboard moves the active option over the `<tp-option>`s; `Tab` moves the focus
     * on as usual (to links and buttons in the open panel too) and the panel closes once
     * the focus leaves the select. An action does not close the panel by itself (call
     * `hidePopover()`).
     *
     * Accessibility of the default control and panel follows the WAI-ARIA APG
     * "select-only combobox" pattern: the control is `role="combobox"` (with
     * `aria-expanded`, `aria-controls` and `aria-activedescendant`), the panel is
     * `role="listbox"` (`aria-multiselectable` when `max > 1`) and each
     * `<tp-option>` is `role="option"`. Focus stays on the control; the
     * keyboard moves the active option (`ArrowUp` / `ArrowDown` / `Home` /
     * `End` / type-ahead), `Enter` / `Space` open and pick, `Escape` closes.
     * The combobox is named by `<label for>`, a wrapping
     * `<label>`, or `aria-label` / `aria-labelledby` on the host;
     * `aria-describedby` and `aria-invalid` on the host reach it too.
     * The active option is outlined only while the keyboard drives the list
     * (like `:focus-visible`): opening it by mouse or touch shows no outline,
     * a key press shows it, a pointer press or hover hides it again.
     * A custom control (`slot="control"`) or panel (`slot="popover"`) gets no
     * roles from the select: their author writes the ARIA of their own
     * elements, and points a `<label>` at their own focusable element.
     *
     * @attr value       - Comma-joined selected values. Writing it selects them;
     *                     a value no `<tp-option>` carries counts once one does.
     * @attr placeholder - Text shown by `<tp-selected-content>` when no
     *                     option is selected.
     * @attr max         - `1` (default) for single-select, any positive integer
     *                     for multi-select with FIFO eviction, or `infinite`
     *                     for unbounded selection.
     * @attr min         - Minimum number of options that must remain selected
     *                     (`0` by default). When the current selection size is
     *                     at or below `min`, further deselection attempts are
     *                     ignored — the option stays selected.
     * @attr name        - Form field name.
     * @attr disabled    - Non-interactive; excluded from form submission.
     * @attr required    - Empty selection triggers `valueMissing`.
     * @attr open        - Whether the panel is open; writing it opens or closes it.
     * @attr toggle-on   - Which clicks in the control open and close the panel:
     *                     a CSS selector (`.arrow`), or `none`. By default a click
     *                     anywhere in the control does. Going up from the clicked
     *                     element, the first one that matches or is interactive
     *                     (a button, an input, a link, …) decides.
     * @attr anchor      - A CSS selector of the element in the control the panel
     *                     is placed against; by default the control.
     * @attr position    - Placement of the panel against its anchor, in the
     *                     `<tp-popover>` `position` syntax
     *                     (default `start to start / bottom`).
     * @attr color       - Palette token from the shared shade-mixer system
     *                     (`primary`, `secondary`, `success`, … or any
     *                     custom token defined via `--tp-element-color`).
     *                     Drives the selected-option tint
     *                     (`--tp-select-selection-color`: the color faded
     *                     to `--tp-select-selection-percent`). Inherited
     *                     from `ShadeMixerLitElement`.
     * @attr shade       - `0`–`1000` (default `500`). Lightens (`<500`,
     *                     mixes white) or darkens (`>500`, mixes black) the
     *                     resolved `color` before it feeds the selection
     *                     highlight. Inherited from `ShadeMixerLitElement`.
     * @attr mixer       - Read-only output (`none` / `black` / `white`)
     *                     auto-derived from `shade`. Inherited from
     *                     `ShadeMixerLitElement`.
     *
     * @method togglePopover - Open, close, or toggle the dropdown popover.
     *                        Overrides the native
     *                        {@link HTMLElement.togglePopover} and delegates
     *                        to the inner `<tp-popover>` (the host element
     *                        itself is not the popover). Pass `true` /
     *                        `false` (or `{ force }`) to force a state, or
     *                        omit to toggle. Returns the resulting open
     *                        state.
     * @method showPopover   - Open the dropdown popover. Overrides the native
     *                        {@link HTMLElement.showPopover} and delegates to
     *                        the inner `<tp-popover>`.
     * @method hidePopover   - Close the dropdown popover. Overrides the native
     *                        {@link HTMLElement.hidePopover} and delegates to
     *                        the inner `<tp-popover>`.
     *
     * @slot control   - Replaces the whole control (the closed part): chips, a
     *                   search field, icons, buttons. Interactive content is
     *                   fine; see `toggle-on` and `anchor`.
     * @slot indicator - Replaces the default open/close caret (`▾`) shown
     *                   inside the default control. Rendered next to
     *                   `<tp-selected-content>`; rotates 180° while the
     *                   select is `open` (via the `[pseudo="indicator"]`
     *                   styling).
     * @slot popover   - Replaces the default rendering of the host's children
     *                   inside the panel. The `<tp-option>`s stay registered —
     *                   selection, the keyboard (`activeOption`), validation and
     *                   form submission still work — while the panel shows the
     *                   developer's own content, drawn from `options`, `values`
     *                   and `activeOption` (a virtual list, categories, search
     *                   results, …).
     * @slot placeholder - Replaces the default placeholder span inside
     *                   `<tp-selected-content>` when no option is selected.
     *                   Forwarded by the light-DOM `<slot name="placeholder">`
     *                   that `<tp-selected-content>` renders, so any direct
     *                   child of `<tp-select>` carrying `slot="placeholder"`
     *                   is projected as the empty-state label (icon + text,
     *                   custom markup, etc.).
     * @slot           - Default slot inside the popover (where `<tp-option>`s go).
     *
     * @csspart control                  - The control wrapper (around the default or the slotted control).
     * @csspart indicator                - The default open/close caret (`▾`).
     *                                     Rotated 180° while the select is `open`.
     *                                     Suppressed when the `indicator` slot is
     *                                     filled.
     * @csspart popover                  - The `<tp-popover>` panel.
     * @csspart selected-content         - The default `<tp-selected-content>`.
     * @csspart placeholder              - The `<span>` rendered by the default
     *                                     `<tp-selected-content>` when no option
     *                                     is selected (renders the `placeholder`
     *                                     attribute). Exposed because
     *                                     `<tp-selected-content>` is light-DOM
     *                                     and lives inside this element's shadow
     *                                     root by default.
     * @csspart selected-content-option  - Each cloned `<tp-option>` mirrored by
     *                                     the default `<tp-selected-content>`.
     *                                     Exposed for the same reason as
     *                                     `placeholder`. Set on the clones
     *                                     themselves — use
     *                                     `tp-select::part(selected-content-option)`
     *                                     to style them.
     *
     * Default styles sit in `@layer base` and read every value from a
     * `--tp-select-*` variable with its default as the fallback, so the
     * variables can be set on the select or any ancestor, and unlayered
     * `::part()` / `tp-option` rules win without `!important`.
     *
     * @cssprop [--tp-select-control-background=var(--tp-color-white)] - Background of the default control.
     * @cssprop [--tp-select-control-padding=0.25em 0.5em] - Padding of the default control.
     * @cssprop [--tp-select-panel-background=var(--tp-color-white)] - Panel background.
     * @cssprop [--tp-select-panel-text-color=var(--tp-color-contrast)] - Panel text color.
     * @cssprop [--tp-select-panel-border=1px solid color-mix(in oklab, var(--tp-color-contrast) 20%, transparent)] - Panel border.
     * @cssprop [--tp-select-panel-radius=0.375em] - Panel corner radius.
     * @cssprop [--tp-select-panel-shadow=0 0.25em 0.75em color-mix(in oklab, var(--tp-color-black) 15%, transparent)] - Panel shadow.
     * @cssprop [--tp-select-panel-padding=0.25em 0] - Padding around the option list.
     * @cssprop [--tp-select-panel-gap=0.25em] - Space between the anchor and the panel.
     * @cssprop [--tp-select-panel-min-width=var(--tp-popover-anchor-width)] - Minimum panel width (the anchor's width).
     * @cssprop [--tp-select-panel-max-height=20em] - Maximum panel height; the list scrolls beyond it.
     * @cssprop [--tp-select-option-color=transparent] - Option background.
     * @cssprop [--tp-select-option-padding=0.25em 0.5em] - Option padding.
     * @cssprop --tp-select-selection-color - Selected-option background; defaults to `color` faded to `--tp-select-selection-percent`.
     * @cssprop [--tp-select-selection-percent=15%] - Strength of the selection tint (`100%` is the solid `color`).
     * @cssprop [--tp-select-selection-contrast-color=currentColor] - Selected-option text color.
     * @cssprop [--tp-select-highlight-color=var(--tp-color-contrast)] - Color blended into an option on hover / press.
     * @cssprop [--tp-select-highlight-percent=10%] - Hover / press blend strength.
     * @cssprop [--tp-select-active-outline-color=currentColor] - Outline of the keyboard-active option.
     * @cssprop [--tp-select-disabled-color=#6d6d6d] - Text color of a disabled option.
     *
     * @fires change - {@link SelectChangeEvent} dispatched when the selected
     *                 values change (also when an option of one leaves the
     *                 DOM). Bubbles, not composed (mirrors the native
     *                 `<select>` `change` event). Not fired on initial mount
     *                 or when the selection is re-set to the same value.
     *                 Carries `values`, `added`, `removed`; `userInitiated`
     *                 tells a pick by mouse or keyboard from a programmatic
     *                 change.
     * @fires tp-options-change - The registered options changed (`options`). Does not bubble.
     * @fires tp-active-option-change - `activeOption` changed. Does not bubble.
     * @fires toggle - `ToggleEvent` (does not bubble) dispatched on the host
     *                 when the listbox opens or closes, like the native
     *                 popover `toggle` event.
     */
    "tp-select": SelectElement;
  }
}


/**
 * `<tp-select>` &mdash; a form-associated selectbox of `<tp-option>`s in a popover: a single select, or a
 * multi-select with `max` (a number, or `infinite`). Unlike the native `<select>` it holds any HTML among
 * its options (wrappers, headings, separators, and links or buttons as actions, which are never selected),
 * and `slot="popover"` / `slot="control"` replace the whole panel / control (a search field, chips). Use it
 * for every picker, including ones with extras in the list; an action is a plain link or button, not a
 * `<tp-option>`. The selected `values` are the chosen ones that a registered `<tp-option>` carries.
 */
export class SelectElement extends OptionHostElement {
  static override styles = (() => {
    // The `--tp-select-*` variables are not declared here: every use reads them with its default as
    // the fallback, so a consumer can set them on the select or on any ancestor (e.g. `:root`).
    const variables = css`
      ${ShadeMixerLitElement.shadedElementStyles}
    `;

    const shadowStyles = css`
      @layer base {
        :host {
          ${variables}
          position: relative;
          display: inline-flex;
          height: fit-content;
        }

        :host([disabled]) {
          pointer-events: none;
          opacity: 0.6;
        }

        /* Every nested selector starts with "&": Safari before 17.2 drops a nested rule that
           starts with a type selector. */
        :host([open]) {
          & [pseudo="indicator"] {
            transform: rotateX(180deg);
          }
        }

        /* Fills the host, so a wide select opens a wide panel: the panel is anchored to the control. */
        [pseudo="control"] {
          flex: 1 1 auto;
          min-inline-size: 0;
          box-sizing: border-box;
          display: inline-flex;
          align-items: center;
        }

        /* The look of the default control only: a slotted control brings its own. */
        [pseudo="control"]:not([data-custom]) {
          background: var(--tp-select-control-background, var(--tp-color-white));
          cursor: pointer;
          padding: var(--tp-select-control-padding, 0.25em 0.5em);

          & tp-selected-content {
            margin-inline-end: 0.5em;
          }
        }

        [pseudo="control"][data-custom] > slot {
          display: contents;
        }

        [pseudo="indicator"] {
          margin-inline-start: auto;
        }

        /* At least as wide as the anchor (--tp-popover-anchor-width), framed like a menu. */
        tp-popover {
          box-sizing: border-box;
          min-inline-size: var(--tp-select-panel-min-width, var(--tp-popover-anchor-width, auto));
          max-block-size: var(--tp-select-panel-max-height, 20em);
          overflow: auto;
          margin: 0;
          margin-block: var(--tp-select-panel-gap, 0.25em);
          padding: var(--tp-select-panel-padding, 0.25em 0);
          color: var(--tp-select-panel-text-color, var(--tp-color-contrast));
          background: var(--tp-select-panel-background, var(--tp-color-white));
          border: var(--tp-select-panel-border, 1px solid color-mix(in oklab, var(--tp-color-contrast) 20%, transparent));
          border-radius: var(--tp-select-panel-radius, 0.375em);
          box-shadow: var(--tp-select-panel-shadow, 0 0.25em 0.75em color-mix(in oklab, var(--tp-color-black) 15%, transparent));
        }
      }`;

    const documentStyles = css`
      @layer base {
        tp-select {
          ${variables}
        }
      }
    `;

    adoptDocumentStyles(documentStyles);

    return shadowStyles;
  })();

  protected override get listbox(): PopoverElement {
    return this.renderRoot.querySelector<PopoverElement>("tp-popover")!;
  }

  protected override get selectionMax(): number {
    return this.max;
  }

  protected override get selectionMin(): number {
    return this.min;
  }

  /**
   * Provides the selection to descendants via `@lit/context`, so consumers (e.g.
   * `<tp-selected-content>`) can find it across any number of shadow DOM boundaries — not just
   * light-DOM ancestors.
   */
  @provide({ context: selectContext })
  protected readonly selectedContent: SelectedContentSource = this;

  /**
   * The text shown while nothing is selected.
   *
   * @attr placeholder
   */
  @signalProperty({ type: String, reflect: true, useDefault: true })
  placeholder: string = "Select an option";

  /**
   * Maximum number of options that can be selected at once.
   *
   * Defaults to `1` (single-select). Any positive integer enables
   * multi-select up to that many entries. Use the literal string
   * `"infinite"` in HTML to allow an unbounded
   * selection — the converter normalises it to `Number.POSITIVE_INFINITY`.
   *
   * When the limit is reached and a new value is selected, the chosen values
   * no option carries are dropped first, then the oldest selected value
   * (FIFO), so the new one fits. Setting `max` to a smaller number keeps the
   * newest values.
   */
  @property({
    reflect: true,
    converter: {
      fromAttribute: (value): number => {
        if (value === null || value === undefined || value === "") return 1;

        const trimmed = String(value).trim().toLowerCase();

        if (trimmed === "infinite") return Number.POSITIVE_INFINITY;

        const parsed = Number(trimmed);
        return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : 1;
      },
      toAttribute: (value: number): string => {
        if (!Number.isFinite(value)) return "infinite";
        return String(value);
      },
    },
  })
  max: number = 1;

  /**
   * Minimum number of options that must remain selected.
   *
   * Defaults to `0` (no lower bound). When the current selection size is at
   * or below `min`, the user's deselections (a click or a key press on a
   * selected option) are ignored. Code (`values`, `value`, `deselect()`) and
   * options leaving the DOM are not policed — `min` is purely an interaction
   * guard.
   */
  @property({
    type: Number,
    reflect: true,
    converter: {
      fromAttribute: (value): number => {
        if (value === null || value === undefined || value === "") return 0;
        const parsed = Number(String(value).trim());
        return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
      },
      toAttribute: (value: number): string => String(value),
    },
  })
  min: number = 0;

  /**
   * Which clicks in the control open and close the panel: a CSS selector (e.g. `.arrow`), or `none`
   * for none (code and the keyboard still do). By default a click anywhere in the control does. Going
   * up from the clicked element to the control, the first element that matches the selector or is
   * interactive (a button, an input, a link, …) decides, so a button in the control does its own job.
   */
  @property({ reflect: true, attribute: "toggle-on" })
  toggleOn: string | null = null;

  /** A CSS selector of the element in a custom control that the panel is placed against; by default the control. */
  @property({ reflect: true })
  anchor: string | null = null;

  /** Placement of the panel against its anchor, in the `<tp-popover>` `position` syntax. */
  @property({ reflect: true })
  position = "start to start / bottom";

  /** The elements slotted as the control (`slot="control"`); none for the default control. */
  readonly #controlElements = signal<readonly Element[]>([]);

  /** Whether a `slot="popover"` element replaces the default panel content. */
  readonly #customPopover = signal(false);

  /** Whether the panel was open when a pointer pressed the control, for the click that press ends. */
  #pressFoundOpen: boolean | null = null;

  /** Ends listening for presses outside while the panel is open. */
  #dismissal: AbortController | null = null;

  /** Whether a `slot="control"` element replaces the default control. */
  get #customControl(): boolean {
    return this.#controlElements.get().length > 0;
  }

  /** The element the panel is placed against: the `anchor` match in a custom control, else `null` (the control wrapper). */
  get #anchorElement(): HTMLElement | null {
    const selector = this.anchor;

    if (!selector) return null;

    return this.#controlElements.get()
      .map(element => element.matches(selector) ? element : element.querySelector(selector))
      .find((element): element is HTMLElement => element instanceof HTMLElement) ?? null;
  }

  protected override createRenderRoot(): ShadowRoot {
    const root = super.createRenderRoot();

    root.adoptedStyleSheets = [
      ...root.adoptedStyleSheets,
      PopoverElement.styles.styleSheet!,
      SelectedContentElement.styles.styleSheet!,
    ];

    return root;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // Before the first render, so it already renders the right control and panel.
    this.#controlElements.set([...this.querySelectorAll(":scope > [slot=control]")]);
    this.#customPopover.set(this.querySelector(":scope > [slot=popover]") !== null);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#dismissal?.abort();
    this.#dismissal = null;
  }

  protected override render(): unknown {
    const name = this.accessibleName();
    const custom = this.#customControl;
    const own = (value: unknown) => custom ? nothing : value;

    return html`
      <div pseudo="control" part="control"
        ?data-custom=${custom}
        role=${own("combobox")}
        tabindex=${custom || this.disabled ? nothing : "0"}
        aria-haspopup=${own("listbox")}
        aria-controls=${own("listbox")}
        aria-expanded=${own(this.open ? "true" : "false")}
        aria-disabled=${own(this.disabled ? "true" : nothing)}
        aria-required=${own(this.required ? "true" : nothing)}
        aria-label=${own(name ?? nothing)}
        aria-invalid=${own(this.hostInvalid ?? nothing)}
        .ariaDescribedByElements=${custom ? null : SelectElement.referenced(this, this.hostDescribedBy)}
        .ariaActiveDescendantElement=${!custom && this.open ? this[ACTIVE_OPTION].get() : null}
        @pointerdown=${this.#handleControlPress}
        @click=${this.#handleControlClick}
        @focus=${this.handleFocus}>
        <slot name="control" @slotchange=${this.#handleControlSlotChange}>
          <tp-selected-content part="selected-content"></tp-selected-content>
          <slot name="indicator">
            <span part="indicator" pseudo="indicator" aria-hidden="true">▾</span>
          </slot>
        </slot>
      </div>
      <tp-popover
        id="listbox"
        role=${this.#customPopover.get() ? nothing : "listbox"}
        aria-multiselectable=${!this.#customPopover.get() && this.max > 1 ? "true" : nothing}
        aria-label=${this.#customPopover.get() ? nothing : name ?? nothing}
        mode="manual"
        trigger="manual"
        position=${this.position}
        target="[pseudo=control]"
        .anchor=${this.#anchorElement}
        @mousedown=${this.handleListboxPress}
        @pointerdown=${this.hideActive}
        @pointermove=${this.handleListboxPointerMove}
        @click=${this.handleListboxClick}
        @toggle=${this.handleListboxToggle}
        part="popover">
        <slot name="popover" @slotchange=${this.#handlePopoverSlotChange}>
          <slot></slot>
        </slot>
      </tp-popover>
    `;
  }

  protected override updated(changed: Map<string, unknown>): void {
    super.updated(changed);

    if (changed.has("max") && this.values.length > this.max) {
      this.chosen.set(this.values.slice(-this.max));
    }
  }

  /** The panel opened or closed: while it is open, a press outside the select closes it (it is a manual popover). */
  protected override handleListboxToggle(e: ToggleEvent): void {
    super.handleListboxToggle(e);

    this.#dismissal?.abort();
    this.#dismissal = this.open ? SelectElement.#dismissOnPressOutside(this) : null;
  }

  /** Listens for presses outside `select`, which close its panel, until the returned controller aborts. */
  static #dismissOnPressOutside(select: SelectElement): AbortController {
    const controller = new AbortController();

    select.ownerDocument.addEventListener("pointerdown", event => {
      if (!event.composedPath().includes(select)) select.hidePopover();
    }, { capture: true, signal: controller.signal });

    return controller;
  }

  /** Whether a click on `path` (from the clicked element up) toggles the panel, by the `toggle` rule. */
  #togglesOn(path: readonly EventTarget[], control: Element): boolean {
    const selector = this.toggleOn;

    if (selector === "none") return false;

    const matches = (element: Element) => selector ? element.matches(selector) : element === control;
    const decider = path
      .slice(0, path.indexOf(control) + 1)
      .filter((target): target is Element => target instanceof Element)
      .find(element => matches(element) || element.matches(OptionHostElement.FOCUSABLE));

    return decider !== undefined && matches(decider);
  }

  #handleControlPress = (): void => {
    this.hideActive();
    this.#pressFoundOpen = this.open;
  };

  /** A click in the control toggles the panel by the state its press found (a press outside closes it first). */
  #handleControlClick = (e: MouseEvent): void => {
    const wasOpen = e.detail > 0 ? this.#pressFoundOpen ?? this.open : this.open;

    this.#pressFoundOpen = null;

    if (this.disabled || !this.#togglesOn(e.composedPath(), e.currentTarget as Element)) return;

    this.open = !wasOpen;
  };

  #handleControlSlotChange = (e: Event): void => {
    // `currentTarget`: the `indicator` slot inside the fallback fires its own, bubbling `slotchange`.
    this.#controlElements.set((e.currentTarget as HTMLSlotElement).assignedElements());
  };

  #handlePopoverSlotChange = (e: Event): void => {
    // `currentTarget`: the default slot inside the fallback fires its own, bubbling `slotchange`.
    this.#customPopover.set((e.currentTarget as HTMLSlotElement).assignedElements().length > 0);
  };
}

if (!customElements.get("tp-select")) customElements.define("tp-select", SelectElement);
