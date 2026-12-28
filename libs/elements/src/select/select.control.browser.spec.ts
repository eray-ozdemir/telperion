import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "@vitest/browser/context";

import "./index";
import type { PopoverElement } from "../popover";
import type { SelectElement } from "./select.element";

/** Lets updates and the async popover `toggle` event run. */
const settle = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms));

const OPTIONS = `
  <tp-option value="ist">Istanbul</tp-option>
  <tp-option value="izm">Izmir</tp-option>
  <tp-option value="ank">Ankara</tp-option>
`;

const setup = async (attrs = "", control = `
  <div slot="control" class="field">
    <input aria-label="City">
    <button type="button" class="clear">×</button>
    <span class="arrow">▾</span>
  </div>`) => {
  document.body.innerHTML = `<button id="before">before</button><tp-select ${attrs}>${control}${OPTIONS}</tp-select>`;
  const select = document.querySelector("tp-select") as SelectElement;
  await select.updateComplete;
  await settle();

  const update = async () => {
    await settle();
    await select.updateComplete;
  };

  return {
    select,
    update,
    wrapper: select.shadowRoot!.querySelector<HTMLElement>("[part=control]")!,
    popover: select.shadowRoot!.querySelector<PopoverElement>("tp-popover")!,
    get: <T extends HTMLElement>(selector: string) => select.querySelector<T>(selector)!,
    /** Dispatches `key` on the input; returns whether the select took it. */
    press: async (key: string, init: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent("keydown", { key, bubbles: true, composed: true, cancelable: true, ...init });
      select.querySelector("input")!.dispatchEvent(event);
      await update();
      return event.defaultPrevented;
    },
  };
};

describe("<tp-select> control", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  describe("a custom control", () => {
    it("replaces the default control and gets no role from the select", async () => {
      const { wrapper } = await setup();

      expect(wrapper.hasAttribute("role")).toBe(false);
      expect(wrapper.hasAttribute("tabindex")).toBe(false);
      expect(wrapper.querySelector<HTMLSlotElement>("slot[name=control]")!.assignedElements()).toHaveLength(1);
    });

    it("keeps the default control and its combobox without one", async () => {
      const { wrapper } = await setup("", "");

      expect(wrapper.getAttribute("role")).toBe("combobox");
      expect(wrapper.tabIndex).toBe(0);
    });
  });

  describe("toggle-on", () => {
    it("opens on a click anywhere in the control, but not on an interactive element in it", async () => {
      const { select, get, update } = await setup();

      get(".clear").click();
      await update();
      expect(select.open).toBe(false);

      get(".arrow").click();
      await update();
      expect(select.open).toBe(true);

      get(".arrow").click();
      await update();
      expect(select.open).toBe(false);
    });

    it("opens only on clicks on what the selector matches", async () => {
      const { select, get, update } = await setup(`toggle-on="input"`);

      get(".arrow").click();
      await update();
      expect(select.open).toBe(false);

      get("input").click();
      await update();
      expect(select.open).toBe(true);
    });

    it("never opens on clicks with none", async () => {
      const { select, get, update } = await setup(`toggle-on="none"`);

      get(".arrow").click();
      await update();

      expect(select.open).toBe(false);
    });
  });

  describe("anchor and position", () => {
    it("places the panel against the control by default, and against the anchor match", async () => {
      const { select, popover, wrapper, update } = await setup();

      expect(popover.anchorElement).toBe(wrapper);

      select.anchor = "input";
      await update();

      expect(popover.anchorElement).toBe(select.querySelector("input"));
    });

    it("places the panel below the anchor in the light DOM", async () => {
      const { select, popover, get, update } = await setup(`anchor="input"`);

      select.open = true;
      await update();
      await new Promise(requestAnimationFrame);

      const input = get("input").getBoundingClientRect();
      const panel = popover.getBoundingClientRect();
      expect(panel.top).toBeGreaterThanOrEqual(input.bottom - 1);
      expect(Math.abs(panel.left - input.left)).toBeLessThan(2);
    });

    it("passes position through to the panel", async () => {
      const { popover } = await setup(`position="end to end / top"`);

      expect(popover.getAttribute("position")).toBe("end to end / top");
    });
  });

  describe("keyboard from a text field", () => {
    it("opens and moves with the arrows, picks with Enter, and leaves typing to the field", async () => {
      const { select, press } = await setup();

      expect(await press("a")).toBe(false);
      expect(await press(" ")).toBe(false);
      expect(await press("Home")).toBe(false);
      expect(select.open).toBe(false);

      expect(await press("ArrowDown")).toBe(true);
      expect(select.open).toBe(true);
      expect(select.activeOption?.value).toBe("ist");

      await press("ArrowDown");
      expect(await press("Enter")).toBe(true);

      expect(select.value).toBe("izm");
    });

    it("leaves a key alone that the app handled", async () => {
      const { select, get, press } = await setup();
      get("input").addEventListener("keydown", event => event.preventDefault());

      await press("ArrowDown");

      expect(select.open).toBe(false);
    });

    it("leaves Enter and Space on a button to it", async () => {
      const { select, get, update } = await setup();
      const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true, cancelable: true });

      get(".clear").dispatchEvent(event);
      await update();

      expect(event.defaultPrevented).toBe(false);
      expect(select.open).toBe(false);
    });
  });

  describe("custom popover", () => {
    it("gives the panel no listbox role", async () => {
      document.body.innerHTML = `<tp-select><div slot="popover">Mine</div>${OPTIONS}</tp-select>`;
      const select = document.querySelector("tp-select") as SelectElement;
      await select.updateComplete;
      await settle();
      await select.updateComplete;

      expect(select.shadowRoot!.querySelector("tp-popover")!.hasAttribute("role")).toBe(false);
      expect(select.options).toHaveLength(3);
    });
  });

  it("closes on a press outside", async () => {
    const { select, update } = await setup();

    select.open = true;
    await update();
    await userEvent.click(document.querySelector("#before")!);
    await update();

    expect(select.open).toBe(false);
  });
});
