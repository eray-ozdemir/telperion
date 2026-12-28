import { createContext } from "@lit/context";

import type {
  ACTIVE_OPTION,
  ACTIVE_VISIBLE,
  OPTION_CHANGED,
  REGISTER_OPTION,
  SCROLLS_ACTIVE_OPTION,
  SELECTED_VALUES,
  UNREGISTER_OPTION,
} from "./internal-props";
import type { OptionElement } from "./option.element";

/** A signal `<tp-option>` reads: auto-tracked by the signal watcher on every `get()`. */
export interface ReadableSignal<T> {
  get(): T;
}

/**
 * What a `<tp-option>` needs from the element it sits in (`<tp-select>`, `<tp-fan>`, …): where to
 * register, which values are selected and which option the keyboard points at.
 */
export interface OptionHost {
  /** The selected values: an option whose value is in it is selected. */
  readonly [SELECTED_VALUES]: ReadableSignal<ReadonlySet<string>>;

  /** The option the keyboard points at while the listbox is open (`aria-activedescendant`). */
  readonly [ACTIVE_OPTION]: ReadableSignal<OptionElement | null>;

  /** Whether the keyboard moved the active option, so it is shown (like `:focus-visible`). */
  readonly [ACTIVE_VISIBLE]: ReadableSignal<boolean>;

  /** Whether the active option scrolls itself into view (a scrolling list does, a laid-out strip does not). */
  readonly [SCROLLS_ACTIVE_OPTION]: boolean;

  [REGISTER_OPTION](option: OptionElement): void;
  [UNREGISTER_OPTION](option: OptionElement): void;
  [OPTION_CHANGED](option: OptionElement): void;
}

/**
 * Context key carrying the {@link OptionHost} down to its `<tp-option>`s through the composed tree,
 * across any number of shadow DOM boundaries (via the bubbling, composed `context-request` event).
 */
export const optionHostContext = createContext<OptionHost>(Symbol("tp-option-host"));
