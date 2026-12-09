// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { PANEL_TEXT, type HistoryLoad } from "@intl-tms/core/tools";
import type { HistoryEntry, HistoryQuery } from "@intl-tms/core";
import { PANEL } from "../src/shared/strings.js";
import { CONFIG, opened, settle } from "./support/view.js";

const SERVED = { ...CONFIG, locales: ["en", "da", "de"], capabilities: ["conflicts", "history"] };
const entry = (id: string, locale: string, value: string | undefined, extra: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id,
  locale,
  at: "2026-01-10T10:00:00.000Z",
  ...(value === undefined ? {} : { value }),
  ...extra,
});

/** A panel with `hero.title` open and a history callback answered by `answer`. */
function withHistory(answer: (query: HistoryQuery) => HistoryLoad | undefined | Error = () => ({ entries: [entry("r2", "da", "Udrul", { by: { id: "u-1", name: "Ada" } }), entry("r1", "en", "")] }), config: object = SERVED) {
  const history = vi.fn(async (_key: string, query: HistoryQuery) => {
    const answered = answer(query);
    // The controller never rejects: a failure reaches the view as no answer.
    if (answered instanceof Error) return undefined;
    return answered;
  });
  const view = opened({ config: config as never });
  view.callbacks.history = history;
  const section = () => view.role<HTMLDetailsElement>("history")!;
  const expand = async () => {
    section().open = true;
    section().dispatchEvent(new Event("toggle"));
    await settle();
  };
  const items = () => view.roles("history-item");
  return { ...view, history, section, expand, items };
}

describe("panel view: history is offered", () => {
  it("VH1 when the website does not serve history there is no History section", () => {
    const view = withHistory(undefined, CONFIG);
    expect(view.shown(view.section())).toBe(false);
  });

  it("VH2 when both can, the section is there, closed, under Used on", () => {
    const view = withHistory();
    const usedOn = view.role("used-on")!;
    expect([view.shown(view.section()), view.section().open, usedOn.compareDocumentPosition(view.section()) & Node.DOCUMENT_POSITION_FOLLOWING]).toEqual([true, false, Node.DOCUMENT_POSITION_FOLLOWING]);
  });

  it("VH2 it is titled History", () => {
    expect(withHistory().role("history-title")?.textContent).toBe(PANEL.historyTitle);
  });

  it("VH3 nothing is loaded until the Editor opens it", async () => {
    const view = withHistory();
    await settle();
    expect(view.history).not.toHaveBeenCalled();
  });

  it("VH3 opening it loads the open key's history", async () => {
    const view = withHistory();
    await view.expand();
    expect(view.history.mock.calls[0]).toEqual(["hero.title", {}]);
  });

  it("VH3 closing and opening it again does not load again", async () => {
    const view = withHistory();
    await view.expand();
    view.section().open = false;
    view.section().dispatchEvent(new Event("toggle"));
    await view.expand();
    expect(view.history).toHaveBeenCalledTimes(1);
  });

  it("VH3 while it loads it says so", () => {
    const view = withHistory();
    view.section().open = true;
    view.section().dispatchEvent(new Event("toggle"));
    expect(view.role("history-state")?.textContent).toBe(PANEL.historyLoading);
  });
});

describe("panel view: history entries", () => {
  it("VH4 lists one item per entry, newest first", async () => {
    const view = withHistory();
    await view.expand();
    expect(view.items().map((item) => item.dataset.entry)).toEqual(["r2", "r1"]);
  });

  it("VH4 an item names the language by name", async () => {
    const view = withHistory();
    await view.expand();
    expect(view.items()[0]?.querySelector('[data-role="history-language"]')?.textContent).toBe("Danish");
  });

  it("VH4 an item says when, and who when the website says", async () => {
    const view = withHistory();
    await view.expand();
    expect([view.items()[0]?.querySelector('[data-role="history-time"]')?.textContent, view.items()[0]?.querySelector('[data-role="history-by"]')?.textContent]).toEqual(["2h ago", PANEL.historyBy("Ada")]);
  });

  it("VH4 an author with no name is named by their id", async () => {
    const view = withHistory(() => ({ entries: [entry("r1", "da", "x", { by: { id: "u-7" } })] }));
    await view.expand();
    expect(view.items()[0]?.querySelector('[data-role="history-by"]')?.textContent).toBe(PANEL.historyBy("u-7"));
  });

  it("VH4 with no author nothing claims one", async () => {
    const view = withHistory();
    await view.expand();
    expect(view.items()[1]?.querySelector('[data-role="history-by"]')).toBeNull();
  });

  it("VH4 an item shows the value as text", async () => {
    const view = withHistory(() => ({ entries: [entry("r1", "da", "<b>Udrul</b>")] }));
    await view.expand();
    const value = view.items()[0]?.querySelector('[data-role="history-value"]');
    expect([value?.textContent, value?.querySelector("b")]).toEqual(["<b>Udrul</b>", null]);
  });

  it("VH4 an empty value is said in words", async () => {
    const view = withHistory();
    await view.expand();
    expect(view.items()[1]?.querySelector('[data-role="history-value"]')?.textContent).toBe(PANEL_TEXT.empty);
  });

  it("VH4 an entry of fields only lists them", async () => {
    const view = withHistory(() => ({ entries: [entry("r1", "da", undefined, { fields: { status: "approved", note: "n" } })] }));
    await view.expand();
    expect(view.items()[0]?.querySelector('[data-role="history-fields"]')?.textContent).toBe("status: approved · note: n");
  });

  it("VH5 nothing recorded is said plainly", async () => {
    const view = withHistory(() => ({ entries: [] }));
    await view.expand();
    expect(view.role("history-state")?.textContent).toBe(PANEL.historyNone);
  });
});

describe("panel view: restoring", () => {
  const restore = async (view: ReturnType<typeof withHistory>, index = 0) => {
    view.items()[index]!.querySelector<HTMLButtonElement>('[data-role="history-restore"]')!.click();
    await settle();
  };

  it("VH6 Restore puts the entry into that language's draft", async () => {
    const view = withHistory();
    await view.expand();
    await restore(view);
    expect(view.control("da").value).toBe("Udrul");
  });

  it("VH6 and says so, without saving", async () => {
    const view = withHistory();
    await view.expand();
    await restore(view);
    expect([view.status().textContent, view.saves.length]).toEqual([PANEL_TEXT.restored("da"), 0]);
  });

  it("VH6 Save then stores it like any edit", async () => {
    const view = withHistory();
    await view.expand();
    await restore(view);
    await view.press("save");
    expect(view.saves[0]?.writes.da?.value).toBe("Udrul");
  });

  it("VH6 a restore keeps what was typed in other languages", async () => {
    const view = withHistory();
    await view.expand();
    view.type(view.control("en"), "Ship it");
    await restore(view);
    expect([view.control("en").value, view.control("da").value]).toEqual(["Ship it", "Udrul"]);
  });

  it("VH7 restoring into a language the Editor hid shows it again", async () => {
    const view = withHistory(() => ({ entries: [entry("r1", "de", "Jetzt")] }));
    const box = view.container.querySelector<HTMLInputElement>('[data-role="picker-item"][data-locale="de"] input')!;
    box.checked = false;
    box.dispatchEvent(new Event("change", { bubbles: true }));
    await view.expand();
    await restore(view);
    expect(view.control("de")?.value).toBe("Jetzt");
  });

  it("VH8 Restore is offered only for a language the website has", async () => {
    const view = withHistory(() => ({ entries: [entry("r1", "xx", "?")] }));
    await view.expand();
    expect(view.items()[0]?.querySelector('[data-role="history-restore"]')).toBeNull();
  });
});

describe("panel view: loading and failing", () => {
  it("VH9 a failed load says so and offers to try again", async () => {
    let calls = 0;
    const view = withHistory(() => (++calls === 1 ? undefined : { entries: [entry("r1", "da", "x")] }));
    await view.expand();
    const failed = view.role("history-state")?.textContent;
    await view.press("history-retry");
    expect([failed, view.items().length]).toEqual([PANEL.historyFailed, 1]);
  });

  it("VH9 a failure is logged and marks the Log tab", async () => {
    const view = withHistory(() => new Error("down"));
    await view.expand();
    expect([view.log.text().includes("hero.title HISTORY FAILED"), view.tab("log").dataset.flagged]).toEqual([true, "true"]);
  });

  it("VH9 a load is logged", async () => {
    const view = withHistory();
    await view.expand();
    expect(view.log.text()).toContain("hero.title -> 2 entries");
  });

  it("VH10 when there is more, Show older loads it from where the page ended", async () => {
    const view = withHistory((query) => (query.cursor === undefined ? { entries: [entry("r2", "da", "b")], next: "c-2" } : { entries: [entry("r1", "da", "a")] }));
    await view.expand();
    await view.press("history-more");
    expect([view.history.mock.calls[1]?.[1], view.items().map((item) => item.dataset.entry), view.role("history-more")]).toEqual([{ cursor: "c-2" }, ["r2", "r1"], null]);
  });

  it("VH10 a failed older page keeps what is shown and offers to try again", async () => {
    let calls = 0;
    const view = withHistory(() => (++calls === 1 ? { entries: [entry("r2", "da", "b")], next: "c-2" } : undefined));
    await view.expand();
    await view.press("history-more");
    expect([view.items().length, view.role("history-more")?.textContent]).toEqual([1, PANEL.historyMoreFailed]);
  });

  it("VH11 another key opening with the section open loads that key's history", async () => {
    const view = withHistory();
    await view.expand();
    view.driver.open("hero.body", "en", "Body");
    await settle();
    expect(view.history.mock.calls.map((call) => call[0])).toEqual(["hero.title", "hero.body"]);
  });

  it("VH11 with the section closed another key loads nothing", async () => {
    const view = withHistory();
    view.driver.open("hero.body", "en", "Body");
    await settle();
    expect(view.history).not.toHaveBeenCalled();
  });

  it("VH12 a save reloads history that is open", async () => {
    const view = withHistory();
    await view.expand();
    view.type(view.control("da"), "Udrul!");
    await view.press("save");
    expect(view.history).toHaveBeenCalledTimes(2);
  });

  it("VH12 the tab bar is untouched by history", async () => {
    const view = withHistory();
    await view.expand();
    expect(view.tabs().map((tab) => tab.dataset.tab)).toEqual(["translation", "page", "log"]);
  });
});
