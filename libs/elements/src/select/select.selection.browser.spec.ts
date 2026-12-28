import { afterEach, describe, expect, it } from "vitest";

import "./index";
import type { OptionElement } from "./option.element";
import type { SelectChangeEvent } from "./select-change-event";
import type { SelectElement } from "./select.element";

/** Lets updates and the async popover `toggle` event run. */
const settle = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms));

const option = (value: string, text = value) => Object.assign(document.createElement("tp-option"), { value, textContent: text });

const setup = async (html: string) => {
  document.body.innerHTML = html;
  const select = document.querySelector("tp-select") as SelectElement;
  await select.updateComplete;
  await settle();

  const changes: SelectChangeEvent[] = [];
  select.addEventListener("change", event => changes.push(event as SelectChangeEvent));

  return {
    select,
    changes,
    option: (value: string) => select.querySelector<OptionElement>(`tp-option[value="${value}"]`)!,
    update: async () => {
      await settle();
      await select.updateComplete;
    },
  };
};

describe("<tp-select> selection", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  describe("values are the chosen ones that options carry", () => {
    it("keeps a written value until an option carries it", async () => {
      const { select, update } = await setup(`<tp-select max="infinite"></tp-select>`);

      select.values = ["b", "a"];
      await update();
      expect(select.values).toEqual([]);

      select.append(option("a"), option("b"));
      await update();

      expect(select.values).toEqual(["b", "a"]);
      expect(select.value).toBe("b,a");
    });

    it("drops the value of an option that leaves, without a user edit, and brings it back with the option", async () => {
      const { select, changes, option: get, update } = await setup(`
        <tp-select max="infinite" value="a,b">
          <tp-option value="a">A</tp-option>
          <tp-option value="b">B</tp-option>
        </tp-select>`);

      get("b").remove();
      await update();

      expect(select.values).toEqual(["a"]);
      expect(changes.at(-1)).toMatchObject({ values: ["a"], removed: ["b"], added: [], userInitiated: false });

      select.append(option("b"));
      await update();

      expect(select.values).toEqual(["a", "b"]);
      expect(changes.at(-1)).toMatchObject({ added: ["b"], removed: [] });
    });

    it("keeps the selection when the options are rendered again within a task", async () => {
      const { select, changes, update } = await setup(`
        <tp-select value="b"><tp-option value="a">A</tp-option><tp-option value="b">B</tp-option></tp-select>`);

      select.replaceChildren(option("a"), option("b"));
      await update();

      expect(select.value).toBe("b");
      expect(changes).toHaveLength(0);
    });

    it("selects a free-text value by an option of its own", async () => {
      const { select, update } = await setup(`<tp-select max="infinite"><tp-option value="a">A</tp-option></tp-select>`);

      select.append(option("my own"));
      select.select("my own");
      await update();

      expect(select.values).toEqual(["my own"]);
      expect(select.selectedOptions.map(selected => selected.value)).toEqual(["my own"]);
    });

    it("selects every option of a selected value", async () => {
      const { select, update } = await setup(`
        <tp-select value="a"><tp-option value="a">A</tp-option><tp-option value="a">A again</tp-option></tp-select>`);
      await update();

      expect(select.selectedOptions).toHaveLength(2);
      expect([...select.querySelectorAll("tp-option[selected]")]).toHaveLength(2);
    });
  });

  describe("select(), deselect(), toggle()", () => {
    it("selects by value, first in first out beyond max, dropping values no option carries first", async () => {
      const { select, update } = await setup(`
        <tp-select max="2"><tp-option value="a">A</tp-option><tp-option value="b">B</tp-option><tp-option value="c">C</tp-option></tp-select>`);

      select.values = ["gone", "a"];
      select.select("b");
      select.select("c");
      await update();

      expect(select.values).toEqual(["b", "c"]);

      select.toggle("b");
      select.deselect("c");
      await update();

      expect(select.values).toEqual([]);
    });

    it("guards only the user's deselection with min", async () => {
      const { select, option: get, update } = await setup(`
        <tp-select max="infinite" min="1" value="a"><tp-option value="a">A</tp-option><tp-option value="b">B</tp-option></tp-select>`);

      select.showPopover();
      await update();
      get("a").click();
      await update();
      expect(select.values).toEqual(["a"]);

      select.deselect("a");
      await update();
      expect(select.values).toEqual([]);
    });

    it("tells a pick apart with userInitiated and the added and removed values", async () => {
      const { select, changes, option: get, update } = await setup(`
        <tp-select value="a"><tp-option value="a">A</tp-option><tp-option value="b">B</tp-option></tp-select>`);

      select.showPopover();
      await update();
      get("b").click();
      await update();

      expect(changes).toHaveLength(1);
      expect(changes[0]).toMatchObject({ values: ["b"], value: "b", added: ["b"], removed: ["a"], userInitiated: true });
    });
  });

  describe("live state", () => {
    it("lists the registered options in document order and tells their changes", async () => {
      const { select, update } = await setup(`<tp-select><div><tp-option value="b">B</tp-option></div></tp-select>`);
      let told = 0;
      select.addEventListener("tp-options-change", () => told++);

      select.prepend(option("a"));
      await update();

      expect(select.options.map(item => item.value)).toEqual(["a", "b"]);
      expect(told).toBe(1);
    });

    it("lets code read and write the active option", async () => {
      const { select, option: get, update } = await setup(`
        <tp-select><tp-option value="a">A</tp-option><tp-option value="b">B</tp-option></tp-select>`);
      const told: (string | undefined)[] = [];
      select.addEventListener("tp-active-option-change", () => told.push(select.activeOption?.value));

      select.open = true;
      await update();
      select.activeOption = get("b");
      await update();

      expect(get("b").hasAttribute("data-active")).toBe(true);
      expect(told).toEqual(["a", "b"]);
    });

    it("opens and closes by writing open", async () => {
      const { select, update } = await setup(`<tp-select><tp-option value="a">A</tp-option></tp-select>`);

      select.open = true;
      await update();
      expect(select.shadowRoot!.querySelector("tp-popover")!.matches(":popover-open")).toBe(true);

      select.open = false;
      await update();
      expect(select.hasAttribute("open")).toBe(false);
    });

    it("gives every option a label for searching", async () => {
      const { option: get } = await setup(`
        <tp-select>
          <tp-option value="a">  Apple
            pie </tp-option>
          <tp-option value="b" label="Banana"><b>B</b></tp-option>
        </tp-select>`);

      expect(get("a").label).toBe("Apple pie");
      expect(get("b").label).toBe("Banana");
    });
  });

  describe("form", () => {
    it("resets to the written values, also those whose options came later", async () => {
      document.body.innerHTML = `<form><tp-select name="fruit" value="b"></tp-select></form>`;
      const select = document.querySelector("tp-select") as SelectElement;
      select.append(option("a"), option("b"));
      await settle();

      select.value = "a";
      await settle();
      document.querySelector("form")!.reset();
      await settle();

      expect(select.value).toBe("b");
      expect(new FormData(document.querySelector("form")!).get("fruit")).toBe("b");
    });
  });
});
