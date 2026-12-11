// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { CONFIG, panel } from "./support/view.js";

// One panel, several Sites: a draft and a configuration belong to the Site
// they were made for. Another Site that opens a key of the same name never
// receives the draft, and never reshapes the form of the first.

const A = "https://a.example";
const B = "https://b.example";

function twoSites() {
  const view = panel({ config: false });
  view.driver.setConfig(CONFIG, A);
  view.driver.setConfig({ locales: ["en", "fr"], sourceLocale: "en" }, B);
  view.driver.open("hero.title", "en", "Deploy now", A);
  view.driver.setValues("hero.title", { locales: { en: { value: "Deploy now" }, da: { value: "Udrul nu" } } }, false);
  return view;
}

describe("panel view: Sites", () => {
  it("a dirty draft of Site A is not shown when Site B opens the same key", () => {
    const view = twoSites();
    view.type(view.control("da"), "A's unsaved draft");
    view.driver.open("hero.title", "en", "B's text", B);
    expect(view.roles<HTMLInputElement>("control").map((control) => control.value)).not.toContain("A's unsaved draft");
  });

  it("saving on Site B never sends Site A's draft", async () => {
    const view = twoSites();
    view.type(view.control("da"), "A's unsaved draft");
    view.driver.open("hero.title", "en", "B's text", B);
    view.type(view.control("en"), "B's change");
    await view.press("save");
    expect(JSON.stringify(view.saves)).not.toContain("A's unsaved draft");
  });

  it("Site A's draft is back when Site A opens the key again", () => {
    const view = twoSites();
    view.type(view.control("da"), "A's unsaved draft");
    view.driver.open("hero.title", "en", "B's text", B);
    view.driver.open("hero.title", "en", "Deploy now", A);
    expect(view.control("da").value).toBe("A's unsaved draft");
  });

  it("each Site's form has its own Locales", () => {
    const view = twoSites();
    expect(view.rows().map((row) => row.dataset.locale)).toEqual(["en", "da"]);
    view.driver.open("hero.title", "en", "B's text", B);
    expect(view.rows().map((row) => row.dataset.locale)).toEqual(["en", "fr"]);
  });

  it("another Site's configuration does not reshape the form that is shown", () => {
    const view = twoSites();
    view.driver.setConfig({ locales: ["en", "de", "es"], sourceLocale: "en" }, B);
    expect(view.rows().map((row) => row.dataset.locale)).toEqual(["en", "da"]);
  });
});
