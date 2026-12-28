import { createContext } from "@lit/context";

import type { SELECTED_OPTIONS } from "./internal-props";
import type { ReadableSignal } from "./option-host";
import type { OptionElement } from "./option.element";

/** What a `<tp-selected-content>` mirrors: the selected options, and the text it shows without one. */
export interface SelectedContentSource {
  readonly [SELECTED_OPTIONS]: ReadableSignal<readonly OptionElement[]>;
  readonly placeholder: string;
}

/**
 * Context key carrying the {@link SelectedContentSource} (a `<tp-select>`, a `<tp-fan>`) down
 * through the composed tree. Using `@lit/context` means consumers can be nested inside any number
 * of shadow DOM boundaries and still find their source via the bubbling, composed
 * `context-request` event.
 */
export const selectContext = createContext<SelectedContentSource>(
  Symbol("tp-select"),
);
