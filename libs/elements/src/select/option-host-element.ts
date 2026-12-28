import { provide } from "@lit/context";
import { computed, signal } from "@lit-labs/signals";
import { LitElement } from "lit";
import { property } from "lit/decorators.js";
import type { LogicalAxis } from "@telperion/dom-utils/event/logical-axes";
import { sliceBefore } from "@telperion/js-utils/array/slice-before";
import { debounceWithKey } from "@telperion/js-utils/function/debounce";
import { withSignals } from "@telperion/lit-kit/with-signals";

import {
  ACTIVE_OPTION,
  ACTIVE_VISIBLE,
  OPTION_CHANGED,
  REGISTER_OPTION,
  SCROLLS_ACTIVE_OPTION,
  SELECTED_OPTIONS,
  SELECTED_VALUES,
  UNREGISTER_OPTION,
} from "./internal-props";
import { type OptionHost, optionHostContext } from "./option-host";
import { OptionElement } from "./option.element";
import { SelectChangeEvent } from "./select-change-event";
import { SelectKeyboard, type SelectKeyIntent } from "./select-keyboard";
import { ShadeMixerLitElement } from "../utils/shade-mixer-lit-element";

/**
 * The form-associated core of an element that holds `<tp-option>`s in a listbox popover:
 * `<tp-select>`, `<tp-fan>`. Public, so other pickers can be built on it.
 *
 * Owns the selection (`values`, `value`, `selectedOptions`), the form side (`ElementInternals`,
 * validity, reset and restore, the `change` event), option registration (`options`), the keyboard
 * (after the WAI-ARIA APG "select-only combobox" pattern, along {@link optionAxis}, listened on the
 * host), the active option and the accessible name. The selected values are the chosen ones that a
 * registered `<tp-option>` carries. A subclass renders a control and a popover, binds the `handle*`
 * listeners to them, and says how many options may be selected ({@link selectionMax},
 * {@link selectionMin}).
 */
export abstract class OptionHostElement extends withSignals(ShadeMixerLitElement) implements OptionHost {
  /**
   * Fired (not bubbling) once the value has settled: after a write to `value` has been applied to the
   * options there are (options that register together count as one batch), and after every other
   * change of the value, the first one and the element's own defaults included (`<tp-fan>` falling
   * back to its first option, also for a value no option has). Not while there is no option yet for
   * a written value. Unlike `change`, which tells edits, it tells what the value now is: a form
   * binding reads `value` on it to keep its model in step. The element itself still selects a missing
   * option of a written value if it arrives later. Only elements that pick a value themselves fire it
   * (`<tp-fan>`; see `announcesSettledValue`).
   */
  static readonly SETTLE_EVENT = "tp-value-settle";

  /** Fired (not bubbling) when the registered options change: added, removed, moved, or a value, label or `disabled` changed. */
  static readonly OPTIONS_CHANGE_EVENT = "tp-options-change";

  /** Fired (not bubbling) when {@link activeOption} changes. */
  static readonly ACTIVE_OPTION_CHANGE_EVENT = "tp-active-option-change";

  static formAssociated = true;

  /** Focusing the host (e.g. by clicking its `<label>`) focuses the combobox inside. */
  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  private static OPTION_ELEMENTS = [OptionElement];

  /** Text fields: keys that type into them (characters, `Space`, `Home` / `End`) are theirs. */
  private static TEXT_FIELD = 'input:not([type="button"], [type="checkbox"], [type="radio"], [type="submit"], [type="reset"], [type="image"], [type="range"], [type="color"], [type="file"]), textarea, [contenteditable]:not([contenteditable="false"])';

  /** Elements that take focus themselves; a press on one inside the panel may move focus there. */
  protected static FOCUSABLE = "input, textarea, select, button, a[href], [tabindex], [contenteditable]";

  /**
   * The elements an ID reference list (`aria-labelledby`, …) on `host` points at, in its tree.
   * The root is a Document or ShadowRoot while connected and the top Element of the subtree while
   * detached (the signal watcher may re-render then); `querySelector` works on all three.
   */
  protected static referenced(host: Element, ids: string | null): Element[] | null {
    const root = host.getRootNode() as ParentNode;
    const elements = (ids ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .map(id => root.querySelector(`#${CSS.escape(id)}`))
      .filter((element): element is HTMLElement => element !== null);

    return elements.length ? elements : null;
  }

  /**
   * The text of `elements` (e.g. `<label>`s) without the text inside `host`, so a wrapping
   * `<label>` names the element without the labels of its options.
   */
  private static textOf(elements: readonly Element[], host: Element): string | null {
    const text = elements
      .map(element => {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
          acceptNode: node => host.contains(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
        });
        const parts: string[] = [];

        while (walker.nextNode()) parts.push(walker.currentNode.nodeValue ?? "");

        return parts.join("");
      })
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    return text || null;
  }

  /** Whether a press inside the panel lands on something focusable (which then keeps its focus). */
  private static pressesFocusable(event: Event): boolean {
    const target = event.composedPath()[0];

    return target instanceof Element && target.closest(OptionHostElement.FOCUSABLE) !== null;
  }

  /** Document order of two nodes, for `sort`. */
  private static documentOrder(a: Node, b: Node): number {
    return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  }

  /** The values of `values` without duplicates or empty ones, in their order. */
  private static unique(values: Iterable<string>): string[] {
    return [...new Set([...values].map(value => String(value).trim()))].filter(Boolean);
  }

  /** The values of a comma-joined `value`. */
  private static split(value: string | null | undefined): string[] {
    return OptionHostElement.unique((value ?? "").split(","));
  }

  /**
   * The registered options. Kept as a mutable set with a version signal, not a new set per
   * registration: thousands of options register in one task, and copying the set each time would
   * cost the square of their number.
   */
  readonly #registry = new Set<OptionElement>();
  readonly #registryVersion = signal(0);

  /**
   * The registered options, in document order. Sorted again only when the registry changed; options
   * usually register in document order, which the sort runs through in linear time.
   */
  readonly #options = computed(() => {
    this.#registryVersion.get();

    return [...this.#registry].sort(OptionHostElement.documentOrder);
  });

  /** The values the registered options carry: only these can be selected. */
  readonly #registeredValues = computed(() => new Set(this.#options.get().map(option => option.value)));

  /** The registered options by value (two options may share one). */
  readonly #optionsByValue = computed(() => this.#options.get().reduce(
    (byValue, option) => byValue.set(option.value, [...byValue.get(option.value) ?? [], option]),
    new Map<string, readonly OptionElement[]>(),
  ));

  /**
   * The values picked by the user or written by code, in selection order. They are kept whether or
   * not an option carries them: what counts as selected is {@link values}, the chosen values some
   * registered option carries.
   */
  protected readonly chosen = signal<readonly string[]>([]);

  /** The selected values: the chosen ones that registered options carry, as {@link resolveValues} sees them. */
  readonly #values = computed(() => {
    const registered = this.#registeredValues.get();

    return this.resolveValues(this.chosen.get().filter(value => registered.has(value)));
  });

  /** The selected values as a set; read by `<tp-option>`. */
  readonly [SELECTED_VALUES] = computed<ReadonlySet<string>>(() => new Set(this.#values.get()));

  /** The selected options, in selection order; read by `<tp-selected-content>`. */
  readonly [SELECTED_OPTIONS] = computed<readonly OptionElement[]>(() => {
    const byValue = this.#optionsByValue.get();

    return this.#values.get().flatMap(value => byValue.get(value) ?? []);
  });

  /** The registered `<tp-option>`s, in document order: every option of the element, shown or not. */
  get options(): readonly OptionElement[] {
    return this.#options.get();
  }

  /** The registered options, in document order. */
  protected get registeredOptions(): readonly OptionElement[] {
    return this.#options.get();
  }

  /** The options the keyboard reaches: the enabled ones, in document order. */
  protected get navigableOptions(): OptionElement[] {
    return this.registeredOptions.filter(option => !option.disabled);
  }

  /** The `role="listbox"` popover the options sit in; `showPopover()` and friends act on it. */
  protected abstract get listbox(): HTMLElement;

  /** The logical axis the options run along, which the arrow keys move on. */
  protected get optionAxis(): LogicalAxis {
    return "block";
  }

  /** How many options may be selected at once. */
  protected get selectionMax(): number {
    return 1;
  }

  /** How many options must stay selected: a user deselection below it is ignored. */
  protected get selectionMin(): number {
    return 0;
  }

  /** The option the keyboard points at while the listbox is open; read by `<tp-option>`. */
  readonly [ACTIVE_OPTION] = signal<OptionElement | null>(null);

  /**
   * Whether the active option is shown, like `:focus-visible`: a key press shows it, a pointer
   * press or move hides it, and closing the listbox resets it. Read by `<tp-option>`.
   */
  readonly [ACTIVE_VISIBLE] = signal(false);

  /** Whether the active option scrolls itself into view; read by `<tp-option>`. */
  readonly [SCROLLS_ACTIVE_OPTION]: boolean = true;

  /** The value right after the user's last pick (by mouse or keyboard): a `change` to it is user-initiated. */
  #userValue: string | null = null;

  /** Characters typed for type-ahead, cleared after {@link SelectKeyboard.TYPEAHEAD_TIMEOUT}. */
  #typeahead = "";
  #typeaheadDebouncer = Symbol("tpselect:typeaheadDebouncer");

  /** Host `aria-label`, forwarded to the combobox. */
  @property({ attribute: "aria-label" })
  private hostLabel: string | null = null;

  /** Host `aria-labelledby`, forwarded to the combobox and the listbox. */
  @property({ attribute: "aria-labelledby" })
  private hostLabelledBy: string | null = null;

  /** Host `aria-describedby`, forwarded to the combobox. */
  @property({ attribute: "aria-describedby" })
  protected hostDescribedBy: string | null = null;

  /**
   * Host `aria-invalid`, forwarded to the combobox. The host attribute is the
   * source (e.g. a form field sets it while it shows its error), not the
   * element's own validity.
   */
  @property({ attribute: "aria-invalid" })
  protected hostInvalid: string | null = null;

  /** Provides this element to its `<tp-option>`s via `@lit/context`. */
  @provide({ context: optionHostContext })
  protected readonly optionHost: OptionHost = this;

  /**
   * The selected values, in selection order: the written or picked values that a registered
   * `<tp-option>` carries. Writing it selects those values; a value without an option is kept and
   * counts once an option with it registers. Values must not contain commas.
   */
  get values(): readonly string[] {
    return this.#values.get();
  }
  set values(next: Iterable<string> | null | undefined) {
    this.chosen.set(OptionHostElement.unique(next ?? []));
  }

  /** The selected values, comma-joined; writing it writes {@link values}. Also the `value` attribute. */
  @property({ type: String, noAccessor: true })
  get value(): string {
    return this.values.join(",");
  }
  set value(next: string | null) {
    this.values = OptionHostElement.split(next);
  }

  /** The selected `<tp-option>`s, in selection order (every option of a selected value). */
  get selectedOptions(): readonly OptionElement[] {
    return this[SELECTED_OPTIONS].get();
  }

  /**
   * The option the keyboard points at while the listbox is open: the arrow keys move it over the
   * enabled options in document order, `Enter` picks it. A custom popover reads it to highlight its
   * own element and writes it to move it its own way (shown like after a key press).
   */
  get activeOption(): OptionElement | null {
    return this[ACTIVE_OPTION].get();
  }
  set activeOption(option: OptionElement | null) {
    this[ACTIVE_OPTION].set(option);
    this[ACTIVE_VISIBLE].set(option !== null);
  }

  /** Form field name. Submitted with the owning `<form>`. */
  @property({ type: String, reflect: true })
  name: string | null = null;

  /** When true, the element is non-interactive and excluded from form submission. */
  @property({ type: Boolean, reflect: true })
  disabled = false;

  /** When true, an empty selection makes the element invalid (`valueMissing`). */
  @property({ type: Boolean, reflect: true })
  required = false;

  readonly #open = signal(false);

  /** Whether the open state should be applied once the listbox is rendered. */
  #openOnFirstUpdate = false;

  /**
   * Whether the listbox is open. Writing it opens or closes it, like `showPopover()` /
   * `hidePopover()`; the `toggle` event tells every change.
   */
  @property({ type: Boolean, reflect: true, noAccessor: true })
  get open(): boolean {
    return this.#open.get();
  }
  set open(next: boolean) {
    if (!this.hasUpdated) {
      this.#openOnFirstUpdate = next;

      return;
    }

    if (next === this.open) return;

    if (next) {
      this.showPopover();
    } else {
      this.hidePopover();
    }
  }

  readonly #internals: ElementInternals;
  /** Initial values captured on connect so `formResetCallback` can restore them. */
  #initialValues: readonly string[] = [];
  /**
   * Values for which a `change` event was emitted last (or considered for
   * emission). `null` means "no sync has happened yet" — used to suppress
   * the very first `willUpdate` so we don't emit a phantom change on mount.
   */
  #lastEmitted: readonly string[] | null = null;
  /** The `chosen` list the last {@link SETTLE_EVENT} was for. */
  #settledChosen: readonly string[] | null = null;
  /** The options and the active option the last change events told. */
  #toldOptions: readonly OptionElement[] | null = null;
  #toldActive: OptionElement | null = null;

  constructor() {
    super();
    this.#internals = this.attachInternals();
    // On the host, so a custom control in the light DOM and the element's own combobox go the same way.
    this.addEventListener("keydown", event => this.handleKeydown(event));
    this.addEventListener("focusout", event => this.#handleFocusOut(event));
  }

  /** Live `ElementInternals` (validity, form, labels, etc.). */
  get internals(): ElementInternals {
    return this.#internals;
  }

  /** Owning `<form>` element, or `null` when not associated. */
  get form(): HTMLFormElement | null {
    return this.#internals.form;
  }

  /** Native validity state of this control. */
  get validity(): ValidityState {
    return this.#internals.validity;
  }

  get validationMessage(): string {
    return this.#internals.validationMessage;
  }

  get willValidate(): boolean {
    return this.#internals.willValidate;
  }

  checkValidity(): boolean {
    return this.#internals.checkValidity();
  }

  reportValidity(): boolean {
    return this.#internals.reportValidity();
  }

  protected override createRenderRoot(): ShadowRoot {
    const root = super.createRenderRoot() as ShadowRoot;

    root.adoptedStyleSheets = [...root.adoptedStyleSheets, OptionElement.styles.styleSheet!];

    return root;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // The written values, also those whose options connect after the host.
    this.#initialValues = this.chosen.get();
  }

  /**
   * Keep `ElementInternals` in sync with the current value and validity, and tell changes.
   * Reading the values here transitively reads the registered options, so the `withSignals` base
   * tracks them and re-runs `willUpdate` whenever the selection or the options change.
   */
  protected override willUpdate(changed: Map<string, unknown>): void {
    // The shade mixer derives `mixer` and `--tp-shade` from `shade` here.
    super.willUpdate(changed);
    this.#syncForm();
    this.#dispatchChange();
    this.#tellOptions();
  }

  protected override firstUpdated(changed: Map<string, unknown>): void {
    super.firstUpdated(changed);

    if (this.#openOnFirstUpdate) this.showPopover();
  }

  /** The selected values for the chosen ones that options carry; a subclass may add a default. */
  protected resolveValues(values: readonly string[]): readonly string[] {
    return values;
  }

  // -- Form-associated callbacks ------------------------------------------

  formResetCallback(): void {
    this.values = this.#initialValues;
  }

  formDisabledCallback(disabled: boolean): void {
    this.disabled = disabled;
  }

  formStateRestoreCallback(state: File | string | FormData | null): void {
    const values = state instanceof FormData
      ? [...state.values()].filter((value): value is string => typeof value === "string")
      : OptionHostElement.split(typeof state === "string" ? state : "");

    this.values = values;
  }

  /**
   * Push the current selection into `ElementInternals`. Single-select forms
   * report a string; multi-select forms report a `FormData` with one entry
   * per selected value (so the form serialises the same way as a native
   * `<select multiple>`). Also updates validity for `required`.
   */
  #syncForm(): void {
    const values = this.values;

    this.#internals.setFormValue(this.formValueOf(values));

    if (this.required && values.length === 0) {
      this.#internals.setValidity({ valueMissing: true }, "Please select an option.");
    } else {
      this.#internals.setValidity({});
    }
  }

  /**
   * The form value of the selected `values`. Single-select reports a string
   * (empty without a selection); multi-select a `FormData` with one entry per
   * value. A subclass may report `null` to leave the field out of the form.
   */
  protected formValueOf(values: readonly string[]): string | FormData | null {
    if (this.selectionMax === 1) return values[0] ?? "";

    const fd = new FormData();
    const fieldName = this.name ?? "";

    for (const v of values) fd.append(fieldName, v);

    return fd;
  }

  /**
   * Whether an empty value only means the options have not arrived yet, so the
   * first value after it is the initial one and fires no `change`.
   */
  protected get emptyValueIsUnset(): boolean {
    return false;
  }

  /**
   * Whether the element fires {@link SETTLE_EVENT}: one that picks a value itself (`<tp-fan>`, which
   * always has a selection), so a form binding can take it over.
   */
  protected get announcesSettledValue(): boolean {
    return false;
  }

  /**
   * Dispatch a `SelectChangeEvent` when the selected values have changed. Suppresses the very first
   * sync so consumers don't see a phantom `change` on mount (matches native `<select>` behavior).
   */
  #dispatchChange(): void {
    const values = this.values;
    const value = values.join(",");
    const last = this.#lastEmitted;
    const changed = last === null || value !== last.join(",");

    if (changed) {
      const isInitialSync = last === null || (last.length === 0 && this.emptyValueIsUnset);
      this.#lastEmitted = values;

      if (!isInitialSync) {
        this.dispatchEvent(new SelectChangeEvent({
          values,
          selectedOptions: this.selectedOptions,
          added: values.filter(item => !last.includes(item)),
          removed: last.filter(item => !values.includes(item)),
          userInitiated: value === this.#userValue,
        }));
      }

      this.#userValue = null;
    }

    // After `change`: a form binding has taken the user's pick by then.
    this.#settle(changed);
  }

  /**
   * Tells that the value has settled, with {@link SETTLE_EVENT}: after the value changed, and after a
   * write that the options there are leave as it was (`<tp-fan>` falling back to the same option).
   */
  #settle(changed: boolean): void {
    const chosen = this.chosen.get();

    if (!this.announcesSettledValue || !this.options.length || (!changed && chosen === this.#settledChosen)) return;

    this.#settledChosen = chosen;
    this.dispatchEvent(new Event(OptionHostElement.SETTLE_EVENT));
  }

  /** Fires {@link OPTIONS_CHANGE_EVENT} and {@link ACTIVE_OPTION_CHANGE_EVENT} when they changed since the last update. */
  #tellOptions(): void {
    const options = this.options;
    const active = this.activeOption;
    const first = this.#toldOptions === null;

    if (options !== this.#toldOptions) {
      this.#toldOptions = options;

      if (!first) this.dispatchEvent(new Event(OptionHostElement.OPTIONS_CHANGE_EVENT));
    }

    if (active !== this.#toldActive) {
      this.#toldActive = active;
      this.dispatchEvent(new Event(OptionHostElement.ACTIVE_OPTION_CHANGE_EVENT));
    }
  }

  /**
   * Selects `value`. Like a pick, it first drops chosen values no option carries, then the oldest
   * values beyond `max` (first in, first out).
   */
  select(value: string): void {
    this.chosen.set(OptionHostElement.unique([...this.values, value]).slice(-this.selectionMax));
  }

  /** Deselects `value` (not guarded by `min`, which only guards the user). */
  deselect(value: string): void {
    this.chosen.set(this.chosen.get().filter(chosen => chosen !== value));
  }

  /** Selects `value`, or deselects it when it is selected. */
  toggle(value: string): void {
    if (this.values.includes(value)) {
      this.deselect(value);
    } else {
      this.select(value);
    }
  }

  /**
   * Open, close, or toggle the listbox popover.
   *
   * Overrides the native {@link HTMLElement.togglePopover} so callers can
   * drive the element from outside without reaching into the shadow DOM.
   * The host itself is not the popover element — the listbox lives inside
   * its shadow root — so the call is delegated to it.
   *
   * @returns `true` if the popover ends up open, `false` otherwise (matching
   *   the native return value).
   *
   * @example
   * ```ts
   * document.querySelector('tp-select').togglePopover();
   * ```
   */
  override togglePopover(): boolean {
    return this.listbox.togglePopover();
  }

  /**
   * Close the listbox popover; delegated to the listbox inside the shadow
   * root, like {@link togglePopover}. No-op if it is already closed.
   *
   * @example
   * ```ts
   * document.querySelector('tp-select').hidePopover();
   * ```
   */
  override hidePopover(): void {
    if (this.listbox.matches(":popover-open")) this.listbox.hidePopover();
  }

  /**
   * Open the listbox popover; delegated to the listbox inside the shadow
   * root, like {@link togglePopover}. No-op if it is already open.
   *
   * @example
   * ```ts
   * document.querySelector('tp-select').showPopover();
   * ```
   */
  override showPopover(): void {
    if (!this.listbox.matches(":popover-open")) this.listbox.showPopover();
  }

  [REGISTER_OPTION](option: OptionElement): void {
    this.#registry.add(option);
    this.#bumpRegistry();
  }

  [UNREGISTER_OPTION](option: OptionElement): void {
    // Its value stays chosen: an option with that value coming back (a re-render) keeps the selection.
    this.#registry.delete(option);
    this.#bumpRegistry();

    if (this[ACTIVE_OPTION].get() === option) this[ACTIVE_OPTION].set(null);
  }

  [OPTION_CHANGED](): void {
    this.#bumpRegistry();
  }

  #bumpRegistry(): void {
    this.#registryVersion.set(this.#registryVersion.get() + 1);
  }

  /** Picks the clicked option (`click` on the listbox). */
  protected handleListboxClick(e: MouseEvent): void {
    if (this.disabled) return;

    const option = sliceBefore(e.composedPath(), this)
      .find(el => OptionHostElement.OPTION_ELEMENTS.some(allowed => el instanceof allowed)) as OptionElement | undefined;

    if (!option || option.disabled) return;

    this.#pick(option, "toggle");
  }

  /** Keeps focus where it is when an option (not a focusable control in the panel) is pressed (`mousedown` on the listbox). */
  protected handleListboxPress(e: MouseEvent): void {
    if (!OptionHostElement.pressesFocusable(e)) e.preventDefault();
  }

  /** A pointer is in use: the active option is no longer shown, until the next key press (`pointerdown`). */
  protected hideActive(): void {
    this[ACTIVE_VISIBLE].set(false);
  }

  /**
   * Hovering the options hides the active option (`pointermove` on the listbox). Only real moves
   * count: browsers also fire moves with no movement when the list opens or scrolls under a resting
   * pointer.
   */
  protected handleListboxPointerMove(e: PointerEvent): void {
    if (e.movementX || e.movementY) this.hideActive();
  }

  /** Follows the listbox opening and closing (`toggle` on the listbox) and re-dispatches it on the host. */
  protected handleListboxToggle(e: ToggleEvent): void {
    const wasOpen = this.#open.get();

    this.#open.set(e.newState === "open");
    this.requestUpdate("open", wasOpen);
    this[ACTIVE_VISIBLE].set(this.open && this[ACTIVE_VISIBLE].get());
    this[ACTIVE_OPTION].set(
      this.open
        ? this[ACTIVE_OPTION].get() ?? SelectKeyboard.step(this.navigableOptions, null, "selected") ?? null
        : null,
    );
    this.dispatchEvent(new ToggleEvent("toggle", { oldState: e.oldState, newState: e.newState }));
  }

  /** `<label>`s may be added after the first render: pick them up when the combobox gets focus (`focus`). */
  protected handleFocus(): void {
    this.requestUpdate();
  }

  /** Focus left the element (`Tab` included): the listbox closes. Focus moving inside it, or to nowhere (another window), keeps it. */
  #handleFocusOut(e: FocusEvent): void {
    const next = e.relatedTarget;

    if (!this.open || !(next instanceof Node) || this.contains(next) || this.renderRoot.contains(next)) return;

    this.hidePopover();
  }

  /**
   * The keyboard (`keydown` on the host, from the element's own combobox or from a custom control).
   * A key an app handled already (`preventDefault()`) is left alone. In a text field the keys that type
   * are the field's; on a button or link in the panel or the control, `Enter` and `Space` are theirs.
   */
  protected handleKeydown(e: KeyboardEvent): void {
    if (this.disabled || e.defaultPrevented) return;

    const intent = SelectKeyboard.intent(e, this.open, this.#typeahead !== "", this.optionAxis, this);

    if (!intent || this.#keyBelongsToTarget(e)) return;

    e.preventDefault();
    this[ACTIVE_VISIBLE].set(true);
    this.#perform(intent);
  }

  /** Whether the focused element (outside the element's own shadow tree) takes the key itself. */
  #keyBelongsToTarget(e: KeyboardEvent): boolean {
    const target = e.composedPath()[0];

    if (!(target instanceof Element) || this.renderRoot.contains(target)) return false;

    if (target.matches(OptionHostElement.TEXT_FIELD)) return SelectKeyboard.typesIntoField(e, this.open);

    return (e.key === "Enter" || e.key === " ") && target.closest(OptionHostElement.FOCUSABLE) !== null;
  }

  #perform(intent: SelectKeyIntent): void {
    const active = this[ACTIVE_OPTION].get();
    const options = this.navigableOptions;

    switch (intent.kind) {
      case "open":
        this[ACTIVE_OPTION].set(SelectKeyboard.step(options, null, intent.to) ?? null);
        this.showPopover();

        return;
      case "move":
        this[ACTIVE_OPTION].set(SelectKeyboard.step(options, active, intent.to) ?? active);

        return;
      case "pick":
        if (active) this.#pick(active, this.selectionMax === 1 ? "select" : "toggle");

        return;
      case "pick-and-close":
        if (active && this.selectionMax === 1) this.#pick(active, "select");
        this.hidePopover();

        return;
      case "close":
        this.hidePopover();
        // Back to the element's own combobox, if it has one and the focus was in the panel.
        this.renderRoot.querySelector<HTMLElement>("[role=combobox]")?.focus();

        return;
      case "type":
        this.#type(intent.char, options, active);

        return;
    }
  }

  /** Extends the type-ahead query and points at (opening if needed) the option it matches. */
  #type(char: string, options: OptionElement[], active: OptionElement | null): void {
    this.#typeahead += char;
    debounceWithKey(this.#typeaheadDebouncer, () => { this.#typeahead = ""; }, SelectKeyboard.TYPEAHEAD_TIMEOUT);

    const match = SelectKeyboard.match(options, active, this.#typeahead);

    if (!match) return;

    this[ACTIVE_OPTION].set(match);

    if (!this.open) this.showPopover();
  }

  /**
   * Picks `option` for the user (mouse or keyboard): `select` keeps it selected, `toggle` flips it
   * (not below `min`). Closes the listbox once the selection is full.
   */
  #pick(option: OptionElement, how: "select" | "toggle"): void {
    const selected = this.values.includes(option.value);

    if (how === "select" || !selected) {
      this.select(option.value);
    } else if (this.values.length > this.selectionMin) {
      this.deselect(option.value);
    }

    this.#userValue = this.value;

    if (this.values.length >= this.selectionMax) this.hidePopover();
  }

  /**
   * The name of the combobox and the listbox, by the host's `aria-labelledby`, `aria-label` or
   * `<label>`s (`ElementInternals.labels`), in that order. It is set as text (`aria-label` inside
   * the shadow root) rather than as element references, so checkers that do not follow
   * `ariaLabelledByElements` across shadow roots (axe-core) see it too.
   */
  protected accessibleName(): string | null {
    const labelledBy = OptionHostElement.referenced(this, this.hostLabelledBy);

    if (labelledBy) return OptionHostElement.textOf(labelledBy, this);

    if (this.hostLabel) return this.hostLabel;

    return OptionHostElement.textOf([...this.#internals.labels] as Element[], this);
  }
}
