/**
 * What a pointer press found, for the `click` that press ends.
 *
 * The browser closes a popover on a press outside of it before the `click` comes, and a click on the
 * element that toggles it would then open it again. So a toggle goes by what its press found, recorded
 * on `pointerdown` with {@link remember} and read back on `click` with {@link recall}.
 *
 * @template T What a press records, e.g. whether the popover was open
 */
export class PressMemory<T> {
  #found: T | undefined;

  /** Records what a press found (`pointerdown`). */
  remember(found: T): void {
    this.#found = found;
  }

  /**
   * What the press of `click` found, and forgets it. `undefined` for a click without a press: by the
   * keyboard, or `click()`.
   */
  recall(click: MouseEvent): T | undefined {
    const found = click.detail > 0 ? this.#found : undefined;

    this.#found = undefined;

    return found;
  }
}
