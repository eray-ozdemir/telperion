import type { OptionElement } from "./option.element";

interface SelectChangeEventInit {
  values: readonly string[];
  selectedOptions: readonly OptionElement[];
  /** Values selected since the last `change`. */
  added?: readonly string[];
  /** Values no longer selected since the last `change`. */
  removed?: readonly string[];
  /** Whether the user picked by mouse or keyboard (`false` for a programmatic change). */
  userInitiated?: boolean;
}

/**
 * Dispatched by `<tp-select>` (and `<tp-fan>`) whenever its selected values change: after a pick,
 * a write to `values` / `value`, and when an option of a selected value leaves the DOM.
 *
 * Mirrors the native `<select>` `change` event semantics:
 * - type is `'change'`
 * - `bubbles: true`, `composed: false`, `cancelable: false` by default
 * - not fired on initial mount, nor when the selection is set to the
 *   same value it already had
 *
 * @example
 * ```ts
 * select.addEventListener('change', e => {
 *   if (e instanceof SelectChangeEvent && e.userInitiated) {
 *     console.log(e.values, e.added, e.removed);
 *   }
 * });
 * ```
 */
export class SelectChangeEvent extends Event {
  /** The selected values, in selection order (same as `tp-select.values`). */
  readonly values: readonly string[];

  /** Snapshot of the selected `<tp-option>` elements. */
  readonly selectedOptions: readonly OptionElement[];

  /** Values selected since the previous `change`, in selection order. */
  readonly added: readonly string[];

  /** Values no longer selected since the previous `change`. */
  readonly removed: readonly string[];

  /**
   * Whether the user picked by mouse or keyboard. `false` when code changed the selection
   * (`values`, `value`, `select()`, a form reset, an option leaving the DOM, …); a form binding uses
   * it to report only the user's edits, as a native `<select>` fires `change` only for those.
   */
  readonly userInitiated: boolean;

  constructor(init: SelectChangeEventInit, eventInit?: EventInit) {
    super("change", { bubbles: true, composed: false, cancelable: false, ...eventInit });

    this.values = init.values;
    this.selectedOptions = init.selectedOptions;
    this.added = init.added ?? [];
    this.removed = init.removed ?? [];
    this.userInitiated = init.userInitiated ?? false;
  }

  /** The selected values comma-joined (same as `tp-select.value`). */
  get value(): string {
    return this.values.join(",");
  }
}
