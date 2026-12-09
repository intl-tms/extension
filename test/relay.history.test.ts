import { describe, expect, it } from "vitest";
import { STORAGE } from "../src/shared/storage.js";
import { SITE_A, SITE_B, page, panel, world } from "./support/relay.js";

const query = { locale: "da", cursor: "c-2" };
const read = { entries: [{ id: "r1", locale: "da", value: "x", at: "2026-01-01T00:00:00.000Z" }], error: false, configured: true };

describe("relay: history", () => {
  it("RH1 forwards a history read to the Selection's tab, as the panel sent it", async () => {
    const w = world();
    w.tabReplies.set(7, read);
    await w.select(7);
    await w.deliver("history", { key: "hero.title", query }, panel);
    expect(w.toTabs).toEqual([{ tab: 7, message: { to: "page", kind: "history", payload: { key: "hero.title", query } } }]);
  });

  it("RH1 reports a reply pending", async () => {
    expect((await world().deliver("history", { key: "hero.title" }, panel)).pending).toBe(true);
  });

  it("RH2 relays the tab's answer unchanged", async () => {
    const w = world();
    w.tabReplies.set(7, read);
    await w.select(7);
    expect((await w.deliver("history", { key: "hero.title" }, panel)).replies).toEqual([read]);
  });

  it("RH3 with nothing selected it contacts no tab and answers an error", async () => {
    const w = world();
    const { reply } = await w.deliver("history", { key: "hero.title" }, panel);
    expect([w.toTabs, (reply as { error: boolean }).error, (reply as { entries: unknown[] }).entries]).toEqual([[], true, []]);
  });

  it("RH4 a tab that cannot be reached is an error", async () => {
    const w = world();
    await w.select(7);
    expect(((await w.deliver("history", { key: "hero.title" }, panel)).reply as { error: boolean }).error).toBe(true);
  });

  it("RH5 the tab the panel names wins over a later Selection elsewhere", async () => {
    const w = world();
    w.tabReplies.set(7, read);
    await w.select(7);
    await w.select(8, "other.key", SITE_B);
    await w.deliver("history", { key: "hero.title" }, panel, { tab: 7 });
    expect(w.toTabs.map((sent) => sent.tab)).toEqual([7]);
  });

  it("RH6 a page can never ask for history: it is a command", async () => {
    const w = world();
    await w.select(7);
    expect([(await w.deliver("history", { key: "hero.title" }, page(7))).pending, w.toTabs]).toEqual([false, []]);
  });

  it("RH7 the stored configuration slice keeps what the website serves", async () => {
    const w = world();
    const slice = { languages: ["en", "da"], schema: null, sourceLocale: "en", capabilities: ["conflicts", "history"] };
    await w.deliver("config-loaded", { config: slice }, page(7));
    expect(w.durable.data.get(STORAGE.configSlices)).toEqual({ last: SITE_A, sites: { [SITE_A]: slice } });
  });
});
