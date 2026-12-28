import { afterEach, describe, expect, it, vi } from "vitest";

import "../dialog";
import "./button.element";

import type { ButtonElement } from "./button.element";

const nextTask = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 20));

/** Every case runs on a native `<dialog>` and on `<tp-dialog>`: the button only knows the interface they share. */
describe.each(["dialog", "tp-dialog"])("<tp-button command> for a <%s>", tag => {
  const setup = async (attributes: string, dialogAttributes = ""): Promise<{ button: ButtonElement; dialog: HTMLDialogElement }> => {
    document.body.innerHTML = `
      <tp-button commandfor="dialog" ${attributes}>Go</tp-button>
      <${tag} id="dialog" ${dialogAttributes}><button>Inside</button></${tag}>
    `;

    const button = document.querySelector("tp-button")!;
    await button.updateComplete;

    return { button, dialog: document.getElementById("dialog") as HTMLDialogElement };
  };

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("opens it as a modal, once", async () => {
    const { button, dialog } = await setup(`command="show-modal"`);

    button.click();
    expect(dialog.open).toBe(true);
    expect((dialog.shadowRoot?.querySelector("dialog") ?? dialog).matches(":modal")).toBe(true);

    expect(() => button.click()).not.toThrow();
  });

  it("closes it with the button's value as returnValue", async () => {
    const { button, dialog } = await setup(`command="close" value="done"`);
    const closed = vi.fn();
    dialog.addEventListener("close", closed);
    dialog.showModal();

    button.click();
    await nextTask();

    expect(dialog.open).toBe(false);
    expect(dialog.returnValue).toBe("done");
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it("asks it to close, which a cancel listener can refuse", async () => {
    const { button, dialog } = await setup(`command="request-close"`);
    dialog.addEventListener("cancel", event => event.preventDefault(), { once: true });
    dialog.showModal();

    button.click();
    await nextTask();
    expect(dialog.open).toBe(true);

    button.click();
    await nextTask();
    expect(dialog.open).toBe(false);
  });

  it("sends a command event first, which can be cancelled", async () => {
    const { button, dialog } = await setup(`command="show-modal"`);
    const commands: unknown[] = [];
    dialog.addEventListener("command", event => {
      const { command, source } = event as Event & { command: string; source: Element };
      commands.push([command, source]);
      event.preventDefault();
    });

    button.click();

    expect(commands).toEqual([["show-modal", button]]);
    expect(dialog.open).toBe(false);
  });

  it("does nothing while disabled, after a cancelled click, as a link or for an unknown command", async () => {
    const { button, dialog } = await setup(`command="show-modal" disabled`);
    button.click();
    expect(dialog.open).toBe(false);

    button.disabled = false;
    await button.updateComplete;
    button.addEventListener("click", event => event.preventDefault(), { once: true });
    button.click();
    expect(dialog.open).toBe(false);

    button.command = "open-sesame";
    button.click();
    expect(dialog.open).toBe(false);

    button.command = "show-modal";
    button.href = "#here";
    await button.updateComplete;
    button.click();
    expect(dialog.open).toBe(false);
  });

  it("takes the element itself instead of an id", async () => {
    const { button, dialog } = await setup(`command="show-modal"`);
    button.commandForElement = dialog;
    dialog.id = "";

    button.click();

    expect(dialog.open).toBe(true);
  });
});

describe("<tp-button command> for other elements", () => {
  it("sends a custom command as an event, as it is written, and ignores a dialog command", async () => {
    document.body.innerHTML = `<tp-button command="--Refresh" commandfor="list">Refresh</tp-button><ul id="list"></ul>`;

    const button = document.querySelector("tp-button")!;
    await button.updateComplete;

    const commands: string[] = [];
    document.getElementById("list")!.addEventListener("command", event => commands.push((event as Event & { command: string }).command));

    button.click();
    button.command = "show-modal";
    button.click();

    expect(commands).toEqual(["--Refresh"]);
    document.body.innerHTML = "";
  });
});
