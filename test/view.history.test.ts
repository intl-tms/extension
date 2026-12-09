// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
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
const TWO = () => ({ entries: [entry("r2", "da", "Udrul", { by: { id: "u-1", name: "Ada" } }), entry("r1", "en", "")] });

/** A panel with `hero.title` open (`en` "Deploy now", `da` "Udrul nu") and a history callback answered by `answer`. */
function withHistory(answer: (query: HistoryQuery) => HistoryLoad | undefined | Error = TWO, config: object = SERVED) {
  const view = opened({
    config: config as never,
    history: async (_key: string, query: HistoryQuery) => {
      const answered = answer(query);
      // The controller never rejects: a failure reaches the view as no answer.
      return answered instanceof Error ? undefined : answered;
    },
  });
  const history = view.callbacks.history;
  const summary = () => view.role<HTMLButtonElement>("history-summary")!;
  const sheet = () => view.role("history-sheet");
  const open = async () => {
    await settle();
    summary().click();
    await settle();
  };
  const items = () => view.roles("history-item");
  const item = (id: string) => items().find((candidate) => candidate.dataset.entry === id)!;
  const part = (id: string, name: string) => item(id).querySelector<HTMLElement>(`[data-role="${name}"]`);
  const filter = () => view.role<HTMLSelectElement>("history-filter")!;
  const choose = async (locale: string) => {
    filter().value = locale;
    filter().dispatchEvent(new Event("change", { bubbles: true }));
    await settle();
  };
  const key = async (name: string) => {
    sheet()!.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));
    await settle();
  };
  return { ...view, history, summary, sheet, open, items, item, part, filter, choose, key };
}

describe("panel view: the history summary", () => {
  it("VH1 when the website does not serve history there is no summary, and nothing is asked", async () => {
    const view = withHistory(undefined, CONFIG);
    await settle();
    expect([view.shown(view.summary()), view.history.mock.calls.length]).toEqual([false, 0]);
  });

  it("VH2 the summary sits under the key, above the translations", () => {
    const view = withHistory();
    const order = [view.role("key-line"), view.summary(), view.role("section")].map((element) => element!.compareDocumentPosition(view.summary()));
    expect([view.shown(view.summary()), order[0]! & Node.DOCUMENT_POSITION_FOLLOWING, order[2]! & Node.DOCUMENT_POSITION_PRECEDING]).toEqual([
      true,
      Node.DOCUMENT_POSITION_FOLLOWING,
      Node.DOCUMENT_POSITION_PRECEDING,
    ]);
  });

  it("VH3 opening a key asks for its history at once", () => {
    const view = withHistory();
    expect(view.history.mock.calls).toEqual([["hero.title", {}]]);
  });

  it("VH3 while it loads the summary says so and cannot be pressed", () => {
    const view = withHistory();
    expect([view.summary().textContent, view.summary().disabled]).toEqual([PANEL.historyLoading, true]);
  });

  it("VH4 loaded, it says when the newest change was made, and by whom", async () => {
    const view = withHistory();
    await settle();
    expect(view.role("history-latest")?.textContent).toBe(PANEL.historyChanged("2h ago", "Ada"));
  });

  it("VH4 it counts the versions, and offers to view them", async () => {
    const view = withHistory();
    await settle();
    expect([view.role("history-count")?.textContent, view.role("history-view")?.textContent, view.summary().disabled]).toEqual([PANEL.historyCount(2, false), PANEL.historyView, false]);
  });

  it("VH4 with more to load the count says there are more", async () => {
    const view = withHistory(() => ({ ...TWO(), next: "c-2" }));
    await settle();
    expect(view.role("history-count")?.textContent).toBe(PANEL.historyCount(2, true));
  });

  it("VH4 a newest change with no author claims none", async () => {
    const view = withHistory(() => ({ entries: [entry("r1", "da", "x")] }));
    await settle();
    expect(view.role("history-latest")?.textContent).toBe(PANEL.historyChanged("2h ago", undefined));
  });

  it("VH4 an author with no name is named by their id", async () => {
    const view = withHistory(() => ({ entries: [entry("r1", "da", "x", { by: { id: "u-7" } })] }));
    await settle();
    expect(view.role("history-latest")?.textContent).toBe(PANEL.historyChanged("2h ago", "u-7"));
  });

  it("VH5 nothing recorded is said plainly, and there is nothing to open", async () => {
    const view = withHistory(() => ({ entries: [] }));
    await settle();
    expect([view.summary().textContent, view.summary().disabled]).toEqual([PANEL.historyNone, true]);
  });

  it("VH9 a failed load says so, and pressing the summary tries again", async () => {
    let calls = 0;
    const view = withHistory(() => (++calls === 1 ? undefined : TWO()));
    await settle();
    const failed = view.summary().textContent;
    view.summary().click();
    await settle();
    expect([failed, view.role("history-latest")?.textContent, view.shown(view.sheet())]).toEqual([`${PANEL.historyFailed} · ${PANEL.historyRetry}`, PANEL.historyChanged("2h ago", "Ada"), false]);
  });

  it("VH9 a failure is logged and marks the Log tab", async () => {
    const view = withHistory(() => new Error("down"));
    await settle();
    expect([view.log.text().includes("hero.title HISTORY FAILED"), view.tab("log").dataset.flagged]).toEqual([true, "true"]);
  });

  it("VH9 a load is logged", async () => {
    const view = withHistory();
    await settle();
    expect(view.log.text()).toContain("hero.title -> 2 entries");
  });
});

describe("panel view: the history sheet", () => {
  it("VH6 it is closed until the summary is pressed", async () => {
    const view = withHistory();
    await settle();
    expect(view.shown(view.sheet())).toBe(false);
  });

  it("VH6 pressing the summary opens it as a dialog named History", async () => {
    const view = withHistory();
    await view.open();
    const title = view.container.querySelector(`#${view.sheet()!.getAttribute("aria-labelledby")}`);
    expect([view.shown(view.sheet()), view.sheet()!.getAttribute("role"), view.sheet()!.getAttribute("aria-modal"), title?.textContent]).toEqual([true, "dialog", "true", PANEL.historyTitle]);
  });

  it("VH6 it names the key", async () => {
    const view = withHistory();
    await view.open();
    expect(view.role("history-key")?.textContent).toBe("hero.title");
  });

  it("VH6 opening it moves focus to its close button", async () => {
    const view = withHistory();
    await view.open();
    expect(document.activeElement).toBe(view.role("history-close"));
  });

  it("VH6 while it is open the rest of the panel cannot be reached", async () => {
    const view = withHistory();
    await view.open();
    expect([view.role("editor")?.closest("[inert]") !== null, view.sheet()!.closest("[inert]")]).toEqual([true, null]);
  });

  it("VH7 the close button closes it and gives focus back to the summary", async () => {
    const view = withHistory();
    await view.open();
    await view.press("history-close");
    expect([view.shown(view.sheet()), document.activeElement, view.role("editor")?.closest("[inert]") ?? null]).toEqual([false, view.summary(), null]);
  });

  it("VH7 Escape closes it", async () => {
    const view = withHistory();
    await view.open();
    await view.key("Escape");
    expect(view.shown(view.sheet())).toBe(false);
  });

  it("VH7 pressing beside it closes it", async () => {
    const view = withHistory();
    await view.open();
    await view.press("history-scrim");
    expect(view.shown(view.sheet())).toBe(false);
  });

  it("VH8 it lists one item per entry, newest first", async () => {
    const view = withHistory();
    await view.open();
    expect(view.items().map((item) => item.dataset.entry)).toEqual(["r2", "r1"]);
  });

  it("VH8 an item names the language by name, says when, and who when the website says", async () => {
    const view = withHistory();
    await view.open();
    expect(["history-language", "history-time", "history-by"].map((name) => view.part("r2", name)?.textContent)).toEqual(["Danish", "2h ago", PANEL.historyBy("Ada")]);
  });

  it("VH8 with no author nothing claims one", async () => {
    const view = withHistory();
    await view.open();
    expect(view.part("r1", "history-by")).toBeNull();
  });

  it("VH8 an item shows the value as text", async () => {
    const view = withHistory(() => ({ entries: [entry("r1", "da", "<b>Udrul</b>")] }));
    await view.open();
    expect([view.part("r1", "history-value")?.textContent, view.part("r1", "history-value")?.querySelector("b")]).toEqual(["<b>Udrul</b>", null]);
  });

  it("VH8 an empty value is said in words", async () => {
    const view = withHistory();
    await view.open();
    expect(view.part("r1", "history-value")?.textContent).toBe(PANEL_TEXT.empty);
  });

  it("VH8 an entry of fields only lists them", async () => {
    const view = withHistory(() => ({ entries: [entry("r1", "da", undefined, { fields: { status: "approved", note: "n" } })] }));
    await view.open();
    expect(view.part("r1", "history-fields")?.textContent).toBe("status: approved · note: n");
  });
});

describe("panel view: comparing with now", () => {
  it("VH10 a version that differs from the draft shows what restoring it would change", async () => {
    const view = withHistory(() => ({ entries: [entry("r1", "da", "Udrul nu straks")] }));
    await view.open();
    const diff = view.part("r1", "history-diff");
    expect([diff?.querySelector('[data-role="history-diff-label"]')?.textContent, [...(diff?.querySelectorAll("ins") ?? [])].map((mark) => mark.textContent)]).toEqual([PANEL.historyCompared, [" straks"]]);
  });

  it("VH10 removed words are struck through", async () => {
    const view = withHistory(() => ({ entries: [entry("r1", "da", "Udrul")] }));
    await view.open();
    expect([...(view.part("r1", "history-diff")?.querySelectorAll("del") ?? [])].map((mark) => mark.textContent)).toEqual([" nu"]);
  });

  it("VH10 it compares with what was typed, not with what was loaded", async () => {
    const view = withHistory(() => ({ entries: [entry("r1", "da", "Udrul nu")] }));
    view.type(view.control("da"), "Udrul");
    await view.open();
    expect([...(view.part("r1", "history-diff")?.querySelectorAll("ins") ?? [])].map((mark) => mark.textContent)).toEqual([" nu"]);
  });

  it("VH10 a version the same as the draft says Current and offers no Restore", async () => {
    const view = withHistory(() => ({ entries: [entry("r1", "da", "Udrul nu")] }));
    await view.open();
    expect([view.part("r1", "history-current")?.textContent, view.part("r1", "history-restore"), view.part("r1", "history-diff")]).toEqual([PANEL.historyCurrent, null, null]);
  });
});

describe("panel view: choosing a language", () => {
  const THREE = () => ({ entries: [entry("r3", "da", "c"), entry("r2", "en", "b"), entry("r1", "da", "a")] });

  it("VH11 a select offers all languages, then each language in the history by name, in the panel's order", async () => {
    const view = withHistory(THREE);
    await view.open();
    expect([...view.filter().options].map((option) => [option.value, option.textContent])).toEqual([
      ["", PANEL.historyAllLanguages],
      ["en", "English"],
      ["da", "Danish"],
    ]);
  });

  it("VH11 it is labelled", async () => {
    const view = withHistory(THREE);
    await view.open();
    expect(view.filter().labels?.[0]?.textContent).toBe(PANEL.historyLanguage);
  });

  it("VH11 choosing one shows only its versions", async () => {
    const view = withHistory(THREE);
    await view.open();
    await view.choose("da");
    expect(view.items().map((item) => item.dataset.entry)).toEqual(["r3", "r1"]);
  });

  it("VH11 history of one language offers no choice", async () => {
    const view = withHistory(() => ({ entries: [entry("r2", "da", "b"), entry("r1", "da", "a")] }));
    await view.open();
    expect(view.shown(view.role("history-filter"))).toBe(false);
  });

  it("VH11 the choice holds when older versions arrive", async () => {
    const view = withHistory((query) => (query.cursor === undefined ? { ...THREE(), next: "c-2" } : { entries: [entry("r0", "de", "z"), entry("r-1", "da", "y")] }));
    await view.open();
    await view.choose("da");
    await view.press("history-more");
    expect([view.filter().value, view.items().map((item) => item.dataset.entry)]).toEqual(["da", ["r3", "r1", "r-1"]]);
  });
});

describe("panel view: restoring", () => {
  const restore = async (view: ReturnType<typeof withHistory>, id = "r2") => {
    view.part(id, "history-restore")!.click();
    await settle();
  };

  it("VH12 Restore puts the version into that language's draft and closes the sheet", async () => {
    const view = withHistory();
    await view.open();
    await restore(view);
    expect([view.control("da").value, view.shown(view.sheet())]).toEqual(["Udrul", false]);
  });

  it("VH12 and says so, without saving", async () => {
    const view = withHistory();
    await view.open();
    await restore(view);
    expect([view.status().textContent, view.saves.length]).toEqual([PANEL_TEXT.restored("da"), 0]);
  });

  it("VH12 Restore is labelled with the language and the time", async () => {
    const view = withHistory();
    await view.open();
    expect(view.part("r2", "history-restore")?.getAttribute("aria-label")).toBe(PANEL.historyRestoreLabel("Danish", "2h ago"));
  });

  it("VH12 Save then stores it like any edit", async () => {
    const view = withHistory();
    await view.open();
    await restore(view);
    await view.press("save");
    expect(view.saves[0]?.writes.da?.value).toBe("Udrul");
  });

  it("VH12 a restore keeps what was typed in other languages", async () => {
    const view = withHistory();
    view.type(view.control("en"), "Ship it");
    await view.open();
    await restore(view);
    expect([view.control("en").value, view.control("da").value]).toEqual(["Ship it", "Udrul"]);
  });

  it("VH13 restoring into a language the Editor hid shows it again", async () => {
    const view = withHistory(() => ({ entries: [entry("r1", "de", "Jetzt")] }));
    const box = view.container.querySelector<HTMLInputElement>('[data-role="picker-item"][data-locale="de"] input')!;
    box.checked = false;
    box.dispatchEvent(new Event("change", { bubbles: true }));
    await view.open();
    await restore(view, "r1");
    expect(view.control("de")?.value).toBe("Jetzt");
  });

  it("VH14 Restore is offered only for a language the website has", async () => {
    const view = withHistory(() => ({ entries: [entry("r1", "xx", "?")] }));
    await view.open();
    expect(view.part("r1", "history-restore")).toBeNull();
  });
});

describe("panel view: older versions, other keys, saves", () => {
  it("VH15 when there is more, Show older loads it from where the page ended", async () => {
    const view = withHistory((query) => (query.cursor === undefined ? { entries: [entry("r2", "da", "b")], next: "c-2" } : { entries: [entry("r1", "da", "a")] }));
    await view.open();
    await view.press("history-more");
    expect([view.history.mock.calls[1]?.[1], view.items().map((item) => item.dataset.entry), view.role("history-more")]).toEqual([{ cursor: "c-2" }, ["r2", "r1"], null]);
  });

  it("VH15 a failed older page keeps what is shown and offers to try again", async () => {
    let calls = 0;
    const view = withHistory(() => (++calls === 1 ? { entries: [entry("r2", "da", "b")], next: "c-2" } : undefined));
    await view.open();
    await view.press("history-more");
    expect([view.items().length, view.role("history-more")?.textContent]).toEqual([1, PANEL.historyMoreFailed]);
  });

  it("VH16 another key opening loads its history and closes the sheet", async () => {
    const view = withHistory();
    await view.open();
    view.driver.open("hero.body", "en", "Body");
    await settle();
    expect([view.history.mock.calls.map((call) => call[0]), view.shown(view.sheet())]).toEqual([["hero.title", "hero.body"], false]);
  });

  it("VH17 a save loads the history again, so the summary shows it", async () => {
    let calls = 0;
    const view = withHistory(() => (++calls === 1 ? TWO() : { entries: [entry("r3", "da", "Udrul!", { by: { id: "u-2", name: "Sam" } }), ...TWO().entries] }));
    await settle();
    view.type(view.control("da"), "Udrul!");
    await view.press("save");
    expect([view.history.mock.calls.length, view.role("history-latest")?.textContent]).toEqual([2, PANEL.historyChanged("2h ago", "Sam")]);
  });

  it("VH18 the tab bar is untouched by history", async () => {
    const view = withHistory();
    await view.open();
    expect(view.tabs().map((tab) => tab.dataset.tab)).toEqual(["translation", "page", "log"]);
  });
});
