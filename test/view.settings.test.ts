// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { SETTINGS, TABS } from "../src/shared/strings.js";
import type { Theme, ThemeSetting } from "../src/shared/theme.js";
import { panel } from "./support/view.js";

/** A theme setting the test can drive from "another window". */
function fakeTheme(initial: Theme = "device") {
  let theme = initial;
  const listeners: ((theme: Theme) => void)[] = [];
  const setting: ThemeSetting = {
    get: () => theme,
    set: vi.fn((next: Theme) => {
      theme = next;
      for (const listener of listeners) listener(theme);
    }),
    subscribe: (listener) => void listeners.push(listener),
  };
  const elsewhere = (next: Theme) => {
    theme = next;
    for (const listener of listeners) listener(theme);
  };
  return { setting, elsewhere };
}

const radios = (view: ReturnType<typeof panel>) => view.roles<HTMLInputElement>("theme-radio");
const checked = (view: ReturnType<typeof panel>) => radios(view).find((radio) => radio.checked)?.value;

describe("panel view: Settings", () => {
  it("is not a section in the tab bar", () => {
    expect(panel().tabs().some((button) => button.dataset.tab === "settings")).toBe(false);
  });

  it("opens from a labelled icon button in the header, off screen until then", () => {
    const view = panel();
    const button = view.button("settings-button");
    expect([button.closest("header") !== null, button.getAttribute("aria-label"), button.textContent]).toEqual([true, TABS.settings, ""]);
    expect(view.shown(view.role("settings"))).toBe(false);
    button.click();
    expect([view.shown(view.role("settings")), view.shown(view.role("editor"))]).toEqual([true, false]);
  });

  it("the button says whether Settings is open, and names what it opens", () => {
    const view = panel();
    const button = view.button("settings-button");
    expect([button.getAttribute("aria-expanded"), button.getAttribute("aria-controls")]).toEqual(["false", view.role("settings")?.id]);
    button.click();
    expect(button.getAttribute("aria-expanded")).toBe("true");
  });

  it("is named by its heading", () => {
    const view = panel();
    const pane = view.role("settings");
    expect(view.container.querySelector(`#${pane?.getAttribute("aria-labelledby")}`)?.textContent).toBe(TABS.settings);
  });

  it("while open, no section is selected, and the last one keeps the bar's stop", () => {
    const view = panel();
    view.tab("page").click();
    view.button("settings-button").click();
    expect([view.current(), view.tabs().map((button) => button.tabIndex)]).toEqual([undefined, [-1, 0, -1]]);
  });

  it("pressing the button again returns to the section it was opened from", () => {
    const view = panel();
    view.tab("log").click();
    view.button("settings-button").click();
    view.button("settings-button").click();
    expect([view.current(), view.shown(view.role("settings"))]).toEqual(["log", false]);
  });

  it("choosing a section closes it", () => {
    const view = panel();
    view.button("settings-button").click();
    view.tab("page").click();
    expect([view.shown(view.role("settings")), view.shown(view.role("page")), view.button("settings-button").getAttribute("aria-expanded")]).toEqual([
      false,
      true,
      "false",
    ]);
  });

  it("offers Light, Dark and Device as one named group of radio buttons", () => {
    const view = panel();
    const group = view.role<HTMLFieldSetElement>("theme");
    expect(group?.tagName).toBe("FIELDSET");
    expect(group?.querySelector("legend")?.textContent).toBe(SETTINGS.theme);
    expect(view.roles("theme-choice").map((label) => label.textContent)).toEqual(["Light", "Dark", "Device"]);
    expect(new Set(radios(view).map((radio) => radio.name)).size).toBe(1);
  });

  it("the group is described by its hint", () => {
    const view = panel();
    const hint = view.role("theme-hint");
    expect([view.role("theme")?.getAttribute("aria-describedby"), hint?.textContent]).toEqual([hint?.id, SETTINGS.themeHint]);
  });

  it("checks the stored theme", () => {
    const { setting } = fakeTheme("dark");
    expect(checked(panel({ view: { theme: setting } }))).toBe("dark");
  });

  it("defaults to Device", () => {
    expect(checked(panel())).toBe("device");
  });

  it("choosing a theme sets it", () => {
    const { setting } = fakeTheme();
    const view = panel({ view: { theme: setting } });
    const light = radios(view).find((radio) => radio.value === "light")!;
    light.click();
    expect(setting.set).toHaveBeenCalledWith("light");
    expect(checked(view)).toBe("light");
  });

  it("a theme chosen in another window is checked here too", () => {
    const { setting, elsewhere } = fakeTheme();
    const view = panel({ view: { theme: setting } });
    elsewhere("dark");
    expect(checked(view)).toBe("dark");
  });
});
