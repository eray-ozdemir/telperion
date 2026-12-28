import { afterEach, describe, expect, it, vi } from "vitest";

import "./dialog-element";

import type { DialogElement } from "./dialog-element";

describe("<tp-dialog> as a native dialog", () => {
  const setup = async (markup = `<tp-dialog id="dialog"><p>Hello</p></tp-dialog>`): Promise<DialogElement> => {
    document.body.innerHTML = markup;

    const el = document.querySelector("tp-dialog")!;
    await el.updateComplete;

    return el;
  };
  const nativeDialog = (el: DialogElement): HTMLDialogElement => el.shadowRoot!.querySelector("dialog")!;
  const settled = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 30));
  const eventsOf = (el: DialogElement): string[] => {
    const events: string[] = [];
    ["cancel", "close", "tp-dialog-close"].forEach(type => el.addEventListener(type, () => events.push(type)));

    return events;
  };

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("showModal() shows it at once and sets open", async () => {
    const el = await setup();

    el.showModal();

    expect(nativeDialog(el).matches(":modal")).toBe(true);
    expect(el.open).toBe(true);
    expect(() => el.showModal()).not.toThrow();
  });

  it("focuses the slotted [autofocus] element when it opens", async () => {
    const el = await setup(`<tp-dialog><button>First</button><input autofocus /></tp-dialog>`);

    el.showModal();

    expect(document.activeElement?.localName).toBe("input");
  });

  it("showModal() before the first render shows it with the first render", async () => {
    const el = document.createElement("tp-dialog");
    document.body.append(el);
    el.showModal();
    await el.updateComplete;

    expect(nativeDialog(el).matches(":modal")).toBe(true);
  });

  it("close() closes it with a return value and is reported once", async () => {
    const el = await setup();
    const events = eventsOf(el);
    el.showModal();

    el.close("saved");
    await settled();
    el.close("again");
    await settled();

    expect(el.open).toBe(false);
    expect(el.returnValue).toBe("saved");
    expect(events).toEqual(["close", "tp-dialog-close"]);
  });

  it("close() takes back an open that was not shown yet", async () => {
    const el = await setup();
    const events = eventsOf(el);

    el.open = true;
    el.close();
    await settled();

    expect(nativeDialog(el).open).toBe(false);
    expect(events).toEqual([]);
  });

  it("open = false fires close, but not tp-dialog-close", async () => {
    const el = await setup();
    const events = eventsOf(el);
    el.showModal();

    el.open = false;
    await settled();

    expect(events).toEqual(["close"]);
  });

  it("requestClose() fires cancel first, which keeps it open when it is cancelled", async () => {
    const el = await setup();
    const events = eventsOf(el);
    el.addEventListener("cancel", event => event.preventDefault(), { once: true });
    el.showModal();

    el.requestClose();
    await settled();
    expect(el.open).toBe(true);
    expect(events).toEqual(["cancel"]);

    el.requestClose("later");
    await settled();
    expect(el.open).toBe(false);
    expect(el.returnValue).toBe("later");
  });

  it("does not take the cancel event of a file input in its content for its own", async () => {
    const el = await setup(`<tp-dialog><input type="file" /></tp-dialog>`);
    const cancelled = vi.fn((event: Event) => event.target);
    el.addEventListener("cancel", cancelled);
    el.showModal();

    el.querySelector("input")!.dispatchEvent(new Event("cancel", { bubbles: true }));

    expect(cancelled.mock.results.map(({ value }) => value)).toEqual([el.querySelector("input")]);
  });

  it("stays open when it is shown again before the close event of the last time", async () => {
    const el = await setup();
    const events = eventsOf(el);
    el.showModal();

    el.close();
    el.showModal();
    await settled();

    expect(el.open).toBe(true);
    expect(nativeDialog(el).open).toBe(true);
    expect(events).toEqual([]);
  });

  it("has the closing animation in getAnimations() while it is on screen", async () => {
    const el = await setup(`<tp-dialog style="--tp-dialog-duration: 150ms"><p>Hello</p></tp-dialog>`);
    const animations = new Promise<Animation[]>(resolve => el.addEventListener("close", () => resolve(el.getAnimations())));
    el.showModal();
    await Promise.all(el.getAnimations().map(({ finished }) => finished));

    el.close();

    const closing = await animations;
    expect(closing.length).toBeGreaterThan(0);
    expect(getComputedStyle(nativeDialog(el)).display).toBe("block");

    // The end of `display` cancels a transition that would end in the same frame
    await Promise.allSettled(closing.map(({ finished }) => finished));
    expect(getComputedStyle(nativeDialog(el)).display).toBe("none");
    expect(el.getAnimations()).toEqual([]);
  });

  /** The commands of a native `<button commandfor>`; skipped where the browser has none. */
  describe.runIf("commandForElement" in HTMLButtonElement.prototype)("commands of a native button", () => {
    it("--show-modal and --close work in every browser with commandfor", async () => {
      const el = await setup(`
        <button id="show" command="--show-modal" commandfor="dialog">Show</button>
        <tp-dialog id="dialog"><button id="hide" command="--close" commandfor="dialog" value="bye">Close</button></tp-dialog>
      `);
      const events = eventsOf(el);

      document.getElementById("show")!.click();
      await settled();
      expect(nativeDialog(el).matches(":modal")).toBe(true);
      expect(el.open).toBe(true);

      document.getElementById("hide")!.click();
      await settled();
      expect(el.open).toBe(false);
      expect(el.returnValue).toBe("bye");
      expect(events).toEqual(["close", "tp-dialog-close"]);
    });

    it.runIf("referenceTarget" in ShadowRoot.prototype)("show-modal and close reach the inner dialog, and open follows", async () => {
      const el = await setup(`
        <button id="show" command="show-modal" commandfor="dialog">Show</button>
        <tp-dialog id="dialog"><button id="hide" command="close" commandfor="dialog" value="bye">Close</button></tp-dialog>
      `);

      document.getElementById("show")!.click();
      await settled();
      expect(nativeDialog(el).matches(":modal")).toBe(true);
      expect(el.open).toBe(true);

      document.getElementById("hide")!.click();
      await settled();
      expect(el.open).toBe(false);
      expect(el.returnValue).toBe("bye");
    });
  });
});
