export const REGISTER_OPTION = Symbol("select:register-option");
export const UNREGISTER_OPTION = Symbol("select:unregister-option");
/** A registered option changed what the host reads from it (its `value`, `disabled` or label). */
export const OPTION_CHANGED = Symbol("select:option-changed");
export const SHOULD_REGISTER_TO_SELECT = Symbol("option:should-register-to-select");
/** The selected values, as a set a `<tp-option>` looks its own value up in. */
export const SELECTED_VALUES = Symbol("select:selected-values");
/** The option the keyboard points at while the listbox is open (`aria-activedescendant`). */
export const ACTIVE_OPTION = Symbol("select:active-option");
/** Whether the keyboard moved the active option, so it is shown (like `:focus-visible`). */
export const ACTIVE_VISIBLE = Symbol("select:active-visible");
/** Whether the active option scrolls itself into view. */
export const SCROLLS_ACTIVE_OPTION = Symbol("select:scrolls-active-option");
/** The selected options as a signal, for `<tp-selected-content>`. */
export const SELECTED_OPTIONS = Symbol("select:selected-options");
