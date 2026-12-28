/** What {@link CommandInvoker} needs from the button it sends commands for. */
export interface CommandInvokerHost extends HTMLElement {
  /** `show-modal`, `close`, `request-close`, or a custom command that starts with `--`. */
  readonly command: string | null;
  /** The element the command is for, if there is one. */
  readonly commandForElement: HTMLElement | null;
  /** The `returnValue` of a dialog that `close` or `request-close` closes; `null` keeps the dialog's. */
  readonly value: string | null;
}

/** The interface of the native `<dialog>` the built-in commands use; `requestClose` is missing in older browsers. */
type DialogTarget = Pick<HTMLDialogElement, "open" | "showModal" | "close"> & { requestClose?(returnValue?: string): void };

/**
 * Lets a custom button send commands the way `<button command commandfor>` does, which browsers only
 * offer to native buttons.
 *
 * The target gets a cancelable `command` event with the `command` and its `source`, the button. Unless a
 * listener cancels it, a dialog command then runs on any element with the interface of the native
 * `<dialog>`: a `<dialog>`, a `<tp-dialog>` or a dialog of your own. A custom command (`--…`) is the event
 * alone. Any other command, and a dialog command for an element that is no dialog, does nothing.
 */
export class CommandInvoker {
  static readonly #DIALOG_COMMANDS: Readonly<Record<string, (dialog: DialogTarget, returnValue?: string) => void>> = {
    "show-modal": dialog => dialog.open || dialog.showModal(),
    "close": (dialog, returnValue) => dialog.open && dialog.close(returnValue),
    "request-close": (dialog, returnValue) => dialog.open && (dialog.requestClose ?? dialog.close).call(dialog, returnValue),
  };

  /** Sends the command of `host` to its target. */
  static invoke(host: CommandInvokerHost): void {
    const target = host.commandForElement;
    // Keywords are case-insensitive, custom commands are not
    const command = host.command?.startsWith("--") ? host.command : host.command?.toLowerCase();
    const run = CommandInvoker.#isDialog(target) ? CommandInvoker.#DIALOG_COMMANDS[command ?? ""] : undefined;

    if (!target || !command || (!run && !command.startsWith("--"))) return;

    if (target.dispatchEvent(CommandInvoker.#event(command, host))) run?.(target as unknown as DialogTarget, host.value ?? undefined);
  }

  static #isDialog(target: object | null): boolean {
    return target !== null && "open" in target && "showModal" in target && "close" in target;
  }

  /** The browser's `CommandEvent`, or an event with the same properties where it has none. */
  static #event(command: string, source: Element): Event {
    const { CommandEvent } = globalThis as { CommandEvent?: new (type: string, init: EventInit & { command: string; source: Element }) => Event };

    return CommandEvent
      ? new CommandEvent("command", { cancelable: true, composed: true, command, source })
      : Object.assign(new Event("command", { cancelable: true, composed: true }), { command, source });
  }
}
